import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { MigrationStep } from '../migrationEngine.ts';

const MIG_009_UP = `
  CREATE INDEX IF NOT EXISTS idx_sheets_queue_status_updated
    ON sheets_sync_queue(status, updated_at);
`;

const MIG_009_DOWN = `
  DROP INDEX IF EXISTS idx_sheets_queue_status_updated;
`;

const MIG_010_UP = `
  CREATE TABLE service_orders_v10 (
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
    updated_at TEXT NOT NULL,
    CHECK (is_test = 1 OR total_price = MAX(0, base_price + condition_cost - discount)),
    CHECK (is_test = 1 OR (paid_amount >= 0 AND paid_amount <= total_price)),
    CHECK (
      is_test = 1 OR (
        (payment_status = 'Lunas' AND paid_amount = total_price)
        OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
        OR (payment_status = 'DP' AND paid_amount >= 0 AND paid_amount <= total_price)
      )
    ),
    CHECK (
      is_test = 1 OR status != 'Dibatalkan' OR (payment_status = 'Belum Bayar' AND paid_amount = 0)
    )
  );

  INSERT INTO service_orders_v10 (
    id, invoice_number, tracking_code, customer_id, category_id, date, time,
    customer_name_snapshot, customer_phone_snapshot, address, area,
    lead_source, campaign_tag, external_ref, idempotency_key, is_test,
    status, status_changed_at, category_name_snapshot, spec_id, spec_label,
    condition_id, condition_label, custom_service_name, technician_id, technician_name_snapshot,
    base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
    payment_status, payment_method, paid_amount, notes,
    before_photos_json, after_photos_json, field_report_notes, created_at, updated_at
  )
  SELECT
    id, invoice_number, tracking_code, customer_id, category_id, date, time,
    customer_name_snapshot, customer_phone_snapshot, address, area,
    lead_source, campaign_tag, external_ref, idempotency_key, is_test,
    status, status_changed_at, category_name_snapshot, spec_id, spec_label,
    condition_id, condition_label, custom_service_name, technician_id, technician_name_snapshot,
    base_price, condition_cost, discount, total_price, operational_cost, technician_fee,
    payment_status, payment_method, paid_amount, notes,
    before_photos_json, after_photos_json, field_report_notes, created_at, updated_at
  FROM service_orders;

  DROP TABLE service_orders;
  ALTER TABLE service_orders_v10 RENAME TO service_orders;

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
    created_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_order_media_order_bucket
    ON order_media(order_id, bucket, deleted_at);
`;

const MIG_010_DOWN = `
  DROP INDEX IF EXISTS idx_order_media_order_bucket;
  DROP TABLE IF EXISTS order_media;
`;

const MIG_011_UP = `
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
    amount INTEGER NOT NULL CHECK (amount > 0),
    payment_method TEXT NOT NULL CHECK (payment_method IN ('Transfer Bank', 'QRIS', 'Tunai')),
    resulting_payment_status TEXT NOT NULL CHECK (resulting_payment_status IN ('Belum Bayar', 'DP', 'Lunas')),
    reference_transaction_id TEXT REFERENCES payment_ledger(id) ON DELETE RESTRICT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    created_by TEXT NOT NULL,
    idempotency_key TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    CHECK (
      transaction_type NOT IN ('REFUND', 'REVERSAL')
      OR reference_transaction_id IS NOT NULL
    )
  );

  CREATE INDEX IF NOT EXISTS idx_payment_ledger_order
    ON payment_ledger(order_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_payment_ledger_ref_tx
    ON payment_ledger(reference_transaction_id) WHERE reference_transaction_id IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_payment_ledger_idempotency
    ON payment_ledger(order_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

  CREATE TRIGGER IF NOT EXISTS trg_payment_ledger_prevent_update
  BEFORE UPDATE ON payment_ledger
  BEGIN
    SELECT RAISE(ABORT, 'DB-04: payment_ledger bersifat append-only dan tidak dapat diubah.');
  END;

  CREATE TRIGGER IF NOT EXISTS trg_payment_ledger_prevent_delete
  BEFORE DELETE ON payment_ledger
  BEGIN
    SELECT RAISE(ABORT, 'DB-04: payment_ledger bersifat append-only dan tidak dapat dihapus.');
  END;
`;

