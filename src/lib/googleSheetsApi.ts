import {
  CANONICAL_LEAD_SOURCES,
  CANONICAL_ORDER_STATUSES,
  normalizeLeadSource,
  type CustomerRecord,
  type LeadSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type ServiceCategoryId,
  type ServiceOrder,
  type ServiceTariffCategory,
} from '../types.ts';
import {
  formatPhoneDisplay,
  sanitizeSpreadsheetCell,
  toLocalDateISO,
} from '../utils/format.ts';

interface RawGoogleSheetMeta {
  properties?: {
    sheetId?: number;
    title?: string;
    gridProperties?: {
      rowCount?: number;
      columnCount?: number;
    };
  };
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime: string;
  webViewLink?: string;
}

export interface SpreadsheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SpreadsheetTabMeta[];
}

export class WorkspaceAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function googleFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError(
      'Sesi token Google telah kedaluwarsa. Silakan Sign in with Google kembali.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error?.message || `Google API error (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

export async function listDriveSpreadsheets(
  accessToken: string,
  searchQuery = ''
): Promise<DriveSpreadsheetFile[]> {
  const escaped = searchQuery
    .trim()
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
  const qParts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  if (escaped) {
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });
  const data = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return Array.isArray(data.files) ? data.files : [];
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields:
      'spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title,gridProperties(rowCount,columnCount))',
  });
  const data = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?${params.toString()}`,
    accessToken
  );

  const sheets: SpreadsheetTabMeta[] = Array.isArray(data.sheets)
    ? (data.sheets as RawGoogleSheetMeta[]).map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title ?? 'Untitled',
        rowCount: s.properties?.gridProperties?.rowCount ?? 0,
        columnCount: s.properties?.gridProperties?.columnCount ?? 0,
      }))
    : [];

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Google Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets,
  };
}

function formatA1Range(tabTitle: string, cellRange: string): string {
  const escapedTitle = tabTitle.replace(/'/g, "''");
  return `'${escapedTitle}'!${cellRange}`;
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  tabTitle: string,
  cellRange = 'A1:Z'
): Promise<string[][]> {
  const range = formatA1Range(tabTitle, cellRange);
  const data = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );
  return Array.isArray(data.values) ? data.values : [];
}

export async function createKsbSpreadsheet(
  accessToken: string,
  title: string
): Promise<SpreadsheetMetadata> {
  const body = {
    properties: {
      title: title.trim() || `KITA SIAP BANTU — Operasional & CRM (${toLocalDateISO()})`,
      locale: 'id_ID',
    },
    sheets: [
      { properties: { title: 'Orders' } },
      { properties: { title: 'Pelanggan_CRM' } },
      { properties: { title: 'Master_Tarif' } },
    ],
  };

  const data = await googleFetch(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? title,
    spreadsheetUrl: data.spreadsheetUrl,
    sheets: Array.isArray(data.sheets)
      ? (data.sheets as RawGoogleSheetMeta[]).map((s) => ({
          sheetId: s.properties?.sheetId ?? 0,
          title: s.properties?.title ?? '',
          rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
          columnCount: s.properties?.gridProperties?.columnCount ?? 26,
        }))
      : [],
  };
}

export async function syncKsbDataToSpreadsheet(params: {
  accessToken: string;
  spreadsheetId: string;
  orders: ServiceOrder[];
  customers: CustomerRecord[];
  tariffs: ServiceTariffCategory[];
}): Promise<SpreadsheetMetadata> {
  const { accessToken, spreadsheetId, orders, customers, tariffs } = params;
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheets.map((s) => s.title));

  const requiredTabs = ['Orders', 'Pelanggan_CRM', 'Master_Tarif'];
  const missingTabs = requiredTabs.filter((t) => !existingTitles.has(t));

  if (missingTabs.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      }
    );
  }

  // Prepare Orders sheet values
  const ordersRows: (string | number)[][] = [
    [
      'No Invoice',
      'Tanggal',
      'Waktu',
      'Nama Pelanggan',
      'No WhatsApp',
      'Area',
      'Alamat Lengkap',
      'Sumber Lead',
      'Kategori Jasa',
      'Layanan Custom',
      'Spesifikasi / Ukuran',
      'Kondisi Awal',
      'Teknisi / Mitra',
      'Harga Dasar (Rp)',
      'Biaya Kondisi (Rp)',
      'Diskon / Penyesuaian (Rp)',
      'Total Harga (Rp)',
      'Status Pembayaran',
      'Metode Pembayaran',
      'Nominal Dibayar (Rp)',
      'Status Order',
      'Catatan Lapangan',
    ],
    ...orders.map((o) => [
      o.invoiceNumber,
      o.date,
      o.time,
      o.customerName,
      formatPhoneDisplay(o.customerPhone),
      o.area,
      o.address,
      o.leadSource,
      o.categoryName,
      o.customServiceName ?? '',
      o.specLabel,
      o.conditionLabel,
      o.technicianName ?? '',
      o.basePrice,
      o.conditionCost,
      o.discount,
      o.totalPrice,
      o.paymentStatus,
      o.paymentMethod,
      o.paidAmount,
      o.status,
      o.notes,
    ]),
  ];

  // Prepare Customers CRM sheet values
  const customerRows: (string | number)[][] = [
    [
      'Nama Pelanggan',
      'No WhatsApp',
      'Area Terakhir',
      'Alamat Terakhir',
      'Sumber Lead Pertama',
      'Total Order',
      'Order Selesai',
      'Total Belanja / LTV (Rp)',
      'Layanan Terakhir',
      'Tanggal Terakhir',
      'Jeda Hari Sejak Terakhir',
      'Rata-Rata Jeda (+Hari)',
      'Siklus Ideal (Hari)',
      'Rekomendasi Servis Berikutnya',
      'Status Follow-Up',
    ],
    ...customers.map((c) => [
      c.name,
      formatPhoneDisplay(c.phone),
      c.latestArea,
      c.latestAddress,
      c.firstLeadSource,
      c.totalOrders,
      c.completedOrders,
      c.totalSpend,
      c.lastCategoryName,
      c.lastOrderDate,
      c.daysSinceLastOrder,
      c.averageGapDays ?? '-',
      c.repeatCycleDays,
      c.recommendedNextDate,
      c.followUpStatus,
    ]),
  ];

  // Prepare Master Tarif sheet values
  const tariffRows: (string | number)[][] = [
    [
      'Kode',
      'Kategori Jasa',
      'Siklus Repeat Ideal (Hari)',
      'Jenis Parameter',
      'Label Parameter',
      'Nominal Tarif / Biaya Tambahan (Rp)',
    ],
  ];
  for (const cat of tariffs) {
    for (const s of cat.specs) {
      tariffRows.push([
        cat.code,
        cat.name,
        cat.repeatCycleDays,
        cat.specLabel,
        s.label,
        s.basePrice,
      ]);
    }
    for (const cond of cat.conditions) {
      tariffRows.push([
        cat.code,
        cat.name,
        cat.repeatCycleDays,
        cat.conditionLabel,
        cond.label,
        cond.extraCost,
      ]);
    }
  }

  const sanitizeRows = (rows: (string | number)[][]): (string | number)[][] =>
    rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell)));

  const safeOrdersRows = sanitizeRows(ordersRows);
  const safeCustomerRows = sanitizeRows(customerRows);
  const safeTariffRows = sanitizeRows(tariffRows);

  // Measure existing row counts on existing tabs BEFORE writing so trailing obsolete rows
  // are only cleared AFTER the new data write succeeds (zero data-wipe window on failure).
  const tabRowCounts = new Map<string, number>();
  for (const tab of requiredTabs) {
    if (!existingTitles.has(tab)) continue;
    try {
      const colARows = await readSheetValues(accessToken, spreadsheetId, tab, 'A1:A');
      tabRowCounts.set(tab, colARows.length);
    } catch {
      // Non-fatal: continue with write-first sync
    }
  }

  // Write-first: push sanitized rows as RAW literals so formulas never execute on open
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: formatA1Range('Orders', 'A1'), values: safeOrdersRows },
          { range: formatA1Range('Pelanggan_CRM', 'A1'), values: safeCustomerRows },
          { range: formatA1Range('Master_Tarif', 'A1'), values: safeTariffRows },
        ],
      }),
    }
  );

  // Clear ONLY obsolete trailing rows AFTER the batchUpdate write succeeds
  const trailingRanges: string[] = [];
  const writtenCounts: [string, number][] = [
    ['Orders', safeOrdersRows.length],
    ['Pelanggan_CRM', safeCustomerRows.length],
    ['Master_Tarif', safeTariffRows.length],
  ];
  for (const [tab, writtenCount] of writtenCounts) {
    const prevCount = tabRowCounts.get(tab) ?? 0;
    if (prevCount > writtenCount) {
      trailingRanges.push(
        formatA1Range(tab, `A${writtenCount + 1}:Z${prevCount}`)
      );
    }
  }

  if (trailingRanges.length > 0) {
    await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
      accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ranges: trailingRanges }),
      }
    );
  }

  return getSpreadsheetMetadata(accessToken, spreadsheetId);
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

const VALID_LEAD_SOURCES = new Set<LeadSource>(CANONICAL_LEAD_SOURCES);

const VALID_STATUSES = new Set<OrderStatus>(CANONICAL_ORDER_STATUSES);

function parseRupiahNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const digits = String(raw).replace(/[^\d-]/g, '');
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function parseOrdersFromSheetRows(
  rows: string[][],
  tariffs: ServiceTariffCategory[]
): { validOrders: ServiceOrder[]; skippedCount: number } {
  if (rows.length < 2) {
    return { validOrders: [], skippedCount: 0 };
  }

  const headers = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
  const colIdx = (aliases: string[]) =>
    headers.findIndex((h) => aliases.some((a) => h.includes(a)));

  const idxInv = colIdx(['invoice']);
  const idxDate = colIdx(['tanggal', 'date']);
  const idxTime = colIdx(['waktu', 'jam', 'time']);
  const idxName = colIdx(['nama pelanggan', 'pelanggan', 'name']);
  const idxPhone = colIdx(['whatsapp', 'telepon', 'hp', 'phone']);
  const idxArea = colIdx(['area', 'kota']);
  const idxAddr = colIdx(['alamat', 'address']);
  const idxLead = colIdx(['lead', 'sumber']);
  const idxCat = colIdx(['kategori', 'category']);
  const idxCustom = colIdx(['custom']);
  const idxSpec = colIdx(['spesifikasi', 'ukuran', 'spec']);
  const idxCond = colIdx(['kondisi', 'condition']);
  const idxTech = colIdx(['teknisi', 'mitra', 'technician']);
  const idxBase = colIdx(['harga dasar', 'base']);
  const idxCondCost = colIdx(['biaya kondisi', 'condition cost']);
  const idxDisc = colIdx(['diskon', 'discount']);
  const idxTotal = colIdx(['total']);
  const idxPayStatus = colIdx(['status pembayaran', 'pembayaran']);
  const idxPayMethod = colIdx(['metode pembayaran', 'metode']);
  const idxPaidAmount = colIdx(['nominal dibayar', 'dibayar', 'paid']);
  const idxStatus = colIdx(['status order', 'status']);
  const idxNotes = colIdx(['catatan', 'notes']);

  const validOrders: ServiceOrder[] = [];
  let skippedCount = 0;
  const nowISO = new Date().toISOString();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((c) => !String(c ?? '').trim())) continue;

    const customerName = String(idxName >= 0 ? row[idxName] ?? '' : '').trim();
    const customerPhone = String(idxPhone >= 0 ? row[idxPhone] ?? '' : '').trim();
    if (!customerName || !customerPhone) {
      skippedCount += 1;
      continue;
    }

    const rawDate = String(idxDate >= 0 ? row[idxDate] ?? '' : '').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : toLocalDateISO();
    const time = String(idxTime >= 0 ? row[idxTime] ?? '09:00' : '09:00').trim() || '09:00';

    const rawCat = String(idxCat >= 0 ? row[idxCat] ?? '' : '').trim().toLowerCase();
    const matchedCat =
      tariffs.find(
        (t) =>
          t.name.toLowerCase() === rawCat ||
          t.shortName.toLowerCase() === rawCat ||
          rawCat.includes(t.shortName.toLowerCase()) ||
          t.id === rawCat
      ) ?? tariffs[tariffs.length - 1];

    const specLabel =
      String(idxSpec >= 0 ? row[idxSpec] ?? '' : '').trim() ||
      matchedCat.specs[0].label;
    const matchedSpec =
      matchedCat.specs.find((s) => s.label.toLowerCase() === specLabel.toLowerCase()) ??
      matchedCat.specs[0];

    const condLabel =
      String(idxCond >= 0 ? row[idxCond] ?? '' : '').trim() ||
      matchedCat.conditions[0].label;
    const matchedCond =
      matchedCat.conditions.find(
        (c) => c.label.toLowerCase() === condLabel.toLowerCase()
      ) ?? matchedCat.conditions[0];

    const basePrice =
      idxBase >= 0 && row[idxBase]
        ? parseRupiahNumber(row[idxBase])
        : idxTotal >= 0 && row[idxTotal]
          ? parseRupiahNumber(row[idxTotal])
          : matchedSpec.basePrice;
    const conditionCost =
      idxCondCost >= 0 ? parseRupiahNumber(row[idxCondCost]) : 0;
    const discount = idxDisc >= 0 ? parseRupiahNumber(row[idxDisc]) : 0;
    const totalPrice = Math.max(0, basePrice + conditionCost - discount);

    const rawLead = String(idxLead >= 0 ? row[idxLead] ?? '' : '').trim();
    const leadSource: LeadSource = rawLead
      ? normalizeLeadSource(rawLead, 'Lainnya')
      : 'WhatsApp';

    const rawStatus = String(idxStatus >= 0 ? row[idxStatus] ?? '' : '').trim() as OrderStatus;
    const status: OrderStatus = VALID_STATUSES.has(rawStatus)
      ? rawStatus
      : 'Baru Masuk';

    const invoiceNumber =
      String(idxInv >= 0 ? row[idxInv] ?? '' : '').trim() ||
      `KSB-${date.replace(/-/g, '').slice(2)}-${String(r).padStart(3, '0')}`;

    const categoryId: ServiceCategoryId = matchedCat.id;

    const rawPayStatus = String(
      idxPayStatus >= 0 ? row[idxPayStatus] ?? '' : ''
    ).trim() as PaymentStatus;
    const paymentStatus: PaymentStatus =
      rawPayStatus === 'Lunas' || rawPayStatus === 'DP' || rawPayStatus === 'Belum Bayar'
        ? rawPayStatus
        : status === 'Selesai'
          ? 'Lunas'
          : 'Belum Bayar';

    const rawPayMethod = String(
      idxPayMethod >= 0 ? row[idxPayMethod] ?? '' : ''
    ).trim() as PaymentMethod;
    const paymentMethod: PaymentMethod =
      rawPayMethod === 'QRIS' || rawPayMethod === 'Tunai' || rawPayMethod === 'Transfer Bank'
        ? rawPayMethod
        : 'Transfer Bank';

    const rawPaidAmount =
      idxPaidAmount >= 0 && row[idxPaidAmount]
        ? parseRupiahNumber(row[idxPaidAmount])
        : paymentStatus === 'Lunas'
          ? totalPrice
          : 0;
    const paidAmount =
      paymentStatus === 'Lunas'
        ? totalPrice
        : paymentStatus === 'Belum Bayar'
          ? 0
          : Math.min(totalPrice, rawPaidAmount);

    const techName =
      idxTech >= 0 ? String(row[idxTech] ?? '').trim() || null : null;

    validOrders.push({
      id: `ord-gs-${Date.now()}-${r}`,
      invoiceNumber,
      date,
      time,
      customerName,
      customerPhone,
      address: String(idxAddr >= 0 ? row[idxAddr] ?? '' : '').trim(),
      area: String(idxArea >= 0 ? row[idxArea] ?? '' : '').trim(),
      leadSource,
      status,
      categoryId,
      categoryName: matchedCat.name,
      specId: matchedSpec.id,
      specLabel,
      conditionId: matchedCond.id,
      conditionLabel: condLabel,
      customServiceName:
        categoryId === 'jasa_custom'
          ? String(idxCustom >= 0 ? row[idxCustom] ?? '' : '').trim() || rawCat || 'Custom'
          : undefined,
      technicianId: null,
      technicianName: techName,
      basePrice,
      conditionCost,
      discount,
      totalPrice,
      operationalCost: 0,
      technicianFee: 0,
      paymentStatus,
      paymentMethod,
      paidAmount,
      notes: String(idxNotes >= 0 ? row[idxNotes] ?? '' : '').trim(),
      createdAt: nowISO,
      updatedAt: nowISO,
    });
  }

  return { validOrders, skippedCount };
}
