import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_MASTER_TARIFFS } from '../../src/utils/defaultCatalog.ts';
import { isProtectedLivePreviewPath } from './migrationEngine.ts';
import { bootstrapPhase4Schema } from './migrations/phase4SqliteMigrations.ts';

let testDataDirOverride: string | null = null;

export function getDataDir(): string {
  if (testDataDirOverride) {
    return testDataDirOverride;
  }
  return process.env.KSB_DATA_DIR?.trim()
    ? path.resolve(process.env.KSB_DATA_DIR.trim())
    : path.resolve(process.cwd(), 'data');
}

function getDbPath(): string {
  return path.join(getDataDir(), 'ksb_ops.sqlite');
}

let dbInstance: DatabaseSync | null = null;

export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      // ignore checkpoint failure during shutdown/reset
    }
    try {
      dbInstance.close();
    } catch {
      // ignore close failure
    }
    dbInstance = null;
  }
}

export function setDbDataDirOverride(dir: string | null): void {
  closeDb();
  testDataDirOverride = dir ? path.resolve(dir) : null;
}

interface MigrationSpec {
  version: string;
  description: string;
  requiresFkOff?: boolean;
  upSql: string;
  rollbackSql: string;
}

const MIGRATIONS: MigrationSpec[] = [
  {
    version: '001_initial_oltp_schema',
    description:
      'Create normalized OLTP tables: service_categories, tariff_specs, tariff_conditions, customers, service_orders, audit_events',
    upSql: `
      CREATE TABLE IF NOT EXISTS service_categories (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        short_name TEXT NOT NULL,
        spec_label TEXT NOT NULL,
        condition_label TEXT NOT NULL,
        repeat_cycle_days INTEGER NOT NULL CHECK (repeat_cycle_days >= 1 AND repeat_cycle_days <= 3650),
        is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tariff_specs (
        id TEXT PRIMARY KEY,
        category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        base_price INTEGER NOT NULL CHECK (base_price >= 0),
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS tariff_conditions (
        id TEXT PRIMARY KEY,
        category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        extra_cost INTEGER NOT NULL CHECK (extra_cost >= 0),
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        normalized_phone TEXT NOT NULL UNIQUE,
        latest_address TEXT NOT NULL DEFAULT '',
        latest_area TEXT NOT NULL DEFAULT '',
        first_lead_source TEXT NOT NULL CHECK (first_lead_source IN ('WhatsApp', 'TikTok', 'Repeat Order', 'Referensi')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS service_orders (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL UNIQUE,
        customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        time TEXT NOT NULL DEFAULT '09:00',
        customer_name_snapshot TEXT NOT NULL,
        customer_phone_snapshot TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        area TEXT NOT NULL DEFAULT '',
        lead_source TEXT NOT NULL CHECK (lead_source IN ('WhatsApp', 'TikTok', 'Repeat Order', 'Referensi')),
        status TEXT NOT NULL CHECK (status IN ('Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan')),
        category_name_snapshot TEXT NOT NULL,
        spec_id TEXT NOT NULL,
        spec_label TEXT NOT NULL,
        condition_id TEXT NOT NULL,
        condition_label TEXT NOT NULL,
        custom_service_name TEXT,
        base_price INTEGER NOT NULL CHECK (base_price >= 0),
        condition_cost INTEGER NOT NULL CHECK (condition_cost >= 0),
        discount INTEGER NOT NULL CHECK (discount >= 0),
        total_price INTEGER NOT NULL CHECK (total_price >= 0),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_at TEXT NOT NULL,
        entity_type TEXT NOT NULL CHECK (entity_type IN ('order', 'tariff', 'customer', 'system')),
        entity_id TEXT NOT NULL,
        action TEXT NOT NULL,
        actor TEXT NOT NULL,
        summary TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
    `,
    rollbackSql: `
      DROP TABLE IF EXISTS audit_events;
      DROP TABLE IF EXISTS service_orders;
      DROP TABLE IF EXISTS customers;
      DROP TABLE IF EXISTS tariff_conditions;
      DROP TABLE IF EXISTS tariff_specs;
      DROP TABLE IF EXISTS service_categories;
    `,
  },
  {
    version: '002_query_indexes',
    description:
      'Add query-pattern B-Tree indexes for orders, customers, tariffs, and audit trail',
    upSql: `
      CREATE INDEX IF NOT EXISTS idx_tariff_specs_cat ON tariff_specs(category_id, sort_order);
      CREATE INDEX IF NOT EXISTS idx_tariff_conds_cat ON tariff_conditions(category_id, sort_order);
      CREATE INDEX IF NOT EXISTS idx_orders_date_time ON service_orders(date DESC, time DESC);
      CREATE INDEX IF NOT EXISTS idx_orders_customer_date ON service_orders(customer_id, date ASC);
      CREATE INDEX IF NOT EXISTS idx_orders_category ON service_orders(category_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON service_orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_lead ON service_orders(lead_source);
      CREATE INDEX IF NOT EXISTS idx_audit_event_at ON audit_events(event_at DESC, id DESC);
    `,
    rollbackSql: `
      DROP INDEX IF EXISTS idx_audit_event_at;
      DROP INDEX IF EXISTS idx_orders_lead;
      DROP INDEX IF EXISTS idx_orders_status;
      DROP INDEX IF EXISTS idx_orders_category;
      DROP INDEX IF EXISTS idx_orders_customer_date;
      DROP INDEX IF EXISTS idx_orders_date_time;
      DROP INDEX IF EXISTS idx_tariff_conds_cat;
      DROP INDEX IF EXISTS idx_tariff_specs_cat;
    `,
  },
  {
    version: '003_technicians_and_payments',
    description:
      'Add technicians roster table, technician assignment FK & payment tracking columns on service_orders, and extend audit_events entity types',
    upSql: `
      CREATE TABLE IF NOT EXISTS technicians (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        specialty_category_ids_json TEXT NOT NULL DEFAULT '[]',
        is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      ALTER TABLE service_orders ADD COLUMN technician_id TEXT REFERENCES technicians(id) ON DELETE SET NULL;
      ALTER TABLE service_orders ADD COLUMN technician_name_snapshot TEXT;
      ALTER TABLE service_orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'Belum Bayar' CHECK (payment_status IN ('Belum Bayar', 'DP', 'Lunas'));
      ALTER TABLE service_orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'Transfer Bank' CHECK (payment_method IN ('Transfer Bank', 'QRIS', 'Tunai'));
      ALTER TABLE service_orders ADD COLUMN paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0);

      CREATE INDEX IF NOT EXISTS idx_orders_tech_date ON service_orders(technician_id, date);

      UPDATE service_orders
      SET payment_status = 'Lunas', paid_amount = total_price
      WHERE status = 'Selesai' AND payment_status = 'Belum Bayar' AND paid_amount = 0;

      CREATE TABLE IF NOT EXISTS audit_events_v3 (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_at TEXT NOT NULL,
        entity_type TEXT NOT NULL CHECK (entity_type IN ('order', 'tariff', 'customer', 'technician', 'system')),
        entity_id TEXT NOT NULL,
        action TEXT NOT NULL,
        actor TEXT NOT NULL,
        summary TEXT NOT NULL,
        payload_json TEXT NOT NULL
      );
      INSERT INTO audit_events_v3 (id, event_at, entity_type, entity_id, action, actor, summary, payload_json)
      SELECT id, event_at, entity_type, entity_id, action, actor, summary, payload_json FROM audit_events;
      DROP TABLE audit_events;
      ALTER TABLE audit_events_v3 RENAME TO audit_events;
      CREATE INDEX IF NOT EXISTS idx_audit_event_at ON audit_events(event_at DESC, id DESC);
    `,
    rollbackSql: `
      DROP INDEX IF EXISTS idx_orders_tech_date;
      DROP TABLE IF EXISTS technicians;
    `,
  },
  {
    version: '004_editable_services_and_omnichannel',
    description:
      'Add editable metadata columns on service_categories (description, icon_key, is_active, show_on_public, sort_order), expand lead sources to Instagram/Website/Linktree, and add campaign_tag/external_ref on service_orders',
    requiresFkOff: true,
    upSql: `
      ALTER TABLE service_categories ADD COLUMN description TEXT NOT NULL DEFAULT '';
      ALTER TABLE service_categories ADD COLUMN icon_key TEXT NOT NULL DEFAULT 'jasa_custom';
      ALTER TABLE service_categories ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
      ALTER TABLE service_categories ADD COLUMN show_on_public INTEGER NOT NULL DEFAULT 1 CHECK (show_on_public IN (0, 1));
      ALTER TABLE service_categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

      UPDATE service_categories
      SET icon_key = id,
          sort_order = COALESCE(CAST(code AS INTEGER), 0)
      WHERE sort_order = 0;

      CREATE TABLE customers_v4 (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        normalized_phone TEXT NOT NULL UNIQUE,
        latest_address TEXT NOT NULL DEFAULT '',
        latest_area TEXT NOT NULL DEFAULT '',
        first_lead_source TEXT NOT NULL CHECK (first_lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Website', 'Linktree', 'Repeat Order', 'Referensi')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO customers_v4 (
        id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
      )
      SELECT
        id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
      FROM customers;
      DROP TABLE customers;
      ALTER TABLE customers_v4 RENAME TO customers;

      CREATE TABLE service_orders_v4 (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL UNIQUE,
        customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        time TEXT NOT NULL DEFAULT '09:00',
        customer_name_snapshot TEXT NOT NULL,
        customer_phone_snapshot TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        area TEXT NOT NULL DEFAULT '',
        lead_source TEXT NOT NULL CHECK (lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Website', 'Linktree', 'Repeat Order', 'Referensi')),
        campaign_tag TEXT NOT NULL DEFAULT '',
        external_ref TEXT,
        status TEXT NOT NULL CHECK (status IN ('Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan')),
        category_name_snapshot TEXT NOT NULL,
        spec_id TEXT NOT NULL,
        spec_label TEXT NOT NULL,
        condition_id TEXT NOT NULL,
        condition_label TEXT NOT NULL,
        custom_service_name TEXT,
        technician_id TEXT REFERENCES technicians(id) ON DELETE SET NULL,
        technician_name_snapshot TEXT,
        base_price INTEGER NOT NULL CHECK (base_price >= 0),
        condition_cost INTEGER NOT NULL CHECK (condition_cost >= 0),
        discount INTEGER NOT NULL CHECK (discount >= 0),
        total_price INTEGER NOT NULL CHECK (total_price >= 0),
        payment_status TEXT NOT NULL DEFAULT 'Belum Bayar' CHECK (payment_status IN ('Belum Bayar', 'DP', 'Lunas')),
        payment_method TEXT NOT NULL DEFAULT 'Transfer Bank' CHECK (payment_method IN ('Transfer Bank', 'QRIS', 'Tunai')),
        paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO service_orders_v4 (
        id, invoice_number, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, campaign_tag, external_ref, status, category_name_snapshot,
        spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price,
        payment_status, payment_method, paid_amount, notes, created_at, updated_at
      )
      SELECT
        id, invoice_number, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, '', NULL, status, category_name_snapshot,
        spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price,
        payment_status, payment_method, paid_amount, notes, created_at, updated_at
      FROM service_orders;

      DROP TABLE service_orders;
      ALTER TABLE service_orders_v4 RENAME TO service_orders;

      CREATE INDEX IF NOT EXISTS idx_orders_date_time ON service_orders(date DESC, time DESC);
      CREATE INDEX IF NOT EXISTS idx_orders_customer_date ON service_orders(customer_id, date ASC);
      CREATE INDEX IF NOT EXISTS idx_orders_category ON service_orders(category_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON service_orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_lead ON service_orders(lead_source);
      CREATE INDEX IF NOT EXISTS idx_orders_tech_date ON service_orders(technician_id, date);
    `,
    rollbackSql: `
      -- Non-destructive metadata columns retained on rollback
      SELECT 1;
    `,
  },
  {
    version: '005_security_costs_and_field_evidence',
    description:
      'Add app_settings for admin passcode hash & session version, plus operational_cost, technician_fee, and technician field photo/report columns on service_orders',
    upSql: `
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      ALTER TABLE service_orders ADD COLUMN operational_cost INTEGER NOT NULL DEFAULT 0 CHECK (operational_cost >= 0);
      ALTER TABLE service_orders ADD COLUMN technician_fee INTEGER NOT NULL DEFAULT 0 CHECK (technician_fee >= 0);
      ALTER TABLE service_orders ADD COLUMN before_photos_json TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE service_orders ADD COLUMN after_photos_json TEXT NOT NULL DEFAULT '[]';
      ALTER TABLE service_orders ADD COLUMN field_report_notes TEXT NOT NULL DEFAULT '';
    `,
    rollbackSql: `
      DROP TABLE IF EXISTS app_settings;
    `,
  },
  {
    version: '006_access_isolation_sessions_and_tracking',
    description:
      'Add server-stored hashed admin_sessions, 32-byte hashed technician_tokens (1 token = 1 order), random tracking_code, and status_changed_at',
    upSql: `
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        is_persistent INTEGER NOT NULL DEFAULT 0 CHECK (is_persistent IN (0, 1)),
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_admin_sessions_exp ON admin_sessions(expires_at);

      CREATE TABLE IF NOT EXISTS technician_tokens (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES service_orders(id) ON DELETE CASCADE,
        technician_id TEXT NOT NULL REFERENCES technicians(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        token_enc TEXT NOT NULL,
        expires_at TEXT,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_tech_tokens_order ON technician_tokens(order_id);
      CREATE INDEX IF NOT EXISTS idx_tech_tokens_hash ON technician_tokens(token_hash);

      ALTER TABLE service_orders ADD COLUMN tracking_code TEXT;
      ALTER TABLE service_orders ADD COLUMN status_changed_at TEXT;

      UPDATE service_orders SET status_changed_at = updated_at WHERE status_changed_at IS NULL;
    `,
    rollbackSql: `
      DROP INDEX IF EXISTS idx_tech_tokens_hash;
      DROP INDEX IF EXISTS idx_tech_tokens_order;
      DROP TABLE IF EXISTS technician_tokens;
      DROP INDEX IF EXISTS idx_admin_sessions_exp;
      DROP TABLE IF EXISTS admin_sessions;
    `,
  },
  {
    version: '007_channels_canon_idempotency_and_sheets_queue',
    description:
      'Canonicalize 7 lead sources (map Repeat Order -> Langganan/Repeat, Linktree/Referensi -> Lainnya), add idempotency_key and is_test on service_orders, and create sheets_sync_queue',
    requiresFkOff: true,
    upSql: `
      CREATE TABLE customers_v7 (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        normalized_phone TEXT NOT NULL UNIQUE,
        latest_address TEXT NOT NULL DEFAULT '',
        latest_area TEXT NOT NULL DEFAULT '',
        first_lead_source TEXT NOT NULL CHECK (first_lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat', 'Lainnya')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO customers_v7 (
        id, name, phone, normalized_phone, latest_address, latest_area, first_lead_source, created_at, updated_at
      )
      SELECT
        id, name, phone, normalized_phone, latest_address, latest_area,
        CASE
          WHEN first_lead_source = 'Repeat Order' THEN 'Langganan/Repeat'
          WHEN first_lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat') THEN first_lead_source
          ELSE 'Lainnya'
        END,
        created_at, updated_at
      FROM customers;

      DROP TABLE customers;
      ALTER TABLE customers_v7 RENAME TO customers;

      CREATE TABLE service_orders_v7 (
        id TEXT PRIMARY KEY,
        invoice_number TEXT NOT NULL UNIQUE,
        tracking_code TEXT,
        customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        time TEXT NOT NULL DEFAULT '09:00',
        customer_name_snapshot TEXT NOT NULL,
        customer_phone_snapshot TEXT NOT NULL,
        address TEXT NOT NULL DEFAULT '',
        area TEXT NOT NULL DEFAULT '',
        lead_source TEXT NOT NULL CHECK (lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat', 'Lainnya')),
        campaign_tag TEXT NOT NULL DEFAULT '',
        external_ref TEXT,
        idempotency_key TEXT,
        is_test INTEGER NOT NULL DEFAULT 0 CHECK (is_test IN (0, 1)),
        status TEXT NOT NULL CHECK (status IN ('Baru Masuk', 'Dijadwalkan', 'Dikerjakan', 'Selesai', 'Dibatalkan')),
        status_changed_at TEXT,
        category_name_snapshot TEXT NOT NULL,
        spec_id TEXT NOT NULL,
        spec_label TEXT NOT NULL,
        condition_id TEXT NOT NULL,
        condition_label TEXT NOT NULL,
        custom_service_name TEXT,
        technician_id TEXT REFERENCES technicians(id) ON DELETE SET NULL,
        technician_name_snapshot TEXT,
        base_price INTEGER NOT NULL CHECK (base_price >= 0),
        condition_cost INTEGER NOT NULL CHECK (condition_cost >= 0),
        discount INTEGER NOT NULL CHECK (discount >= 0),
        total_price INTEGER NOT NULL CHECK (total_price >= 0),
        operational_cost INTEGER NOT NULL DEFAULT 0 CHECK (operational_cost >= 0),
        technician_fee INTEGER NOT NULL DEFAULT 0 CHECK (technician_fee >= 0),
        payment_status TEXT NOT NULL DEFAULT 'Belum Bayar' CHECK (payment_status IN ('Belum Bayar', 'DP', 'Lunas')),
        payment_method TEXT NOT NULL DEFAULT 'Transfer Bank' CHECK (payment_method IN ('Transfer Bank', 'QRIS', 'Tunai')),
        paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
        notes TEXT NOT NULL DEFAULT '',
        before_photos_json TEXT NOT NULL DEFAULT '[]',
        after_photos_json TEXT NOT NULL DEFAULT '[]',
        field_report_notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      INSERT INTO service_orders_v7 (
        id, invoice_number, tracking_code, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        lead_source, campaign_tag, external_ref, idempotency_key, is_test, status, status_changed_at,
        category_name_snapshot, spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
        payment_status, payment_method, paid_amount, notes,
        before_photos_json, after_photos_json, field_report_notes,
        created_at, updated_at
      )
      SELECT
        id, invoice_number, tracking_code, customer_id, category_id, date, time,
        customer_name_snapshot, customer_phone_snapshot, address, area,
        CASE
          WHEN lead_source = 'Repeat Order' THEN 'Langganan/Repeat'
          WHEN lead_source IN ('WhatsApp', 'TikTok', 'Instagram', 'Facebook', 'Website', 'Langganan/Repeat') THEN lead_source
          ELSE 'Lainnya'
        END,
        campaign_tag, external_ref, NULL, 0, status, status_changed_at,
        category_name_snapshot, spec_id, spec_label, condition_id, condition_label, custom_service_name,
        technician_id, technician_name_snapshot,
        base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
        payment_status, payment_method, paid_amount, notes,
        before_photos_json, after_photos_json, field_report_notes,
        created_at, updated_at
      FROM service_orders;

      DROP TABLE service_orders;
      ALTER TABLE service_orders_v7 RENAME TO service_orders;

      CREATE INDEX IF NOT EXISTS idx_orders_date_time ON service_orders(date DESC, time DESC);
      CREATE INDEX IF NOT EXISTS idx_orders_customer_date ON service_orders(customer_id, date ASC);
      CREATE INDEX IF NOT EXISTS idx_orders_category ON service_orders(category_id);
      CREATE INDEX IF NOT EXISTS idx_orders_status ON service_orders(status);
      CREATE INDEX IF NOT EXISTS idx_orders_lead ON service_orders(lead_source);
      CREATE INDEX IF NOT EXISTS idx_orders_tech_date ON service_orders(technician_id, date);
      CREATE INDEX IF NOT EXISTS idx_orders_is_test ON service_orders(is_test);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON service_orders(tracking_code);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key
        ON service_orders(idempotency_key) WHERE idempotency_key IS NOT NULL;

      CREATE TABLE IF NOT EXISTS sheets_sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT,
        operation TEXT NOT NULL CHECK (operation IN ('sync_order', 'delete_order', 'full_resync')),
        payload_json TEXT NOT NULL DEFAULT '{}',
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'synced', 'failed')),
        attempts INTEGER NOT NULL DEFAULT 0,
        next_retry_at TEXT NOT NULL,
        last_error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_sheets_queue_status_retry
        ON sheets_sync_queue(status, next_retry_at);
    `,
    rollbackSql: `
      DROP INDEX IF EXISTS idx_sheets_queue_status_retry;
      DROP TABLE IF EXISTS sheets_sync_queue;
    `,
  },
  {
    version: '008_audit_immutability_and_order_guards',
    description:
      'Enforce append-only immutability on audit_events (DB-03) and cross-column financial/payment consistency triggers on non-test service_orders (DB-04)',
    upSql: `
      CREATE TRIGGER IF NOT EXISTS trg_audit_events_prevent_update
      BEFORE UPDATE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'DB-03: audit_events bersifat append-only dan tidak dapat diubah.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_audit_events_prevent_delete
      BEFORE DELETE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'DB-03: audit_events bersifat append-only dan tidak dapat dihapus.');
      END;

      CREATE TRIGGER IF NOT EXISTS trg_service_orders_validate_insert
      BEFORE INSERT ON service_orders
      WHEN NEW.is_test = 0
      BEGIN
        SELECT CASE
          WHEN NEW.total_price != MAX(0, NEW.base_price + NEW.condition_cost - NEW.discount)
          THEN RAISE(ABORT, 'DB-04: total_price tidak konsisten dengan base_price + condition_cost - discount.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'Lunas' AND NEW.paid_amount != NEW.total_price
          THEN RAISE(ABORT, 'DB-04: status Lunas mewajibkan paid_amount sama dengan total_price.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'Belum Bayar' AND NEW.paid_amount != 0
          THEN RAISE(ABORT, 'DB-04: status Belum Bayar mewajibkan paid_amount = 0.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'DP' AND (NEW.paid_amount < 0 OR NEW.paid_amount > NEW.total_price)
          THEN RAISE(ABORT, 'DB-04: paid_amount untuk DP harus di antara 0 dan total_price.')
        END;
        SELECT CASE
          WHEN NEW.status = 'Dibatalkan' AND (NEW.payment_status != 'Belum Bayar' OR NEW.paid_amount != 0)
          THEN RAISE(ABORT, 'DB-04: order Dibatalkan wajib berstatus Belum Bayar (paid_amount = 0).')
        END;
      END;

      CREATE TRIGGER IF NOT EXISTS trg_service_orders_validate_update
      BEFORE UPDATE ON service_orders
      WHEN NEW.is_test = 0
      BEGIN
        SELECT CASE
          WHEN NEW.total_price != MAX(0, NEW.base_price + NEW.condition_cost - NEW.discount)
          THEN RAISE(ABORT, 'DB-04: total_price tidak konsisten dengan base_price + condition_cost - discount.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'Lunas' AND NEW.paid_amount != NEW.total_price
          THEN RAISE(ABORT, 'DB-04: status Lunas mewajibkan paid_amount sama dengan total_price.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'Belum Bayar' AND NEW.paid_amount != 0
          THEN RAISE(ABORT, 'DB-04: status Belum Bayar mewajibkan paid_amount = 0.')
        END;
        SELECT CASE
          WHEN NEW.payment_status = 'DP' AND (NEW.paid_amount < 0 OR NEW.paid_amount > NEW.total_price)
          THEN RAISE(ABORT, 'DB-04: paid_amount untuk DP harus di antara 0 dan total_price.')
        END;
        SELECT CASE
          WHEN NEW.status = 'Dibatalkan' AND (NEW.payment_status != 'Belum Bayar' OR NEW.paid_amount != 0)
          THEN RAISE(ABORT, 'DB-04: order Dibatalkan wajib berstatus Belum Bayar (paid_amount = 0).')
        END;
      END;
    `,
    rollbackSql: `
      DROP TRIGGER IF EXISTS trg_audit_events_prevent_update;
      DROP TRIGGER IF EXISTS trg_audit_events_prevent_delete;
      DROP TRIGGER IF EXISTS trg_service_orders_validate_insert;
      DROP TRIGGER IF EXISTS trg_service_orders_validate_update;
    `,
  },
];

