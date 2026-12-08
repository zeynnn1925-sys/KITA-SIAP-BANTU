/**
 * Target Cloud SQL PostgreSQL 16 Schema DDL (Phase 3 Design / Phase 4 Execution).
 * Separated strictly from SQLite DDL because of dialect differences:
 * - NUMERIC(14, 0) for exact IDR currency without floating point
 * - TIMESTAMPTZ, DATE, BOOLEAN, JSONB, BIGINT GENERATED ALWAYS AS IDENTITY
 * - GREATEST(0, ...) replacing SQLite 2-arg scalar MAX(0, ...)
 * - PL/pgSQL trigger functions for append-only audit_events and payment_ledger
 */

export const POSTGRES_TARGET_DDL = `
BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checksum TEXT NOT NULL,
  execution_ms INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'applied',
  rollback_sql TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS service_categories (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'jasa_custom',
  spec_label TEXT NOT NULL,
  condition_label TEXT NOT NULL,
  repeat_cycle_days INTEGER NOT NULL CHECK (repeat_cycle_days BETWEEN 1 AND 3650),
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_public BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tariff_specs (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  base_price NUMERIC(14, 0) NOT NULL CHECK (base_price >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tariff_specs_cat ON tariff_specs(category_id, sort_order);

CREATE TABLE IF NOT EXISTS tariff_conditions (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  extra_cost NUMERIC(14, 0) NOT NULL CHECK (extra_cost >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tariff_conds_cat ON tariff_conditions(category_id, sort_order);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  normalized_phone TEXT NOT NULL UNIQUE,
  latest_address TEXT NOT NULL DEFAULT '',
  latest_area TEXT NOT NULL DEFAULT '',
  first_lead_source TEXT NOT NULL CHECK (
    first_lead_source IN (
      'WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat', 'Lainnya'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS technicians (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialty_category_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_orders (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL UNIQUE,
  tracking_code TEXT UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
  service_date DATE NOT NULL,
  service_time VARCHAR(5) NOT NULL DEFAULT '09:00',
  customer_name_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  lead_source TEXT NOT NULL CHECK (
    lead_source IN (
      'WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat', 'Lainnya'
    )
  ),
  campaign_tag TEXT NOT NULL DEFAULT '',
  external_ref TEXT,
  idempotency_key TEXT,
  is_test BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL CHECK (
    status IN ('Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan')
  ),
  status_changed_at TIMESTAMPTZ,
  category_name_snapshot TEXT NOT NULL,
  spec_id TEXT NOT NULL,
  spec_label TEXT NOT NULL,
  condition_id TEXT NOT NULL,
  condition_label TEXT NOT NULL,
  custom_service_name TEXT,
  technician_id TEXT REFERENCES technicians(id) ON DELETE SET NULL,
  technician_name_snapshot TEXT,
  base_price NUMERIC(14, 0) NOT NULL CHECK (base_price >= 0),
  condition_cost NUMERIC(14, 0) NOT NULL CHECK (condition_cost >= 0),
  discount NUMERIC(14, 0) NOT NULL CHECK (discount >= 0),
  total_price NUMERIC(14, 0) NOT NULL CHECK (total_price >= 0),
  operational_cost NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (operational_cost >= 0),
  technician_fee NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (technician_fee >= 0),
  payment_status TEXT NOT NULL DEFAULT 'Belum Bayar' CHECK (
    payment_status IN ('Belum Bayar', 'DP', 'Lunas')
  ),
  payment_method TEXT NOT NULL DEFAULT 'Transfer Bank' CHECK (
    payment_method IN ('Transfer Bank', 'QRIS', 'Tunai')
  ),
  paid_amount NUMERIC(14, 0) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  notes TEXT NOT NULL DEFAULT '',
  field_report_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_orders_total_price CHECK (
    is_test OR total_price = GREATEST(0, base_price + condition_cost - discount)
  ),
  CONSTRAINT chk_orders_paid_bounds CHECK (
    is_test OR (paid_amount >= 0 AND paid_amount <= total_price)
  ),
  CONSTRAINT chk_orders_payment_status CHECK (
    is_test OR (
      (payment_status = 'Lunas' AND paid_amount = total_price)
      OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
      OR (payment_status = 'DP' AND paid_amount >= 0 AND paid_amount <= total_price)
    )
  ),
  CONSTRAINT chk_orders_cancelled_zero CHECK (
    is_test OR status <> 'Dibatalkan' OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_orders_date_time ON service_orders(service_date DESC, service_time DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer_date ON service_orders(customer_id, service_date ASC);
CREATE INDEX IF NOT EXISTS idx_orders_category ON service_orders(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON service_orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_lead ON service_orders(lead_source);
CREATE INDEX IF NOT EXISTS idx_orders_tech_date ON service_orders(technician_id, service_date);
CREATE INDEX IF NOT EXISTS idx_orders_is_test ON service_orders(is_test);
CREATE INDEX IF NOT EXISTS idx_orders_test_status_date ON service_orders(is_test, status, service_date DESC);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON service_orders(is_test, payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_category_date ON service_orders(is_test, category_id, service_date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key
  ON service_orders(idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS payment_ledger (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE RESTRICT,
  transaction_reference TEXT NOT NULL UNIQUE,
  transaction_type TEXT NOT NULL CHECK (
    transaction_type IN (
      'PAYMENT',
      'DOWN_PAYMENT',
      'ADDITIONAL_PAYMENT',
      'REFUND',
      'REVERSAL',
      'ADJUSTMENT_PLUS',
      'ADJUSTMENT_MINUS'
    )
  ),
  amount NUMERIC(14, 0) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('Transfer Bank', 'QRIS', 'Tunai')),
  resulting_payment_status TEXT NOT NULL CHECK (resulting_payment_status IN ('Belum Bayar', 'DP', 'Lunas')),
  reference_transaction_id TEXT REFERENCES payment_ledger(id) ON DELETE RESTRICT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL,
  idempotency_key TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT chk_ledger_refund_ref CHECK (
    transaction_type NOT IN ('REFUND', 'REVERSAL')
    OR reference_transaction_id IS NOT NULL
  )
);
CREATE INDEX IF NOT EXISTS idx_payment_ledger_order ON payment_ledger(order_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_payment_ledger_type_created ON payment_ledger(transaction_type, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_ledger_idempotency
  ON payment_ledger(order_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS invoice_sequences (
  date_key TEXT PRIMARY KEY,
  last_seq INTEGER NOT NULL CHECK (last_seq >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_media (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
  bucket TEXT NOT NULL CHECK (bucket IN ('before', 'after', 'document')),
  storage_provider TEXT NOT NULL CHECK (storage_provider IN ('local', 'gcs')),
  storage_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  sha256 TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_order_media_order_bucket ON order_media(order_id, bucket, deleted_at);

CREATE TABLE IF NOT EXISTS audit_events (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('order', 'tariff', 'customer', 'technician', 'system', 'rbac', 'rbac_security')),
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_audit_event_at ON audit_events(event_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_entity_date ON audit_events(entity_type, event_at DESC);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS operator_users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'administrator', 'finance', 'customer_service', 'operations', 'technician')),
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  session_version INTEGER NOT NULL DEFAULT 1 CHECK (session_version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_operator_users_role ON operator_users(role, is_active);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  operator_user_id TEXT REFERENCES operator_users(id) ON DELETE CASCADE,
  role_snapshot TEXT,
  session_version INTEGER NOT NULL DEFAULT 1,
  is_persistent BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_exp ON admin_sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_operator ON admin_sessions(operator_user_id);

CREATE TABLE IF NOT EXISTS technician_tokens (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
  technician_id TEXT NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  token_enc TEXT NOT NULL,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tech_tokens_order ON technician_tokens(order_id);

CREATE TABLE IF NOT EXISTS sheets_sync_queue (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id TEXT,
  operation TEXT NOT NULL CHECK (operation IN ('sync_order', 'delete_order', 'full_resync')),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'synced', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sheets_queue_status_retry ON sheets_sync_queue(status, next_retry_at);

CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION '% table is append-only and cannot be modified or deleted', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_events_append_only ON audit_events;
CREATE TRIGGER trg_audit_events_append_only
BEFORE UPDATE OR DELETE ON audit_events
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

DROP TRIGGER IF EXISTS trg_payment_ledger_append_only ON payment_ledger;
CREATE TRIGGER trg_payment_ledger_append_only
BEFORE UPDATE OR DELETE ON payment_ledger
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

CREATE TABLE IF NOT EXISTS sentinel_policy_state (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT 'system',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sentinel_incidents (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  status TEXT NOT NULL CHECK (
    status IN ('OPEN', 'DIAGNOSING', 'AWAITING_APPROVAL', 'REMEDIATING', 'VERIFIED_RESOLVED', 'ROLLBACK_TRIGGERED', 'ESCALATED', 'CLOSED')
  ),
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  source_layer TEXT NOT NULL,
  affected_module TEXT NOT NULL,
  error_code TEXT,
  error_description TEXT NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1 CHECK (occurrence_count >= 1),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_id TEXT,
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  root_cause TEXT NOT NULL,
  business_impact TEXT NOT NULL,
  ai_diagnosis_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  action_taken TEXT NOT NULL DEFAULT 'Belum ada tindakan',
  verification_result TEXT NOT NULL DEFAULT 'NOT_RUN' CHECK (verification_result IN ('NOT_RUN', 'PASSED', 'FAILED')),
  rollback_status TEXT NOT NULL DEFAULT 'NOT_NEEDED' CHECK (rollback_status IN ('NOT_NEEDED', 'SUCCEEDED', 'FAILED')),
  admin_action_required BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by TEXT,
  approved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sentinel_inc_status_sev ON sentinel_incidents(status, severity, updated_at DESC);

CREATE TABLE IF NOT EXISTS sentinel_security_alerts (
  id TEXT PRIMARY KEY,
  incident_id TEXT REFERENCES sentinel_incidents(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  actor_ip TEXT,
  actor_username TEXT,
  path TEXT,
  summary TEXT NOT NULL,
  evidence_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  blocked BOOLEAN NOT NULL DEFAULT TRUE,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS sentinel_remediation_actions (
  id TEXT PRIMARY KEY,
  incident_id TEXT NOT NULL REFERENCES sentinel_incidents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  action_key TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  mode TEXT NOT NULL CHECK (mode IN ('AUTO', 'ADMIN_APPROVED', 'REJECTED', 'BLOCKED_BY_POLICY', 'BLOCKED_KILL_SWITCH')),
  requested_by TEXT NOT NULL,
  approved_by TEXT,
  status TEXT NOT NULL CHECK (status IN ('PENDING_APPROVAL', 'EXECUTING', 'VERIFIED', 'ROLLED_BACK', 'FAILED', 'DENIED')),
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number >= 1),
  timeout_ms INTEGER NOT NULL DEFAULT 5000 CHECK (timeout_ms >= 100),
  before_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  after_state_json JSONB,
  verification_detail TEXT,
  rollback_detail TEXT,
  error_message TEXT
);

CREATE TABLE IF NOT EXISTS sentinel_notifications (
  id TEXT PRIMARY KEY,
  incident_id TEXT REFERENCES sentinel_incidents(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email', 'telegram', 'webhook')),
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('DELIVERED', 'QUEUED', 'SKIPPED_UNAPPROVED', 'FAILED')),
  title TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  affected_module TEXT NOT NULL,
  operational_impact TEXT NOT NULL,
  ai_action_summary TEXT NOT NULL,
  resolution_status TEXT NOT NULL,
  incident_link TEXT NOT NULL,
  read_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sentinel_retry_queue (
  id TEXT PRIMARY KEY,
  job_type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'dead_letter')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
  next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sentinel_dead_letter_queue (
  id TEXT PRIMARY KEY,
  original_job_id TEXT NOT NULL,
  job_type TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempts INTEGER NOT NULL,
  final_error TEXT NOT NULL,
  moved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  requeued_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sentinel_audit_trail (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor TEXT NOT NULL,
  event_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

DROP TRIGGER IF EXISTS trg_sentinel_audit_append_only ON sentinel_audit_trail;
CREATE TRIGGER trg_sentinel_audit_append_only
BEFORE UPDATE OR DELETE ON sentinel_audit_trail
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

COMMIT;
`;
