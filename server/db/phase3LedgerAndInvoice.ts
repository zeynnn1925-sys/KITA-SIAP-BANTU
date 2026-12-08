import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { PaymentMethod, PaymentStatus } from '../../src/types.ts';
import { HttpError } from '../security/logger.ts';

export type LedgerTransactionType =
  | 'PAYMENT'
  | 'DOWN_PAYMENT'
  | 'ADDITIONAL_PAYMENT'
  | 'REFUND'
  | 'REVERSAL'
  | 'ADJUSTMENT_PLUS'
  | 'ADJUSTMENT_MINUS';

const INFLOW_TYPES = new Set<LedgerTransactionType>([
  'PAYMENT',
  'DOWN_PAYMENT',
  'ADDITIONAL_PAYMENT',
  'ADJUSTMENT_PLUS',
]);

export const VALID_LEDGER_TYPES = new Set<LedgerTransactionType>([
  'PAYMENT',
  'DOWN_PAYMENT',
  'ADDITIONAL_PAYMENT',
  'REFUND',
  'REVERSAL',
  'ADJUSTMENT_PLUS',
  'ADJUSTMENT_MINUS',
]);

export interface RecordLedgerInput {
  orderId: string;
  transactionType: LedgerTransactionType;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  referenceTransactionId?: string | null;
  createdBy: string;
  idempotencyKey?: string | null;
  metadata?: Record<string, unknown>;
}

export interface LedgerTransactionRecord {
  id: string;
  orderId: string;
  transactionReference: string;
  transactionType: LedgerTransactionType;
  amount: number;
  paymentMethod: PaymentMethod;
  resultingPaymentStatus: PaymentStatus;
  referenceTransactionId: string | null;
  notes: string;
  createdAt: string;
  createdBy: string;
  idempotencyKey: string | null;
}

export interface LedgerBalanceSummary {
  orderId: string;
  totalPrice: number;
  grossPaidInflow: number;
  totalRefundedOrReversed: number;
  netPaid: number;
  outstandingReceivable: number;
  computedPaymentStatus: PaymentStatus;
  storedPaidAmount: number;
  storedPaymentStatus: PaymentStatus;
  reconciled: boolean;
}

export function hasTable(db: DatabaseSync, tableName: string): boolean {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
    .get(tableName) as { name?: string } | undefined;
  return Boolean(row?.name);
}

export function allocateNextInvoiceSequenceTx(
  db: DatabaseSync,
  dateISO: string,
  format: 'KSB-YYMMDD-XXX' | 'KSB-YYYYMMDD-XXXX' = 'KSB-YYMMDD-XXX'
): { invoiceNumber: string; dateKey: string; seq: number } {
  const fullDigits = dateISO.replace(/-/g, '');
  const dateKey = fullDigits.slice(2);
  if (!/^\d{6}$/.test(dateKey) || !/^\d{8}$/.test(fullDigits)) {
    throw new HttpError(400, `Format tanggal invoice tidak valid: "${dateISO}".`);
  }
  const nowISO = new Date().toISOString();
  const row = db
    .prepare(
      `INSERT INTO invoice_sequences (date_key, last_seq, updated_at)
       VALUES (?, 1, ?)
       ON CONFLICT(date_key) DO UPDATE SET
         last_seq = invoice_sequences.last_seq + 1,
         updated_at = excluded.updated_at
       RETURNING last_seq`
    )
    .get(dateKey, nowISO) as { last_seq: number };

  const seq = Number(row.last_seq);
  const invoiceNumber =
    format === 'KSB-YYYYMMDD-XXXX'
      ? `KSB-${fullDigits}-${String(seq).padStart(4, '0')}`
      : `KSB-${dateKey}-${String(seq).padStart(3, '0')}`;
  return {
    dateKey,
    seq,
    invoiceNumber,
  };
}

