import type {
  AdisAuditReport,
  AdisDataContractField,
  AdisFormulaDefinition,
  AdisValidationCheck,
} from '../../src/types.ts';
import { getDb } from './database.ts';

const DATA_DICTIONARY: AdisDataContractField[] = [
  {
    table: 'service_categories',
    column: 'id',
    type: 'TEXT',
    keyStatus: 'PK',
    sensitivity: 'Public',
    definition: 'Kode unik dinamis kategori jasa KITA SIAP BANTU (cuci_toren, jasa kustom, dll).',
  },
  {
    table: 'service_categories',
    column: 'is_active',
    type: 'INTEGER',
    keyStatus: 'CHECK (0, 1)',
    sensitivity: 'Public',
    definition: 'Status aktif (1) atau arsip (0) agar perubahan katalog jasa tidak merusak FK order lama.',
  },
  {
    table: 'service_categories',
    column: 'repeat_cycle_days',
    type: 'INTEGER',
    keyStatus: 'CHECK (1..3650)',
    sensitivity: 'Internal',
    definition: 'Siklus ideal pengulangan layanan dalam satuan hari untuk mesin prediksi CRM.',
  },
  {
    table: 'tariff_specs',
    column: 'category_id',
    type: 'TEXT',
    keyStatus: 'FK -> service_categories.id',
    sensitivity: 'Public',
    definition: 'Relasi spesifikasi/ukuran layanan ke kategori induk.',
  },
  {
    table: 'technicians',
    column: 'id',
    type: 'TEXT',
    keyStatus: 'PK',
    sensitivity: 'Confidential (PII)',
    definition: 'ID unik mitra/teknisi lapangan beserta daftar keahlian kategori & status aktif.',
  },
  {
    table: 'customers',
    column: 'normalized_phone',
    type: 'TEXT',
    keyStatus: 'UNIQUE',
    sensitivity: 'Confidential (PII)',
    definition: 'Nomor WhatsApp ternormalisasi (format 628...) sebagai kunci pengelompokan riwayat pelanggan.',
  },
  {
    table: 'service_orders',
    column: 'invoice_number',
    type: 'TEXT',
    keyStatus: 'UNIQUE',
    sensitivity: 'Internal',
    definition: 'Nomor invoice unik harian berpola KSB-YYMMDD-XXX.',
  },
  {
    table: 'service_orders',
    column: 'tracking_code',
    type: 'TEXT',
    keyStatus: 'UNIQUE RANDOM',
    sensitivity: 'Public',
    definition: 'Kode lacak acak 8 karakter (TRK-XXXXXXXX) untuk pelacakan status publik bersama 4 digit akhir WA.',
  },
  {
    table: 'service_orders',
    column: 'campaign_tag',
    type: 'TEXT',
    keyStatus: 'INDEXED LEAD',
    sensitivity: 'Internal',
    definition: 'Label UTM/kampanye asal order (TikTok, Instagram, Facebook, Website, WhatsApp bot).',
  },
  {
    table: 'service_orders',
    column: 'idempotency_key',
    type: 'TEXT',
    keyStatus: 'UNIQUE PARTIAL',
    sensitivity: 'Internal',
    definition: 'Kunci idempotensi webhook agar replay request tidak menggandakan order.',
  },
  {
    table: 'service_orders',
    column: 'is_test',
    type: 'INTEGER',
    keyStatus: 'CHECK (0, 1)',
    sensitivity: 'Internal',
    definition: 'Penanda simulasi ORDER UJI (1) agar dikecualikan dari omzet produksi & rekonsiliasi.',
  },
  {
    table: 'service_orders',
    column: 'customer_id',
    type: 'TEXT',
    keyStatus: 'FK -> customers.id',
    sensitivity: 'Confidential (PII)',
    definition: 'Kunci relasional ke tabel pelanggan induk (RESTRICT delete).',
  },
  {
    table: 'service_orders',
    column: 'technician_id',
    type: 'TEXT',
    keyStatus: 'FK -> technicians.id',
    sensitivity: 'Internal',
    definition: 'Penugasan mitra/teknisi lapangan (SET NULL saat mitra dihapus).',
  },
  {
    table: 'service_orders',
    column: 'total_price',
    type: 'INTEGER',
    keyStatus: 'CHECK (>= 0)',
    sensitivity: 'Internal',
    definition: 'Nilai tagihan bersih dalam IDR: MAX(0, base_price + condition_cost - discount).',
  },
  {
    table: 'service_orders',
    column: 'paid_amount',
    type: 'INTEGER',
    keyStatus: 'CHECK (>= 0)',
    sensitivity: 'Internal',
    definition: 'Nominal pembayaran masuk (0 jika Belum Bayar, parsial jika DP, total_price jika Lunas).',
  },
  {
    table: 'service_orders',
    column: 'operational_cost',
    type: 'INTEGER',
    keyStatus: 'CHECK (>= 0)',
    sensitivity: 'Internal',
    definition: 'Biaya modal, bahan habis pakai, atau transportasi operasional per order.',
  },
  {
    table: 'service_orders',
    column: 'technician_fee',
    type: 'INTEGER',
    keyStatus: 'CHECK (>= 0)',
    sensitivity: 'Internal',
    definition: 'Komisi atau upah mitra teknisi lapangan untuk order terkait.',
  },
  {
    table: 'admin_sessions',
    column: 'token_hash',
    type: 'TEXT',
    keyStatus: 'PK (SHA-256)',
    sensitivity: 'Confidential (PII)',
    definition: 'Hash SHA-256 token sesi admin 32-byte acak (cookie HttpOnly) dengan masa berlaku server.',
  },
  {
    table: 'technician_tokens',
    column: 'token_hash',
    type: 'TEXT',
    keyStatus: 'UNIQUE (SHA-256)',
    sensitivity: 'Confidential (PII)',
    definition: 'Hash SHA-256 token akses teknisi 32-byte terikat 1 order (kedaluwarsa 48 jam pasca selesai/batal).',
  },
  {
    table: 'audit_events',
    column: 'id',
    type: 'INTEGER',
    keyStatus: 'PK AUTOINCREMENT',
    sensitivity: 'Internal',
    definition: 'Jejak audit append-only untuk seluruh perubahan order, portal publik, webhook, teknisi & tarif.',
  },
];