const TRACKING_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateRandomTrackingCode(): string {
  const bytes = crypto.randomBytes(8);
  let out = 'TRK-';
  for (let i = 0; i < 8; i++) {
    out += TRACKING_ALPHABET[bytes[i] % TRACKING_ALPHABET.length];
  }
  return out;
}

function backfillTrackingCodes(db: DatabaseSync) {
  const missing = db
    .prepare('SELECT id FROM service_orders WHERE tracking_code IS NULL OR tracking_code = \'\'')
    .all() as { id: string }[];

  if (missing.length > 0) {
    const upd = db.prepare('UPDATE service_orders SET tracking_code = ? WHERE id = ?');
    for (const row of missing) {
      let code = generateRandomTrackingCode();
      while (db.prepare('SELECT 1 FROM service_orders WHERE tracking_code = ?').get(code)) {
        code = generateRandomTrackingCode();
      }
      upd.run(code, row.id);
    }
  }

  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_code ON service_orders(tracking_code);'
  );
}

function backfillDefaultCategoryDescriptions(db: DatabaseSync) {
  const upd = db.prepare(
    `UPDATE service_categories
     SET description = ?
     WHERE id = ? AND (description IS NULL OR description = '')`
  );
  for (const cat of DEFAULT_MASTER_TARIFFS) {
    upd.run(cat.description, cat.id);
  }
}