export function listLedgerTransactionsForOrder(
  db: DatabaseSync,
  orderId: string
): LedgerTransactionRecord[] {
  if (!hasTable(db, 'payment_ledger')) {
    return [];
  }
  const rows = db
    .prepare(
      `SELECT id, order_id, transaction_reference, transaction_type, amount,
              payment_method, resulting_payment_status, reference_transaction_id,
              notes, created_at, created_by, idempotency_key
       FROM payment_ledger
       WHERE order_id = ?
       ORDER BY created_at ASC, rowid ASC`
    )
    .all(orderId) as {
    id: string;
    order_id: string;
    transaction_reference: string;
    transaction_type: LedgerTransactionType;
    amount: number;
    payment_method: PaymentMethod;
    resulting_payment_status: PaymentStatus;
    reference_transaction_id: string | null;
    notes: string;
    created_at: string;
    created_by: string;
    idempotency_key: string | null;
  }[];

  return rows.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    transactionReference: r.transaction_reference,
    transactionType: r.transaction_type,
    amount: Number(r.amount) || 0,
    paymentMethod: r.payment_method,
    resultingPaymentStatus: r.resulting_payment_status,
    referenceTransactionId: r.reference_transaction_id,
    notes: r.notes,
    createdAt: r.created_at,
    createdBy: r.created_by,
    idempotencyKey: r.idempotency_key,
  }));
}