const FORMULA_CATALOG: AdisFormulaDefinition[] = [
  {
    id: 'KSB-FIN-01',
    metric: 'Total Tagihan Order (total_price)',
    formula: 'MAX(0, base_price + condition_cost - discount)',
    basis: 'Transactional / IDR bulat',
    unit: 'IDR (Rp)',
  },
  {
    id: 'KSB-FIN-02',
    metric: 'Total Pendapatan Selesai',
    formula: "SUM(total_price) WHERE status = 'Selesai'",
    basis: 'Recognized Completed Service (non-cancelled)',
    unit: 'IDR (Rp)',
  },
  {
    id: 'KSB-FIN-03',
    metric: 'Total Pipeline Aktif',
    formula: "SUM(total_price) WHERE status != 'Dibatalkan'",
    basis: 'Gross Active + Completed Orders',
    unit: 'IDR (Rp)',
  },
  {
    id: 'KSB-FIN-04',
    metric: 'Piutang / Sisa Tagihan (Outstanding)',
    formula: "SUM(MAX(0, total_price - paid_amount)) WHERE status != 'Dibatalkan'",
    basis: 'Receivable Balance Reconciliation',
    unit: 'IDR (Rp)',
  },
  {
    id: 'KSB-FIN-05',
    metric: 'Laba Bersih Order Selesai (Net Profit)',
    formula: "SUM(total_price - operational_cost - technician_fee) WHERE status = 'Selesai'",
    basis: 'Completed Service Gross Margin Minus Field Costs',
    unit: 'IDR (Rp)',
  },
  {
    id: 'KSB-CRM-01',
    metric: 'Jeda Antar Order (+X hari)',
    formula: 'DATEDIFF_DAYS(order[i].date, order[i-1].date) untuk order non-batal',
    basis: 'Kalender UTC Date-to-Date',
    unit: 'Hari',
  },
  {
    id: 'KSB-CRM-02',
    metric: 'Status Jatuh Tempo & Follow-Up',
    formula: 'days_since_last >= repeat_cycle_days => Jatuh Tempo; >= 0.8 * cycle => Perlu Follow-Up',
    basis: 'Siklus Kategori Terakhir',
    unit: 'Status Kategori',
  },
  {
    id: 'KSB-DQ-01',
    metric: 'Tingkat Kelengkapan Data (Completeness)',
    formula: 'valid_required_fields / (orders_count * 5) * 100',
    basis: 'ADIS Formula Library (DQ-01)',
    unit: 'Persen (%)',
  },
];

