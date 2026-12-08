const JAKARTA_TIMEZONE = 'Asia/Jakarta';

const jakartaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: JAKARTA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getJakartaTodayISO(now = new Date()): string {
  return jakartaDateFormatter.format(now);
}

export function addDaysToDateISO(dateISO: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) {
    throw new Error('Format tanggal harus YYYY-MM-DD.');
  }
  const [y, m, d] = dateISO.split('-').map((v) => Number(v));
  const utcMs = Date.UTC(y, m - 1, d + days);
  const shifted = new Date(utcMs);
  const yy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(shifted.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