function applyMigrations(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      applied_at TEXT NOT NULL,
      rollback_sql TEXT NOT NULL
    );
  `);

  const checkStmt = db.prepare(
    'SELECT version FROM schema_migrations WHERE version = ?'
  );
  const insertMigStmt = db.prepare(
    'INSERT INTO schema_migrations (version, description, applied_at, rollback_sql) VALUES (?, ?, ?, ?)'
  );

  for (const mig of MIGRATIONS) {
    const existing = checkStmt.get(mig.version) as { version?: string } | undefined;
    if (!existing) {
      if (mig.requiresFkOff) {
        db.exec('PRAGMA foreign_keys = OFF;');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        db.exec(mig.upSql);
        insertMigStmt.run(
          mig.version,
          mig.description,
          new Date().toISOString(),
          mig.rollbackSql.trim()
        );
        db.exec('COMMIT');
      } catch (err) {
        db.exec('ROLLBACK');
        if (mig.requiresFkOff) {
          db.exec('PRAGMA foreign_keys = ON;');
        }
        throw err;
      }
      if (mig.requiresFkOff) {
        db.exec('PRAGMA foreign_keys = ON;');
        const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
        if (fkViolations.length > 0) {
          throw new Error(
            `Foreign key integrity check failed after ${mig.version}: ${JSON.stringify(fkViolations)}`
          );
        }
      }
    }
  }

  backfillDefaultCategoryDescriptions(db);
  backfillTrackingCodes(db);
}

export function seedDatabaseIfEmpty(db: DatabaseSync, forceReset = false) {
  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM service_categories')
    .get() as { cnt: number };

  if (!forceReset && countRow.cnt > 0) {
    return;
  }

  const nowISO = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    if (forceReset) {
      db.exec('DELETE FROM service_orders');
      db.exec('DELETE FROM customers');
      db.exec('DELETE FROM technicians');
      db.exec('DELETE FROM tariff_specs');
      db.exec('DELETE FROM tariff_conditions');
      db.exec('DELETE FROM service_categories');
    }

    const insertCat = db.prepare(`
      INSERT INTO service_categories (
        id, code, name, short_name, description, icon_key,
        spec_label, condition_label, repeat_cycle_days, is_custom,
        is_active, show_on_public, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertSpec = db.prepare(`
      INSERT INTO tariff_specs (id, category_id, label, base_price, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertCond = db.prepare(`
      INSERT INTO tariff_conditions (id, category_id, label, extra_cost, sort_order)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const cat of DEFAULT_MASTER_TARIFFS) {
      insertCat.run(
        cat.id,
        cat.code,
        cat.name,
        cat.shortName,
        cat.description,
        cat.iconKey,
        cat.specLabel,
        cat.conditionLabel,
        cat.repeatCycleDays,
        cat.isCustom ? 1 : 0,
        cat.isActive ? 1 : 0,
        cat.showOnPublic ? 1 : 0,
        cat.sortOrder,
        nowISO
      );
      cat.specs.forEach((s, idx) => {
        insertSpec.run(s.id, cat.id, s.label, s.basePrice, idx);
      });
      cat.conditions.forEach((c, idx) => {
        insertCond.run(c.id, cat.id, c.label, c.extraCost, idx);
      });
    }

    db.prepare(
      `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
       VALUES (?, 'system', 'ksb_ops', ?, 'system', ?, ?)`
    ).run(
      nowISO,
      forceReset ? 'RESET_SAMPLE_DATA' : 'INITIAL_SEED',
      forceReset
        ? `Reset database operasional bersih (0 order, 0 teknisi) & ${DEFAULT_MASTER_TARIFFS.length} kategori Master Jasa.`
        : `Inisialisasi database SQLite OLTP (ADIS): ${DEFAULT_MASTER_TARIFFS.length} kategori Master Jasa siap digunakan.`,
      JSON.stringify({
        ordersCount: 0,
        techniciansCount: 0,
        categoriesCount: DEFAULT_MASTER_TARIFFS.length,
      })
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const dbPath = getDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA busy_timeout = 5000;');

  applyMigrations(db);
  if (
    process.env.KSB_ENABLE_PHASE4_MIGRATIONS === '1' &&
    !isProtectedLivePreviewPath(dbPath)
  ) {
    bootstrapPhase4Schema(db);
  }
  seedDatabaseIfEmpty(db, false);

  dbInstance = db;
  return dbInstance;
}