export function runAdisAudit(): AdisAuditReport {
  const db = getDb();

  const count = (sql: string) =>
    (db.prepare(sql).get() as { cnt: number }).cnt;

  const serviceCategories = count('SELECT COUNT(*) AS cnt FROM service_categories');
  const activeServiceCategories = count(
    'SELECT COUNT(*) AS cnt FROM service_categories WHERE is_active = 1'
  );
  const tariffSpecs = count('SELECT COUNT(*) AS cnt FROM tariff_specs');
  const tariffConditions = count('SELECT COUNT(*) AS cnt FROM tariff_conditions');
  const technicians = count('SELECT COUNT(*) AS cnt FROM technicians');
  const customers = count('SELECT COUNT(*) AS cnt FROM customers');
  const serviceOrders = count('SELECT COUNT(*) AS cnt FROM service_orders WHERE is_test = 0');
  const auditEvents = count('SELECT COUNT(*) AS cnt FROM audit_events');

  const validOrdersCount = count(
    "SELECT COUNT(*) AS cnt FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
  );

  const completedRevenueIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(total_price), 0) AS total FROM service_orders WHERE is_test = 0 AND status = 'Selesai'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const pipelineRevenueIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(total_price), 0) AS total FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const collectedPaidIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(paid_amount), 0) AS total FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const outstandingReceivableIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(MAX(0, total_price - paid_amount)), 0) AS total FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const categoryRevenueSumIdr =
    (
      db
        .prepare(
          `SELECT COALESCE(SUM(cat_sum), 0) AS total FROM (
             SELECT sc.id, COALESCE(SUM(CASE WHEN so.is_test = 0 AND so.status != 'Dibatalkan' THEN so.total_price ELSE 0 END), 0) AS cat_sum
             FROM service_categories sc
             LEFT JOIN service_orders so ON so.category_id = sc.id
             GROUP BY sc.id
           )`
        )
        .get() as { total: number }
    ).total ?? 0;

  const totalOperationalCostIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(operational_cost), 0) AS total FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const totalTechnicianFeeIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(technician_fee), 0) AS total FROM service_orders WHERE is_test = 0 AND status != 'Dibatalkan'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const completedNetProfitIdr =
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(total_price - operational_cost - technician_fee), 0) AS total FROM service_orders WHERE is_test = 0 AND status = 'Selesai'"
        )
        .get() as { total: number }
    ).total ?? 0;

  const arithmeticMismatchCount = count(`
    SELECT COUNT(*) AS cnt
    FROM service_orders
    WHERE is_test = 0
      AND (
        total_price != MAX(0, base_price + condition_cost - discount)
        OR operational_cost < 0
        OR technician_fee < 0
      )
  `);

  const paymentMismatchCount = count(`
    SELECT COUNT(*) AS cnt
    FROM service_orders
    WHERE is_test = 0
      AND (
        (payment_status = 'Lunas' AND paid_amount != total_price)
        OR (payment_status = 'Belum Bayar' AND paid_amount != 0)
        OR (payment_status = 'DP' AND (paid_amount < 0 OR paid_amount > total_price))
      )
  `);

  const orphanCustomerOrders = count(`
    SELECT COUNT(*) AS cnt
    FROM service_orders so
    LEFT JOIN customers c ON c.id = so.customer_id
    WHERE so.is_test = 0 AND c.id IS NULL
  `);

  const orphanCategoryOrders = count(`
    SELECT COUNT(*) AS cnt
    FROM service_orders so
    LEFT JOIN service_categories sc ON sc.id = so.category_id
    WHERE so.is_test = 0 AND sc.id IS NULL
  `);

  const orphanTechnicianOrders = count(`
    SELECT COUNT(*) AS cnt
    FROM service_orders so
    LEFT JOIN technicians t ON t.id = so.technician_id
    WHERE so.is_test = 0 AND so.technician_id IS NOT NULL AND t.id IS NULL
  `);

  const duplicateInvoiceCount = count(`
    SELECT COUNT(*) AS cnt FROM (
      SELECT invoice_number FROM service_orders WHERE is_test = 0 GROUP BY invoice_number HAVING COUNT(*) > 1
    )
  `);

  const duplicatePhoneCount = count(`
    SELECT COUNT(*) AS cnt FROM (
      SELECT normalized_phone FROM customers GROUP BY normalized_phone HAVING COUNT(*) > 1
    )
  `);

  const orderRows = db
    .prepare(
      `SELECT invoice_number, date, customer_name_snapshot, customer_phone_snapshot, category_id
       FROM service_orders
       WHERE is_test = 0`
    )
    .all() as {
    invoice_number: string;
    date: string;
    customer_name_snapshot: string;
    customer_phone_snapshot: string;
    category_id: string;
  }[];

  let totalFields = 0;
  let populatedFields = 0;
  for (const r of orderRows) {
    const vals = [
      r.invoice_number,
      r.date,
      r.customer_name_snapshot,
      r.customer_phone_snapshot,
      r.category_id,
    ];
    totalFields += vals.length;
    for (const v of vals) {
      if (v && String(v).trim() !== '') populatedFields += 1;
    }
  }
  const completenessPct =
    totalFields > 0 ? Math.round((populatedFields / totalFields) * 1000) / 10 : 100;

  const reconciliationDiffIdr = pipelineRevenueIdr - categoryRevenueSumIdr;

  const checks: AdisValidationCheck[] = [
    {
      id: 'GATE-A',
      gate: 'Gate A · Master Data Scope',
      name: 'Kelengkapan Kategori Jasa Aktif & Master Tarif',
      status:
        activeServiceCategories >= 1 && tariffSpecs >= 1
          ? 'PASS'
          : 'FAIL',
      measuredValue: `${activeServiceCategories}/${serviceCategories} aktif · ${tariffSpecs} paket · ${technicians} teknisi`,
      expectedRule: 'Min 1 kategori jasa aktif & min 1 opsi paket',
    },
    {
      id: 'GATE-B',
      gate: 'Gate B · Key Uniqueness',
      name: 'Unik Invoice Number & Normalized Phone',
      status:
        duplicateInvoiceCount === 0 && duplicatePhoneCount === 0 ? 'PASS' : 'FAIL',
      measuredValue: `${duplicateInvoiceCount} duplikat invoice · ${duplicatePhoneCount} duplikat WA`,
      expectedRule: '0 duplikat kunci primer / unik',
    },
    {
      id: 'GATE-C',
      gate: 'Gate C · Referential Integrity',
      name: 'Integritas Foreign Key (Orders -> Customers, Categories & Technicians)',
      status:
        orphanCustomerOrders === 0 &&
        orphanCategoryOrders === 0 &&
        orphanTechnicianOrders === 0
          ? 'PASS'
          : 'FAIL',
      measuredValue: `${orphanCustomerOrders + orphanCategoryOrders + orphanTechnicianOrders} yatim (orphan)`,
      expectedRule: '0 baris orphan pada seluruh relasi FK',
    },
    {
      id: 'GATE-D1',
      gate: 'Gate D · Arithmetic Integrity',
      name: 'Konsistensi Rumus Harga per Order (KSB-FIN-01)',
      status: arithmeticMismatchCount === 0 ? 'PASS' : 'FAIL',
      measuredValue: `${arithmeticMismatchCount} baris selisih`,
      expectedRule: 'total_price == MAX(0, base_price + condition_cost - discount)',
    },
    {
      id: 'GATE-D2',
      gate: 'Gate D · Revenue Reconciliation',
      name: 'Rekonsiliasi Pipeline Order vs Agregasi 13 Kategori',
      status: reconciliationDiffIdr === 0 ? 'PASS' : 'FAIL',
      measuredValue: `Selisih Rp ${reconciliationDiffIdr.toLocaleString('id-ID')}`,
      expectedRule: 'Selisih rekonsiliasi = Rp 0',
    },
    {
      id: 'GATE-D3',
      gate: 'Gate D · Payment Reconciliation',
      name: 'Konsistensi Status Pembayaran vs Nominal Masuk (KSB-FIN-04)',
      status: paymentMismatchCount === 0 ? 'PASS' : 'FAIL',
      measuredValue: `${paymentMismatchCount} inkonsistensi · Kas Masuk Rp ${collectedPaidIdr.toLocaleString('id-ID')}`,
      expectedRule: 'Lunas: paid == total; Belum Bayar: paid == 0; DP: 0 <= paid <= total',
    },
    {
      id: 'GATE-E',
      gate: 'Gate E · Completeness & Audit Trail',
      name: 'Kelengkapan Kolom Wajib & Append-Only Audit Log',
      status: completenessPct === 100 && auditEvents >= 1 ? 'PASS' : 'FAIL',
      measuredValue: `${completenessPct}% lengkap · ${auditEvents} event log`,
      expectedRule: '100% completeness dan minimal 1 audit record aktif',
    },
  ];

  const migrations = (
    db
      .prepare(
        'SELECT version, description, applied_at FROM schema_migrations ORDER BY version ASC'
      )
      .all() as { version: string; description: string; applied_at: string }[]
  ).map((m) => ({
    version: m.version,
    description: m.description,
    appliedAt: m.applied_at,
  }));

  return {
    engine: 'ADIS OLTP SQLite Engine (node:sqlite + WAL)',
    generatedAtUtc: new Date().toISOString(),
    currency: 'IDR (Rupiah Indonesia, pembulatan integer)',
    accountingBasis: 'Operational Transactional Cash & Receivable Basis (Non-Cancelled)',
    tableCounts: {
      serviceCategories,
      tariffSpecs,
      tariffConditions,
      technicians,
      customers,
      serviceOrders,
      auditEvents,
    },
    reconciliation: {
      ordersCount: serviceOrders,
      validOrdersCount,
      completedRevenueIdr,
      pipelineRevenueIdr,
      collectedPaidIdr,
      outstandingReceivableIdr,
      totalOperationalCostIdr,
      totalTechnicianFeeIdr,
      completedNetProfitIdr,
      categoryRevenueSumIdr,
      reconciliationDiffIdr,
      completenessPct,
      duplicateInvoiceCount,
    },
    checks,
    migrations,
    dataDictionary: DATA_DICTIONARY,
    formulas: FORMULA_CATALOG,
  };
}