export function getLedgerNetForOrder(
  db: DatabaseSync,
  orderId: string
): LedgerBalanceSummary {
  const orderRow = db
    .prepare(
      `SELECT id, total_price, paid_amount, payment_status
       FROM service_orders
       WHERE id = ?`
    )
    .get(orderId) as
    | {
        id: string;
        total_price: number;
        paid_amount: number;
        payment_status: PaymentStatus;
      }
    | undefined;

  if (!orderRow) {
    throw new HttpError(404, `Order "${orderId}" tidak ditemukan.`);
  }

  if (!hasTable(db, 'payment_ledger')) {
    return {
      orderId: orderRow.id,
      totalPrice: orderRow.total_price,
      grossPaidInflow: orderRow.paid_amount,
      totalRefundedOrReversed: 0,
      netPaid: orderRow.paid_amount,
      outstandingReceivable: Math.max(0, orderRow.total_price - orderRow.paid_amount),
      computedPaymentStatus: orderRow.payment_status,
      storedPaidAmount: orderRow.paid_amount,
      storedPaymentStatus: orderRow.payment_status,
      reconciled: true,
    };
  }

  const agg = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE
           WHEN transaction_type IN ('PAYMENT','DOWN_PAYMENT','ADDITIONAL_PAYMENT','ADJUSTMENT_PLUS')
           THEN amount ELSE 0 END), 0) AS inflow,
         COALESCE(SUM(CASE
           WHEN transaction_type IN ('REFUND','REVERSAL','ADJUSTMENT_MINUS')
           THEN amount ELSE 0 END), 0) AS outflow
       FROM payment_ledger
       WHERE order_id = ?`
    )
    .get(orderId) as { inflow: number; outflow: number };

  const grossPaidInflow = Number(agg.inflow) || 0;
  const totalRefundedOrReversed = Number(agg.outflow) || 0;
  const netPaid = grossPaidInflow - totalRefundedOrReversed;
  const computedPaymentStatus: PaymentStatus =
    netPaid <= 0
      ? 'Belum Bayar'
      : netPaid >= orderRow.total_price
        ? 'Lunas'
        : 'DP';

  return {
    orderId: orderRow.id,
    totalPrice: orderRow.total_price,
    grossPaidInflow,
    totalRefundedOrReversed,
    netPaid,
    outstandingReceivable: Math.max(0, orderRow.total_price - netPaid),
    computedPaymentStatus,
    storedPaidAmount: orderRow.paid_amount,
    storedPaymentStatus: orderRow.payment_status,
    reconciled:
      orderRow.paid_amount === netPaid &&
      orderRow.payment_status === computedPaymentStatus,
  };
}

/**
 * Executes a single append-only payment_ledger mutation inside an ALREADY-OPEN
 * `BEGIN IMMEDIATE` SQLite transaction. Callers are responsible for COMMIT/ROLLBACK.
 */
export function executeLedgerMutationInOpenTx(
  db: DatabaseSync,
  input: RecordLedgerInput
): {
  transaction: LedgerTransactionRecord;
  duplicate: boolean;
  summary: LedgerBalanceSummary;
} {
  if (!hasTable(db, 'payment_ledger')) {
    throw new HttpError(
      409,
      'Tabel payment_ledger belum tersedia pada skema database ini. Jalankan migrasi Phase 4 terlebih dahulu.'
    );
  }
  if (!VALID_LEDGER_TYPES.has(input.transactionType)) {
    throw new HttpError(400, `Tipe transaksi ledger tidak valid: ${String(input.transactionType)}.`);
  }

  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'Nominal transaksi ledger harus bilangan bulat positif (> 0).');
  }

  const notes = String(input.notes ?? '').trim();
  if (
    (input.transactionType === 'REFUND' ||
      input.transactionType === 'REVERSAL' ||
      input.transactionType === 'ADJUSTMENT_PLUS' ||
      input.transactionType === 'ADJUSTMENT_MINUS') &&
    notes.length < 3
  ) {
    throw new HttpError(
      400,
      `Transaksi bertipe ${input.transactionType} wajib menyertakan catatan alasan (minimal 3 karakter).`
    );
  }

  const idempotencyKey = input.idempotencyKey?.trim() || null;

  const order = db
    .prepare(
      `SELECT id, invoice_number, status, total_price, paid_amount, payment_status
       FROM service_orders WHERE id = ?`
    )
    .get(input.orderId) as
    | {
        id: string;
        invoice_number: string;
        status: string;
        total_price: number;
        paid_amount: number;
        payment_status: PaymentStatus;
      }
    | undefined;

  if (!order) {
    throw new HttpError(404, 'Order untuk transaksi pembayaran tidak ditemukan.');
  }

  if (idempotencyKey) {
    const existing = db
      .prepare(
        `SELECT id, order_id, transaction_reference, transaction_type, amount,
                payment_method, resulting_payment_status, reference_transaction_id,
                notes, created_at, created_by, idempotency_key
         FROM payment_ledger
         WHERE order_id = ? AND idempotency_key = ?`
      )
      .get(input.orderId, idempotencyKey) as
      | {
          id: string;
          order_id: string;
          transaction_reference: string;
          transaction_type: LedgerTransactionType;
          amount: number;
          payment_method: PaymentMethod;
          resulting_payment_status: PaymentStatus;
          reference_transaction_id: string | null;
          notes: string;
          created_at: string;
          created_by: string;
          idempotency_key: string | null;
        }
      | undefined;

    if (existing) {
      if (
        existing.transaction_type !== input.transactionType ||
        existing.amount !== amount ||
        existing.payment_method !== input.paymentMethod
      ) {
        throw new HttpError(
          409,
          'Konflik idempotency_key pada payment_ledger: detail transaksi berbeda.'
        );
      }
      return {
        duplicate: true,
        transaction: {
          id: existing.id,
          orderId: existing.order_id,
          transactionReference: existing.transaction_reference,
          transactionType: existing.transaction_type,
          amount: existing.amount,
          paymentMethod: existing.payment_method,
          resultingPaymentStatus: existing.resulting_payment_status,
          referenceTransactionId: existing.reference_transaction_id,
          notes: existing.notes,
          createdAt: existing.created_at,
          createdBy: existing.created_by,
          idempotencyKey: existing.idempotency_key,
        },
        summary: getLedgerNetForOrder(db, input.orderId),
      };
    }
  }

  if (order.status === 'Dibatalkan') {
    throw new HttpError(
      409,
      'Order berstatus Dibatalkan tidak boleh menerima mutasi ledger baru.'
    );
  }

  const isInflow = INFLOW_TYPES.has(input.transactionType);

  if (
    input.transactionType === 'REFUND' ||
    input.transactionType === 'REVERSAL'
  ) {
    if (!input.referenceTransactionId) {
      throw new HttpError(
        400,
        `${input.transactionType} wajib mencantumkan referenceTransactionId dari pembayaran sebelumnya.`
      );
    }
    const refTx = db
      .prepare(
        `SELECT id, order_id, transaction_type, amount
         FROM payment_ledger WHERE id = ?`
      )
      .get(input.referenceTransactionId) as
      | {
          id: string;
          order_id: string;
          transaction_type: LedgerTransactionType;
          amount: number;
        }
      | undefined;

    if (!refTx || refTx.order_id !== input.orderId) {
      throw new HttpError(400, 'Transaksi referensi untuk refund/reversal tidak valid pada order ini.');
    }
    if (!INFLOW_TYPES.has(refTx.transaction_type)) {
      throw new HttpError(400, 'Refund/reversal hanya boleh merujuk ke transaksi pembayaran masuk.');
    }
    const alreadyReversed = (
      db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) AS total
           FROM payment_ledger
           WHERE reference_transaction_id = ? AND transaction_type IN ('REFUND', 'REVERSAL')`
        )
        .get(refTx.id) as { total: number }
    ).total;

    if (alreadyReversed + amount > refTx.amount) {
      throw new HttpError(
        409,
        `Akumulasi refund/reversal (Rp ${alreadyReversed + amount}) melebihi nominal transaksi referensi (Rp ${refTx.amount}).`
      );
    }
  }

  const beforeSummary = getLedgerNetForOrder(db, input.orderId);
  const nextNetPaid = isInflow
    ? beforeSummary.netPaid + amount
    : beforeSummary.netPaid - amount;

  if (nextNetPaid < 0) {
    throw new HttpError(
      409,
      `Saldo pembayaran bersih tidak boleh negatif (saldo saat ini Rp ${beforeSummary.netPaid}).`
    );
  }
  if (nextNetPaid > order.total_price) {
    throw new HttpError(
      409,
      `Total pembayaran bersih (Rp ${nextNetPaid}) melebihi total tagihan order (Rp ${order.total_price}).`
    );
  }

  const resultingStatus: PaymentStatus =
    nextNetPaid === 0
      ? 'Belum Bayar'
      : nextNetPaid === order.total_price
        ? 'Lunas'
        : 'DP';

  const txId = `pay-${crypto.randomUUID()}`;
  const nowISO = new Date().toISOString();
  const txRef = `TRX-${nowISO.slice(2, 10).replace(/-/g, '')}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  db.prepare(
    `INSERT INTO payment_ledger (
      id, order_id, transaction_reference, transaction_type, amount,
      payment_method, resulting_payment_status, reference_transaction_id,
      notes, created_at, created_by, idempotency_key, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    txId,
    input.orderId,
    txRef,
    input.transactionType,
    amount,
    input.paymentMethod,
    resultingStatus,
    input.referenceTransactionId ?? null,
    notes,
    nowISO,
    input.createdBy,
    idempotencyKey,
    JSON.stringify(input.metadata ?? {})
  );

  db.prepare(
    `UPDATE service_orders
     SET paid_amount = ?, payment_status = ?, payment_method = ?, updated_at = ?
     WHERE id = ?`
  ).run(nextNetPaid, resultingStatus, input.paymentMethod, nowISO, input.orderId);

  db.prepare(
    `INSERT INTO audit_events (event_at, entity_type, entity_id, action, actor, summary, payload_json)
     VALUES (?, 'order', ?, 'LEDGER_PAYMENT_TX', ?, ?, ?)`
  ).run(
    nowISO,
    input.orderId,
    input.createdBy,
    `[${txRef}] ${input.transactionType} Rp ${amount.toLocaleString('id-ID')} (${order.invoice_number}) -> ${resultingStatus}.`,
    JSON.stringify({
      transactionId: txId,
      transactionReference: txRef,
      transactionType: input.transactionType,
      amount,
      netPaid: nextNetPaid,
      resultingStatus,
    })
  );

  return {
    duplicate: false,
    transaction: {
      id: txId,
      orderId: input.orderId,
      transactionReference: txRef,
      transactionType: input.transactionType,
      amount,
      paymentMethod: input.paymentMethod,
      resultingPaymentStatus: resultingStatus,
      referenceTransactionId: input.referenceTransactionId ?? null,
      notes,
      createdAt: nowISO,
      createdBy: input.createdBy,
      idempotencyKey,
    },
    summary: getLedgerNetForOrder(db, input.orderId),
  };
}

