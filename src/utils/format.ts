import type { ServiceOrder, ServiceTariffCategory, Technician } from '../types.ts';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const prefix = safe < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(safe).toLocaleString('id-ID');
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)}rb`;
  }
  return formatRupiah(amount);
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export function formatPhoneDisplay(raw: string): string {
  const norm = normalizePhone(raw);
  if (!norm) return raw;
  // Format as 08xx xxxx xxxx if Indonesian mobile
  const local = norm.startsWith('62') ? '0' + norm.slice(2) : norm;
  if (local.length >= 10) {
    return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
  }
  return local;
}

const jakartaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toLocalDateISO(date: Date = new Date()): string {
  return jakartaDateFormatter.format(date);
}

export function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const utcMs = Date.UTC(y || 1970, (m || 1) - 1, (d || 1) + days);
  const dt = new Date(utcMs);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const [y1, m1, d1] = fromISO.split('-').map(Number);
  const [y2, m2, d2] = toISO.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
}

export function formatDateID(dateISO: string): string {
  if (!dateISO) return '-';
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1] ?? ''} ${y}`;
}

export function generateInvoiceNumber(orders: ServiceOrder[], dateISO: string): string {
  const compact = dateISO.replace(/-/g, '').slice(2); // YYMMDD
  const prefix = `KSB-${compact}-`;
  const existingForDay = orders.filter((o) => o.invoiceNumber.startsWith(prefix));
  let maxSeq = 0;
  for (const ord of existingForDay) {
    const seq = parseInt(ord.invoiceNumber.slice(prefix.length), 10);
    if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function buildWhatsAppFollowUpUrl(params: {
  phone: string;
  customerName: string;
  lastCategoryName: string;
  lastOrderDate: string;
  daysSinceLast: number;
  recommendedNextDate: string;
}): { url: string; message: string } {
  const norm = normalizePhone(params.phone);
  const msg = [
    `Halo Kak ${params.customerName}, salam hangat dari tim KITA SIAP BANTU (0896-4357-3243).`,
    ``,
    `Mengingatkan kembali, layanan *${params.lastCategoryName}* terakhir Kakak pada ${formatDateID(params.lastOrderDate)} sudah berjalan ${params.daysSinceLast} hari yang lalu (jadwal rekomendasi berkala: ${formatDateID(params.recommendedNextDate)}).`,
    ``,
    `Apakah minggu ini ingin kami jadwalkan kunjungan ulang agar tetap bersih & terawat? Balas pesan ini ya Kak untuk cek slot teknisi tersedia.`,
  ].join('\n');

  const url = `https://wa.me/${norm}?text=${encodeURIComponent(msg)}`;
  return { url, message: msg };
}

export function buildWhatsAppInvoiceUrl(order: ServiceOrder): {
  url: string;
  message: string;
} {
  const norm = normalizePhone(order.customerPhone);
  const serviceTitle =
    order.categoryId === 'jasa_custom' && order.customServiceName
      ? `${order.customServiceName} (Custom)`
      : order.categoryName;
  const remaining = Math.max(0, order.totalPrice - order.paidAmount);

  const msg = [
    `*INVOICE KITA SIAP BANTU*`,
    `No. Invoice: ${order.invoiceNumber}`,
    `Tanggal/Jam: ${formatDateID(order.date)} · ${order.time || '-'}`,
    `Pelanggan: ${order.customerName}`,
    `Lokasi: ${order.address || order.area || '-'}`,
    ``,
    `*Rincian Layanan:*`,
    `• Jasa: ${serviceTitle}`,
    `• Spesifikasi: ${order.specLabel}`,
    `• Kondisi: ${order.conditionLabel}`,
    order.technicianName ? `• Teknisi/Mitra: ${order.technicianName}` : null,
    ``,
    `*Rincian Tagihan:*`,
    `• Harga Dasar: ${formatRupiah(order.basePrice)}`,
    order.conditionCost > 0
      ? `• Biaya Kondisi: ${formatRupiah(order.conditionCost)}`
      : null,
    order.discount > 0 ? `• Diskon: -${formatRupiah(order.discount)}` : null,
    `*Total Tagihan: ${formatRupiah(order.totalPrice)}*`,
    `Status Bayar: ${order.paymentStatus} (${order.paymentMethod})`,
    order.paymentStatus !== 'Lunas'
      ? `Sudah Dibayar: ${formatRupiah(order.paidAmount)} | Sisa: ${formatRupiah(remaining)}`
      : null,
    ``,
    `Terima kasih telah mempercayakan layanan kepada KITA SIAP BANTU (0896-4357-3243).`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    url: `https://wa.me/${norm}?text=${encodeURIComponent(msg)}`,
    message: msg,
  };
}

export function normalizeBaseUrl(rawUrl: string | undefined | null): string {
  const clean = String(rawUrl ?? '').trim().replace(/\/+$/, '');
  return clean;
}

export function buildWhatsAppTrackingUrl(
  order: ServiceOrder,
  publicBaseUrl: string
): {
  url: string;
  message: string;
  trackUrl: string;
} {
  const norm = normalizePhone(order.customerPhone);
  const trackingCode = order.trackingCode || order.invoiceNumber;
  const digits = norm.slice(-4) || '****';
  const base = normalizeBaseUrl(publicBaseUrl);
  const trackUrl = base
    ? `${base}/lacak?code=${encodeURIComponent(trackingCode)}`
    : `/lacak?code=${encodeURIComponent(trackingCode)}`;

  const serviceTitle =
    order.categoryId === 'jasa_custom' && order.customServiceName
      ? `${order.customServiceName} (Custom)`
      : order.categoryName;

  const msg = [
    `Halo Kak ${order.customerName}, berikut Kode Lacak pesanan *KITA SIAP BANTU* Anda:`,
    `• Layanan: ${serviceTitle} (${order.specLabel})`,
    `• Jadwal: ${formatDateID(order.date)} pukul ${order.time || '09:00'}`,
    `• *Kode Lacak*: ${trackingCode}`,
    `• Verifikasi 4 Digit Akhir WA: ${digits}`,
    ``,
    `Pantau status pengerjaan, teknisi bertugas, serta foto sebelum & sesudah di:`,
    trackUrl,
    ``,
    `Terima kasih telah menggunakan KITA SIAP BANTU (0896-4357-3243).`,
  ].join('\n');

  return {
    url: `https://wa.me/${norm}?text=${encodeURIComponent(msg)}`,
    message: msg,
    trackUrl,
  };
}

export function buildTechnicianDispatchUrl(params: {
  technicianPhone: string;
  technicianName: string;
  order: ServiceOrder;
  portalUrl?: string;
}): { url: string; message: string } {
  const norm = normalizePhone(params.technicianPhone);
  const serviceTitle =
    params.order.categoryId === 'jasa_custom' && params.order.customServiceName
      ? `${params.order.customServiceName} (Custom)`
      : params.order.categoryName;
  const taskCode = params.order.trackingCode || params.order.invoiceNumber;

  const msg = [
    `Halo ${params.technicianName}, berikut tugas baru *KITA SIAP BANTU*:`,
    `• Kode Tugas: ${taskCode}`,
    `• Jadwal: ${formatDateID(params.order.date)} pukul ${params.order.time || '-'}`,
    `• Pelanggan: ${params.order.customerName} (${formatPhoneDisplay(params.order.customerPhone)})`,
    `• Alamat: ${params.order.address || '-'} (${params.order.area || '-'})`,
    `• Layanan: ${serviceTitle} — ${params.order.specLabel} (${params.order.conditionLabel})`,
    params.order.notes ? `• Catatan: ${params.order.notes}` : null,
    params.portalUrl
      ? `\nLink Portal Tugas & Upload Foto Sebelum/Sesudah:\n${params.portalUrl}`
      : null,
    ``,
    `Mohon konfirmasi jika sudah meluncur ke lokasi & perbarui status di portal tugas ya. Terima kasih.`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    url: `https://wa.me/${norm}?text=${encodeURIComponent(msg)}`,
    message: msg,
  };
}

export interface PublicBookingWhatsAppSummary {
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  address: string;
  area: string;
  date: string;
  time: string;
  leadSource: ServiceOrder['leadSource'];
  categoryName: string;
  customServiceName?: string;
  specLabel: string;
  conditionLabel: string;
  totalPrice: number;
  notes?: string;
}

export function buildPublicBookingWhatsAppUrl(
  order: PublicBookingWhatsAppSummary,
  campaignTag?: string
): { url: string; message: string } {
  const serviceTitle = order.customServiceName
    ? `${order.customServiceName} (Custom)`
    : order.categoryName;

  const msg = [
    `Halo Admin *KITA SIAP BANTU*, saya baru saja mengirim pesanan melalui portal booking online:`,
    `• Kode Lacak: ${order.trackingCode}`,
    `• Nama: ${order.customerName}`,
    `• No. WA: ${formatPhoneDisplay(order.customerPhone)}`,
    `• Layanan: ${serviceTitle}`,
    `• Detail: ${order.specLabel} (${order.conditionLabel})`,
    `• Jadwal Diminta: ${formatDateID(order.date)} pukul ${order.time || '09:00'}`,
    `• Lokasi: ${order.address || '-'} (${order.area || '-'})`,
    `• Estimasi Biaya: ${formatRupiah(order.totalPrice)}`,
    campaignTag ? `• Sumber/Promo: ${order.leadSource} (${campaignTag})` : `• Sumber: ${order.leadSource}`,
    order.notes ? `• Catatan: ${order.notes}` : null,
    ``,
    `Mohon dibantu konfirmasi ketersediaan slot teknisinya ya Admin. Terima kasih!`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    url: `https://wa.me/6289643573243?text=${encodeURIComponent(msg)}`,
    message: msg,
  };
}

export interface ParsedWhatsAppOrder {
  customerName?: string;
  customerPhone?: string;
  address?: string;
  area?: string;
  categoryId?: string;
  date?: string;
  time?: string;
  notes?: string;
  leadSource?: ServiceOrder['leadSource'];
}

export function parseWhatsAppOrderText(
  rawText: string,
  tariffs: ServiceTariffCategory[]
): ParsedWhatsAppOrder {
  const text = rawText.trim();
  if (!text) return {};

  const result: ParsedWhatsAppOrder = {};
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Extract phone number (08..., +628..., 628...)
  const phoneMatch = text.match(/(?:\+?62|0)8[\d\s-]{7,14}/);
  if (phoneMatch) {
    result.customerPhone = phoneMatch[0].replace(/[\s-]/g, '');
  }

  // 2. Extract labeled fields if message uses "Nama: ..." format
  for (const line of lines) {
    const clean = line.replace(/^[-•*]\s*/, '');
    const kv = clean.match(/^([^:]{2,24})\s*:\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1].toLowerCase().trim();
    const val = kv[2].trim();

    if (/^(nama|pelanggan|kak|ibu|bapak|pak|bu|atas nama)/.test(key) && !result.customerName) {
      result.customerName = val;
    } else if (/^(no\.?\s*wa|wa|hp|telepon|telp|phone)/.test(key) && !result.customerPhone) {
      result.customerPhone = val.replace(/[^\d+]/g, '');
    } else if (/^(alamat|lokasi|rumah|jalan|jl)/.test(key) && !result.address) {
      result.address = val;
    } else if (/^(area|kota|wilayah|kecamatan|kelurahan)/.test(key) && !result.area) {
      result.area = val;
    } else if (/^(jam|waktu|pukul)/.test(key) && !result.time) {
      const tm = val.match(/(\d{1,2})[:.](\d{2})/);
      if (tm) {
        result.time = `${tm[1].padStart(2, '0')}:${tm[2]}`;
      }
    } else if (/^(catatan|keluhan|note|notes|keterangan)/.test(key)) {
      result.notes = result.notes ? `${result.notes}; ${val}` : val;
    }
  }

  // Fallback heuristics for free-form chat
  if (!result.customerName) {
    const nameHint = text.match(/(?:saya|nama saya|atas nama|dari)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/);
    if (nameHint) {
      result.customerName = nameHint[1].trim();
    }
  }

  if (!result.address) {
    const addrHint = text.match(/((?:jl\.?|jalan|perum|komplek|apartemen|kost|cluster)\s+[^\n,]{5,70}(?:,\s*[^\n]{2,40})?)/i);
    if (addrHint) {
      result.address = addrHint[1].trim();
    }
  }

  // Extract area hints from common Jabodetabek/urban words
  if (!result.area) {
    const areaHint = text.match(
      /\b(Jakarta\s+(?:Selatan|Barat|Timur|Utara|Pusat)|Jaksel|Jakbar|Jaktim|Jakut|Jakpus|Tangerang\s+Selatan|Tangsel|Tangerang|Bekasi|Depok|Bogor|Bandung|Surabaya|Kemang|Bintaro|BSD|Cibubur|Menteng|Kuningan|Senopati|Tebet|Kelapa\s+Gading|PIK)\b/i
    );
    if (areaHint) {
      const mapAlias: Record<string, string> = {
        jaksel: 'Jakarta Selatan',
        jakbar: 'Jakarta Barat',
        jaktim: 'Jakarta Timur',
        jakut: 'Jakarta Utara',
        jakpus: 'Jakarta Pusat',
        tangsel: 'Tangerang Selatan',
      };
      const rawArea = areaHint[1];
      result.area = mapAlias[rawArea.toLowerCase()] ?? rawArea;
    }
  }

  // Extract time if mentioned inline ("jam 10.30", "pukul 14:00")
  if (!result.time) {
    const timeInline = text.match(/(?:jam|pukul|pkl)\s*(\d{1,2})(?:[:.](\d{2}))?/i);
    if (timeInline) {
      const hh = Math.min(23, Math.max(0, parseInt(timeInline[1], 10)));
      const mm = timeInline[2] ? Math.min(59, parseInt(timeInline[2], 10)) : 0;
      result.time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }

  // Extract relative date hints ("besok", "lusa", "hari ini", YYYY-MM-DD)
  const isoMatch = text.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    result.date = isoMatch[1];
  } else if (/\bbesok\b/i.test(text)) {
    result.date = addDaysISO(toLocalDateISO(), 1);
  } else if (/\blusa\b/i.test(text)) {
    result.date = addDaysISO(toLocalDateISO(), 2);
  } else if (/\bhari\s+ini\b/i.test(text)) {
    result.date = toLocalDateISO();
  }

  // Match service category from Master Jasa keywords
  const lower = text.toLowerCase();
  const activeTariffs = tariffs.filter((t) => t.isActive !== false);
  const keywordMap: { test: RegExp; ids: string[] }[] = [
    { test: /\b(toren|tangki\s*air|kuras\s*toren)\b/, ids: ['cuci_toren'] },
    { test: /\b(bersih|cleaning|kost|apartemen|sapu|pel|deep\s*clean)\b/, ids: ['home_cleaning'] },
    { test: /\b(caregiver|lansia|perawat|jaga\s*orang\s*tua)\b/, ids: ['caregiver'] },
    { test: /\b(fisio|fisioterapi|infus|ganti\s*perban|luka|home\s*care)\b/, ids: ['home_care_fisio'] },
    { test: /\b(pijat|massage|bekam|topung|totok|refleksi|reflexologi)\b/, ids: ['massage_bekam'] },
    { test: /\b(jastip|titip|belikan|beliin|antre)\b/, ids: ['jastip'] },
    { test: /\b(supir|sopir|driver|nyetir)\b/, ids: ['transportasi_supir'] },
    { test: /\b(ojek|antar\s*jemput)\b/, ids: ['ojek_panggilan'] },
    { test: /\b(guide|teman\s*jalan|tour)\b/, ids: ['guide_lokal'] },
    { test: /\b(tukang|bocor|atap|keramik|cat\s*tembok|semen|bangunan)\b/, ids: ['tukang_bangunan'] },
    { test: /\b(listrik|korslet|pompa|keran|pipa|water\s*heater|bracket|teknisi)\b/, ids: ['teknisi_rumahan'] },
    { test: /\b(pindahan|packing|unpacking|kardus|pindah)\b/, ids: ['packing_pindahan'] },
  ];

  for (const entry of keywordMap) {
    if (entry.test.test(lower)) {
      const found = activeTariffs.find((t) => entry.ids.includes(t.id));
      if (found) {
        result.categoryId = found.id;
        break;
      }
    }
  }

  if (!result.categoryId) {
    for (const t of activeTariffs) {
      if (
        lower.includes(t.shortName.toLowerCase()) ||
        lower.includes(t.name.toLowerCase())
      ) {
        result.categoryId = t.id;
        break;
      }
    }
  }

  // Detect lead source mention if chat mentions TikTok / IG / FB / Website
  if (/\btiktok\b|\btt\b/i.test(lower)) result.leadSource = 'TikTok';
  else if (/\binstagram\b|\big\b/i.test(lower)) result.leadSource = 'Instagram';
  else if (/\bfacebook\b|\bfb\b/i.test(lower)) result.leadSource = 'Facebook';
  else if (/\bwebsite\b|\bweb\b/i.test(lower)) result.leadSource = 'Website';
  else if (/\blinktree\b|\breferensi\b/i.test(lower)) result.leadSource = 'Lainnya';
  else result.leadSource = 'WhatsApp';

  if (!result.notes) {
    result.notes = text.length > 260 ? text.slice(0, 257) + '...' : text;
  }

  return result;
}

const FORMULA_LEADING_PATTERN = /^[\t\r\n ]*[=+\-@]/;

export function sanitizeSpreadsheetCell(value: string | number | undefined | null): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const str = String(value ?? '');
  if (!str) return '';
  if (FORMULA_LEADING_PATTERN.test(str) || str.startsWith('\t') || str.startsWith('\r')) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: string | number | undefined | null): string {
  const raw = String(value ?? '');
  const safe =
    FORMULA_LEADING_PATTERN.test(raw) || raw.startsWith('\t') || raw.startsWith('\r')
      ? `'${raw}`
      : raw;
  if (safe.includes('"') || safe.includes(',') || safe.includes('\n') || safe.includes('\r')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportOrdersToCSV(orders: ServiceOrder[], filenamePrefix = 'kita-siap-bantu-orders'): void {
  const headers = [
    'No Invoice',
    'Kode Lacak',
    'Tanggal',
    'Waktu',
    'Nama Pelanggan',
    'No WhatsApp',
    'Area',
    'Alamat Lengkap',
    'Sumber Lead',
    'Campaign / UTM',
    'Kategori Jasa',
    'Layanan Custom',
    'Spesifikasi / Ukuran',
    'Kondisi Awal',
    'Teknisi / Mitra',
    'Harga Dasar (Rp)',
    'Biaya Kondisi (Rp)',
    'Diskon / Penyesuaian (Rp)',
    'Total Harga (Rp)',
    'Biaya Modal / Operasional (Rp)',
    'Komisi / Fee Teknisi (Rp)',
    'Laba Bersih (Rp)',
    'Status Pembayaran',
    'Metode Pembayaran',
    'Nominal Dibayar (Rp)',
    'Status Order',
    'Catatan Lapangan',
  ];

  const rows = orders.map((o) => {
    const opCost = o.operationalCost ?? 0;
    const techFee = o.technicianFee ?? 0;
    const netProfit = o.totalPrice - opCost - techFee;
    return [
      o.invoiceNumber,
      o.trackingCode ?? '',
      o.date,
      o.time,
      o.customerName,
      formatPhoneDisplay(o.customerPhone),
      o.area,
      o.address,
      o.leadSource,
      o.campaignTag ?? '',
      o.categoryName,
      o.customServiceName ?? '',
      o.specLabel,
      o.conditionLabel,
      o.technicianName ?? '',
      o.basePrice,
      o.conditionCost,
      o.discount,
      o.totalPrice,
      opCost,
      techFee,
      netProfit,
      o.paymentStatus,
      o.paymentMethod,
      o.paidAmount,
      o.status,
      o.notes,
    ];
  });

  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM for seamless Excel & Google Sheets compatibility
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${toLocalDateISO()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(
  orders: ServiceOrder[],
  tariffs: ServiceTariffCategory[],
  technicians?: Technician[]
): void {
  const sanitizedOrders = orders.map((order) => {
    const { techPortalToken: _omitted, ...safeOrder } = order;
    return safeOrder;
  });
  const payload = {
    app: 'KITA SIAP BANTU Field Service CRM',
    hotline: '0896 4357 3243',
    exportedAt: new Date().toISOString(),
    version: 4,
    orders: sanitizedOrders,
    tariffs,
    ...(technicians ? { technicians } : {}),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `backup-kita-siap-bantu-${toLocalDateISO()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