const MIG_011_DOWN = `
  DROP TRIGGER IF EXISTS trg_payment_ledger_prevent_delete;
  DROP TRIGGER IF EXISTS trg_payment_ledger_prevent_update;
  DROP INDEX IF EXISTS idx_payment_ledger_idempotency;
  DROP INDEX IF EXISTS idx_payment_ledger_ref_tx;
  DROP INDEX IF EXISTS idx_payment_ledger_order;
  DROP TABLE IF EXISTS payment_ledger;
`;

const MIG_012_UP = `
  CREATE TABLE IF NOT EXISTS invoice_sequences (
    date_key TEXT PRIMARY KEY,
    last_seq INTEGER NOT NULL CHECK (last_seq >= 0),
    updated_at TEXT NOT NULL
  );
`;

const MIG_012_DOWN = `
  DROP TABLE IF EXISTS invoice_sequences;
`;

export function buildPhase3SqliteMigrations(): MigrationStep[] {
  let preMig010Stats: { count: number; totalSum: number } | null = null;

  return [
    {
      version: '009_migration_checksum_and_queue_retention_meta',
      description:
        'Add index for sheets_sync_queue retention cleanup and record Phase 3 SHA-256 migration metadata',
      upSql: MIG_009_UP,
      rollbackSql: MIG_009_DOWN,
      checksumSource: MIG_009_UP,
    },
    {
      version: '010_service_orders_table_checks_and_order_media',
      description:
        'Rebuild service_orders with table-level cross-column CHECK constraints (DB-04) and add order_media metadata table (SEC-11/GAP-09)',
      requiresFkOff: true,
      upSql: MIG_010_UP,
      rollbackSql: MIG_010_DOWN,
      checksumSource: MIG_010_UP,
      precondition: (db: DatabaseSync) => {
        const badRows = db
          .prepare(
            `SELECT id, invoice_number FROM service_orders
             WHERE is_test = 0 AND (
               total_price != MAX(0, base_price + condition_cost - discount)
               OR paid_amount < 0 OR paid_amount > total_price
               OR (payment_status = 'Lunas' AND paid_amount != total_price)
               OR (payment_status = 'Belum Bayar' AND paid_amount != 0)
               OR (status = 'Dibatalkan' AND (payment_status != 'Belum Bayar' OR paid_amount != 0))
             )`
          )
          .all() as { id: string; invoice_number: string }[];

        if (badRows.length > 0) {
          throw new Error(
            `Precondition 010 gagal: ditemukan ${badRows.length} order tidak konsisten (${badRows
              .map((r) => r.invoice_number)
              .join(', ')}).`
          );
        }

        const stats = db
          .prepare(
            'SELECT COUNT(*) AS cnt, COALESCE(SUM(total_price), 0) AS total_sum FROM service_orders'
          )
          .get() as { cnt: number; total_sum: number };
        preMig010Stats = { count: stats.cnt, totalSum: stats.total_sum };
      },
      postcondition: (db: DatabaseSync) => {
        if (preMig010Stats) {
          const stats = db
            .prepare(
              'SELECT COUNT(*) AS cnt, COALESCE(SUM(total_price), 0) AS total_sum FROM service_orders'
            )
            .get() as { cnt: number; total_sum: number };
          if (
            stats.cnt !== preMig010Stats.count ||
            stats.total_sum !== preMig010Stats.totalSum
          ) {
            throw new Error(
              `Postcondition 010 gagal: mismatch baris/total (${preMig010Stats.count}/${preMig010Stats.totalSum} vs ${stats.cnt}/${stats.total_sum}).`
            );
          }
        }
        const mediaTable = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='order_media'")
          .get() as { name?: string } | undefined;
        if (!mediaTable?.name) {
          throw new Error('Postcondition 010 gagal: tabel order_media tidak terbentuk.');
        }
      },
    },
    {
      version: '011_payment_ledger_append_only',
      description:
        'Create append-only payment_ledger table with immutability triggers and backfill opening balances from service_orders',
      upSql: MIG_011_UP,
      rollbackSql: MIG_011_DOWN,
      checksumSource: MIG_011_UP + '::backfill-v1',
      upRun: (db: DatabaseSync) => {
        const paidOrders = db
          .prepare(
            `SELECT id, invoice_number, payment_status, payment_method, paid_amount, created_at
             FROM service_orders
             WHERE paid_amount > 0`
          )
          .all() as {
          id: string;
          invoice_number: string;
          payment_status: 'Belum Bayar' | 'DP' | 'Lunas';
          payment_method: 'Transfer Bank' | 'QRIS' | 'Tunai';
          paid_amount: number;
          created_at: string;
        }[];

        const ins = db.prepare(`
          INSERT INTO payment_ledger (
            id, order_id, transaction_reference, transaction_type,
            amount, payment_method, resulting_payment_status,
            reference_transaction_id, notes, created_at, created_by,
            idempotency_key, metadata_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'migration_011', ?, ?)
        `);

        for (const row of paidOrders) {
          const txType = row.payment_status === 'DP' ? 'DOWN_PAYMENT' : 'PAYMENT';
          ins.run(
            `pay-bf-${crypto.randomUUID()}`,
            row.id,
            `TRX-BF-${row.invoice_number}`,
            txType,
            row.paid_amount,
            row.payment_method,
            row.payment_status,
            `Backfill saldo pembukaan dari order ${row.invoice_number}`,
            row.created_at,
            `backfill:${row.id}`,
            JSON.stringify({ backfill: true })
          );
        }
      },
      postcondition: (db: DatabaseSync) => {
        const mismatches = db
          .prepare(
            `SELECT so.id
             FROM service_orders so
             LEFT JOIN (
               SELECT order_id,
                 COALESCE(SUM(CASE
                   WHEN transaction_type IN ('PAYMENT','DOWN_PAYMENT','ADDITIONAL_PAYMENT','ADJUSTMENT_PLUS') THEN amount
                   ELSE -amount
                 END), 0) AS net_paid
               FROM payment_ledger
               GROUP BY order_id
             ) pl ON pl.order_id = so.id
             WHERE so.is_test = 0 AND so.paid_amount != COALESCE(pl.net_paid, 0)`
          )
          .all() as { id: string }[];
        if (mismatches.length > 0) {
          throw new Error(
            `Postcondition 011 gagal: ${mismatches.length} order tidak sinkron dengan payment_ledger.`
          );
        }
      },
    },
    {
      version: '012_invoice_sequences',
      description:
        'Create atomic invoice_sequences table and backfill max daily sequences from existing service_orders (DB-09)',
      upSql: MIG_012_UP,
      rollbackSql: MIG_012_DOWN,
      checksumSource: MIG_012_UP + '::backfill-seq-v1',
      upRun: (db: DatabaseSync) => {
        const rows = db
          .prepare('SELECT invoice_number FROM service_orders')
          .all() as { invoice_number: string }[];
        const maxByDateKey = new Map<string, number>();
        for (const r of rows) {
          const match = /^KSB-(\d{6})-(\d+)$/.exec(r.invoice_number);
          if (!match) continue;
          const dateKey = match[1];
          const seq = Number.parseInt(match[2], 10);
          if (!Number.isFinite(seq) || seq < 0) continue;
          const prev = maxByDateKey.get(dateKey) ?? 0;
          if (seq > prev) maxByDateKey.set(dateKey, seq);
        }
        const nowISO = new Date().toISOString();
        const ins = db.prepare(
          `INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(date_key) DO UPDATE SET
             last_seq = MAX(invoice_sequences.last_seq, excluded.last_seq),
             updated_at = excluded.updated_at`
        );
        for (const [dateKey, maxSeq] of maxByDateKey.entries()) {
          ins.run(dateKey, maxSeq, nowISO);
        }
      },
      postcondition: (db: DatabaseSync) => {
        const tbl = db
          .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='invoice_sequences'")
          .get() as { name?: string } | undefined;
        if (!tbl?.name) {
          throw new Error('Postcondition 012 gagal: tabel invoice_sequences tidak ada.');
        }
      },
    },
  ];
}