export function syncOrderLedgerDeltaInOpenTx(
  db: DatabaseSync,
  params: {
    orderId: string;
    targetPaidAmount: number;
    paymentMethod: PaymentMethod;
    actor: string;
    reason?: string;
    metadata?: Record<string, unknown>;
  }
): LedgerTransactionRecord | null {
  if (!hasTable(db, 'payment_ledger')) {
    return null;
  }
  const summary = getLedgerNetForOrder(db, params.orderId);
  const delta = params.targetPaidAmount - summary.netPaid;
  if (delta < 0) {
    throw new HttpError(
      409,
      'Pengurangan saldo pembayaran (refund/reversal/koreksi minus) wajib dicatat melalui endpoint ledger eksplisit (/api/admin/orders/:id/ledger) dengan alasan yang jelas.'
    );
  }
  if (delta === 0) {
    return null;
  }
  const txType: LedgerTransactionType =
    summary.netPaid > 0
      ? 'ADDITIONAL_PAYMENT'
      : params.targetPaidAmount >= summary.totalPrice
        ? 'PAYMENT'
        : 'DOWN_PAYMENT';

  const result = executeLedgerMutationInOpenTx(db, {
    orderId: params.orderId,
    transactionType: txType,
    amount: delta,
    paymentMethod: params.paymentMethod,
    notes: params.reason ?? 'Pembayaran order tercatat dari operasional admin.',
    createdBy: params.actor,
    metadata: params.metadata,
  });
  return result.transaction;
}

export function recordLedgerTransactionTx(
  db: DatabaseSync,
  input: RecordLedgerInput
): {
  transaction: LedgerTransactionRecord;
  duplicate: boolean;
  summary: LedgerBalanceSummary;
} {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = executeLedgerMutationInOpenTx(db, input);
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function cleanupSyncedSheetsQueueTx(
  db: DatabaseSync,
  olderThanDays = 30
): number {
  const cutoff = new Date(
    Date.now() - Math.max(1, olderThanDays) * 24 * 60 * 60 * 1000
  ).toISOString();
  const res = db
    .prepare(
      `DELETE FROM sheets_sync_queue
       WHERE status = 'synced' AND updated_at < ?`
    )
    .run(cutoff);
  return Number(res.changes ?? 0);
}

export interface Phase3ReconciliationReport {
  customersCount: number;
  ordersCount: number;
  invoicesCount: number;
  ledgerTransactionsCount: number;
  auditEventsCount: number;
  totalOrderValueIdr: number;
  grossPaidInflowIdr: number;
  totalRefundsIdr: number;
  netCollectedIdr: number;
  totalReceivableIdr: number;
  orphanOrderCustomers: number;
  orphanLedgerOrders: number;
  orderLedgerMismatches: number;
  duplicateInvoices: number;
  ok: boolean;
}

export function runPhase3Reconciliation(
  db: DatabaseSync
): Phase3ReconciliationReport {
  const count = (sql: string) =>
    Number((db.prepare(sql).get() as { cnt: number }).cnt);

  const customersCount = count('SELECT COUNT(*) AS cnt FROM customers');
  const ordersCount = count(
    'SELECT COUNT(*) AS cnt FROM service_orders WHERE is_test = 0'
  );
  const invoicesCount = count(
    'SELECT COUNT(DISTINCT invoice_number) AS cnt FROM service_orders WHERE is_test = 0'
  );
  const ledgerTransactionsCount = count(
    `SELECT COUNT(*) AS cnt FROM payment_ledger pl
     JOIN service_orders so ON so.id = pl.order_id
     WHERE so.is_test = 0`
  );
  const auditEventsCount = count('SELECT COUNT(*) AS cnt FROM audit_events');

  const totalOrderValueIdr = count(
    "SELECT COALESCE(SUM(total_price), 0) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
  );
  const grossPaidInflowIdr = count(
    `SELECT COALESCE(SUM(pl.amount), 0) AS cnt
     FROM payment_ledger pl
     JOIN service_orders so ON so.id = pl.order_id
     WHERE so.is_test = 0
       AND pl.transaction_type IN ('PAYMENT','DOWN_PAYMENT','ADDITIONAL_PAYMENT','ADJUSTMENT_PLUS')`
  );
  const totalRefundsIdr = count(
    `SELECT COALESCE(SUM(pl.amount), 0) AS cnt
     FROM payment_ledger pl
     JOIN service_orders so ON so.id = pl.order_id
     WHERE so.is_test = 0 AND pl.transaction_type IN ('REFUND', 'REVERSAL', 'ADJUSTMENT_MINUS')`
  );
  const netCollectedIdr = grossPaidInflowIdr - totalRefundsIdr;
  const totalReceivableIdr = count(
    "SELECT COALESCE(SUM(MAX(0, total_price - paid_amount)), 0) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
  );

  const orphanOrderCustomers = count(
    `SELECT COUNT(*) AS cnt FROM service_orders so
     LEFT JOIN customers c ON c.id = so.customer_id
     WHERE c.id IS NULL`
  );
  const orphanLedgerOrders = count(
    `SELECT COUNT(*) AS cnt FROM payment_ledger pl
     LEFT JOIN service_orders so ON so.id = pl.order_id
     WHERE so.id IS NULL`
  );
  const orderLedgerMismatches = count(
    `SELECT COUNT(*) AS cnt FROM service_orders so
     LEFT JOIN (
       SELECT order_id,
         COALESCE(SUM(CASE
           WHEN transaction_type IN ('PAYMENT','DOWN_PAYMENT','ADDITIONAL_PAYMENT','ADJUSTMENT_PLUS')
           THEN amount ELSE -amount END), 0) AS net_paid
       FROM payment_ledger
       GROUP BY order_id
     ) pl ON pl.order_id = so.id
     WHERE so.is_test = 0 AND so.paid_amount != COALESCE(pl.net_paid, 0)`
  );
  const duplicateInvoices = count(
    `SELECT COUNT(*) AS cnt FROM (
       SELECT invoice_number FROM service_orders WHERE is_test = 0 GROUP BY invoice_number HAVING COUNT(*) > 1
     )`
  );

  const ok =
    ordersCount === invoicesCount &&
    orphanOrderCustomers === 0 &&
    orphanLedgerOrders === 0 &&
    orderLedgerMismatches === 0 &&
    duplicateInvoices === 0;

  return {
    customersCount,
    ordersCount,
    invoicesCount,
    ledgerTransactionsCount,
    auditEventsCount,
    totalOrderValueIdr,
    grossPaidInflowIdr,
    totalRefundsIdr,
    netCollectedIdr,
    totalReceivableIdr,
    orphanOrderCustomers,
    orphanLedgerOrders,
    orderLedgerMismatches,
    duplicateInvoices,
    ok,
  };
}
