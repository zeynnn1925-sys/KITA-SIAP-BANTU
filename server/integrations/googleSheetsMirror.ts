import crypto from 'node:crypto';
import type { SheetsMirrorStatus } from '../../src/types.ts';
import { sanitizeSpreadsheetCell } from '../../src/utils/format.ts';
import { getDb } from '../db/database.ts';
import { logEvent } from '../security/logger.ts';

const ORDERS_TAB_HEADERS = [
  'ID',
  'Dibuat',
  'Tanggal',
  'Jam',
  'KatID',
  'Kategori',
  'Detail',
  'Harga',
  'Nama',
  'WA',
  'Alamat',
  'Sumber',
  'Kampanye',
  'Petugas',
  'Status',
  'Catatan',
];

const LAST_SUCCESS_KEY = 'sheets_mirror_last_success_at';
const LAST_ERROR_KEY = 'sheets_mirror_last_error';
const MAX_RETRY_ATTEMPTS = 6;

interface ServiceAccountCreds {
  clientEmail: string;
  privateKey: string;
}

interface QueueRow {
  id: number;
  order_id: string | null;
  operation: 'sync_order' | 'delete_order' | 'full_resync';
  attempts: number;
}

let cachedAccessToken: { token: string; expiresAtMs: number } | null = null;
let isWorkerRunning = false;
let workerTimer: NodeJS.Timeout | null = null;

export type SheetsFailureHook = (
  errorMessage: string,
  context: { isFinalFailure: boolean; attempts: number; operationCount: number }
) => void;

let registeredSheetsFailureHook: SheetsFailureHook | null = null;

export function registerSheetsFailureHook(hook: SheetsFailureHook | null): void {
  registeredSheetsFailureHook = hook;
}

function parseServiceAccountCreds(): ServiceAccountCreds | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;

  let jsonStr = raw;
  if (!raw.startsWith('{')) {
    try {
      jsonStr = Buffer.from(raw, 'base64').toString('utf8');
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(jsonStr) as {
      client_email?: string;
      private_key?: string;
    };
    if (!parsed.client_email || !parsed.private_key) return null;
    return {
      clientEmail: parsed.client_email,
      privateKey: parsed.private_key.replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }
}

function getTargetSpreadsheetId(): string {
  return process.env.KSB_SHEETS_SPREADSHEET_ID?.trim() || '';
}

function getTargetTabName(): string {
  return process.env.KSB_SHEETS_TAB_NAME?.trim() || 'Orders';
}

function readAppSetting(key: string): string | null {
  try {
    const db = getDb();
    const row = db
      .prepare('SELECT value FROM app_settings WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row?.value ?? null;
  } catch {
    return null;
  }
}

function writeAppSetting(key: string, value: string) {
  const db = getDb();
  const nowISO = new Date().toISOString();
  db.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, nowISO);
}

function deleteAppSetting(key: string) {
  const db = getDb();
  db.prepare('DELETE FROM app_settings WHERE key = ?').run(key);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getServiceAccountAccessToken(
  creds: ServiceAccountCreds
): Promise<string> {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAtMs - 60_000) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: nowSec,
      exp: nowSec + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(creds.privateKey));
  const assertion = `${signingInput}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(
      tokenJson.error_description ||
        tokenJson.error ||
        `Gagal autentikasi Service Account (${tokenRes.status}).`
    );
  }

  cachedAccessToken = {
    token: tokenJson.access_token,
    expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };
  return cachedAccessToken.token;
}

function formatWaAsPlainText(phone: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return '0' + digits.slice(2);
  if (digits.startsWith('8')) return '0' + digits;
  return digits;
}

function buildOrdersSheetMatrix(): (string | number)[][] {
  const db = getDb();
  const orderRows = db
    .prepare(
      `SELECT
         so.id, so.invoice_number, so.created_at, so.date, so.time,
         so.category_id, so.category_name_snapshot, so.custom_service_name,
         so.spec_label, so.condition_label, so.total_price,
         so.customer_name_snapshot, so.customer_phone_snapshot,
         so.address, so.area, so.lead_source, so.campaign_tag,
         COALESCE(t.name, so.technician_name_snapshot) AS technician_name,
         so.status, so.notes
       FROM service_orders so
       LEFT JOIN technicians t ON t.id = so.technician_id
       WHERE so.is_test = 0
       ORDER BY so.date DESC, so.time DESC, so.created_at DESC`
    )
    .all() as {
    id: string;
    invoice_number: string;
    created_at: string;
    date: string;
    time: string;
    category_id: string;
    category_name_snapshot: string;
    custom_service_name: string | null;
    spec_label: string;
    condition_label: string;
    total_price: number;
    customer_name_snapshot: string;
    customer_phone_snapshot: string;
    address: string;
    area: string;
    lead_source: string;
    campaign_tag: string;
    technician_name: string | null;
    status: string;
    notes: string;
  }[];

  const rows: (string | number)[][] = [ORDERS_TAB_HEADERS];

  for (const ord of orderRows) {
    const categoryName =
      ord.category_id === 'jasa_custom' && ord.custom_service_name
        ? `${ord.custom_service_name} (Custom)`
        : ord.category_name_snapshot;
    const detail = `${ord.spec_label} · ${ord.condition_label}`;

    rows.push([
      sanitizeSpreadsheetCell(ord.invoice_number || ord.id),
      sanitizeSpreadsheetCell(ord.created_at),
      sanitizeSpreadsheetCell(ord.date),
      sanitizeSpreadsheetCell(ord.time || '09:00'),
      sanitizeSpreadsheetCell(ord.category_id),
      sanitizeSpreadsheetCell(categoryName),
      sanitizeSpreadsheetCell(detail),
      typeof ord.total_price === 'number' && Number.isFinite(ord.total_price) ? ord.total_price : 0,
      sanitizeSpreadsheetCell(ord.customer_name_snapshot),
      sanitizeSpreadsheetCell(formatWaAsPlainText(ord.customer_phone_snapshot)),
      sanitizeSpreadsheetCell(
        ord.address ? `${ord.address}${ord.area ? ` (${ord.area})` : ''}` : ord.area || '-'
      ),
      sanitizeSpreadsheetCell(ord.lead_source),
      sanitizeSpreadsheetCell(ord.campaign_tag || ''),
      sanitizeSpreadsheetCell(ord.technician_name || ''),
      sanitizeSpreadsheetCell(ord.status),
      sanitizeSpreadsheetCell(ord.notes || ''),
    ]);
  }

  return rows;
}

async function ensureSheetTabExists(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<void> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Gagal membaca spreadsheet (${metaRes.status}): ${errText.slice(0, 180)}`);
  }
  const metaJson = (await metaRes.json()) as {
    sheets?: { properties?: { title?: string } }[];
  };
  const exists = (metaJson.sheets ?? []).some(
    (s) => s.properties?.title === tabName
  );
  if (exists) return;

  const addRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: tabName } } }],
      }),
    }
  );
  if (!addRes.ok) {
    const errText = await addRes.text();
    throw new Error(`Gagal membuat tab "${tabName}": ${errText.slice(0, 180)}`);
  }
}

export async function mirrorOrdersToGoogleSheets(
  creds: ServiceAccountCreds,
  spreadsheetId: string,
  tabName: string
): Promise<void> {
  const accessToken = await getServiceAccountAccessToken(creds);
  await ensureSheetTabExists(accessToken, spreadsheetId, tabName);

  const safeTab = tabName.replace(/'/g, "''");
  const values = buildOrdersSheetMatrix();

  // Read existing populated row count before writing so we never wipe data if write fails
  let existingRowCount = 0;
  try {
    const colReadRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`'${safeTab}'!A:A`)}?majorDimension=ROWS`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (colReadRes.ok) {
      const colData = (await colReadRes.json()) as { values?: unknown[][] };
      existingRowCount = Array.isArray(colData.values) ? colData.values.length : 0;
    }
  } catch {
    existingRowCount = 0;
  }

  const rangeWrite = `'${safeTab}'!A1`;
  // Write-first: RAW preserves phone numbers (08...), ISO dates, and neutralizes formula evaluation
  const writeRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rangeWrite)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  );

  if (!writeRes.ok) {
    const errText = await writeRes.text();
    throw new Error(`Gagal menulis ke tab "${tabName}": ${errText.slice(0, 180)}`);
  }

  // Only clear trailing obsolete rows AFTER the new matrix is safely committed
  if (existingRowCount > values.length) {
    const trailingRange = `'${safeTab}'!A${values.length + 1}:P${existingRowCount}`;
    const clearTrailingRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(trailingRange)}:clear`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      }
    );
    if (!clearTrailingRes.ok) {
      const errText = await clearTrailingRes.text();
      throw new Error(`Data baru tersimpan, namun gagal membersihkan baris sisa tab "${tabName}": ${errText.slice(0, 180)}`);
    }
  }
}

export function enqueueSheetsSync(
  operation: 'sync_order' | 'delete_order' | 'full_resync',
  orderId: string | null = null,
  payload: Record<string, unknown> = {}
) {
  try {
    const db = getDb();
    const nowISO = new Date().toISOString();
    db.prepare(
      `INSERT INTO sheets_sync_queue (
        order_id, operation, payload_json, status, attempts, next_retry_at, last_error, created_at, updated_at
      ) VALUES (?, ?, ?, 'pending', 0, ?, NULL, ?, ?)`
    ).run(orderId, operation, JSON.stringify(payload), nowISO, nowISO, nowISO);
  } catch (err) {
    logEvent(
      'error',
      'sheets_queue_enqueue_failed',
      { operation, orderId, error: err },
      { channel: 'lifecycle' }
    );
  }
}

export function getSheetsMirrorStatus(): SheetsMirrorStatus {
  const creds = parseServiceAccountCreds();
  const spreadsheetId = getTargetSpreadsheetId();
  const tabName = getTargetTabName();
  const db = getDb();

  const pendingRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM sheets_sync_queue WHERE status IN ('pending', 'processing')`
    )
    .get() as { cnt: number };
  const failedRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM sheets_sync_queue WHERE status = 'failed'`)
    .get() as { cnt: number };

  return {
    configured: Boolean(creds && spreadsheetId),
    spreadsheetId,
    tabName,
    serviceAccountEmail: creds?.clientEmail ?? null,
    pendingCount: pendingRow.cnt,
    failedCount: failedRow.cnt,
    lastSuccessAt: readAppSetting(LAST_SUCCESS_KEY),
    lastError: readAppSetting(LAST_ERROR_KEY),
  };
}

export async function processSheetsQueueTick(
  forceFullResync = false
): Promise<SheetsMirrorStatus> {
  if (isWorkerRunning) {
    return getSheetsMirrorStatus();
  }
  isWorkerRunning = true;

  try {
    const db = getDb();
    const nowISO = new Date().toISOString();

    if (forceFullResync) {
      db.prepare(
        `UPDATE sheets_sync_queue
         SET status = 'synced', updated_at = ?
         WHERE status IN ('pending', 'failed')`
      ).run(nowISO);
      enqueueSheetsSync('full_resync', null, { triggeredAt: nowISO });
    }

    const dueItems = db
      .prepare(
        `SELECT id, order_id, operation, attempts
         FROM sheets_sync_queue
         WHERE status = 'pending' AND next_retry_at <= ?
         ORDER BY id ASC
         LIMIT 50`
      )
      .all(nowISO) as unknown as QueueRow[];

    if (dueItems.length === 0) {
      return getSheetsMirrorStatus();
    }

    const creds = parseServiceAccountCreds();
    const spreadsheetId = getTargetSpreadsheetId();
    const tabName = getTargetTabName();

    if (!creds || !spreadsheetId) {
      const msg =
        'GOOGLE_SERVICE_ACCOUNT_JSON atau KSB_SHEETS_SPREADSHEET_ID belum dikonfigurasi di environment server.';
      writeAppSetting(LAST_ERROR_KEY, msg);
      if (forceFullResync) {
        const nextRetry = new Date(Date.now() + 60_000).toISOString();
        const ids = dueItems.map((d) => d.id);
        for (const row of dueItems) {
          db.prepare(
            `UPDATE sheets_sync_queue
             SET attempts = attempts + 1, next_retry_at = ?, last_error = ?, updated_at = ?
             WHERE id = ?`
          ).run(nextRetry, msg, nowISO, row.id);
        }
        void ids;
      }
      return getSheetsMirrorStatus();
    }

    const ids = dueItems.map((i) => i.id);
    const placeholders = ids.map(() => '?').join(',');
    db.prepare(
      `UPDATE sheets_sync_queue SET status = 'processing', updated_at = ? WHERE id IN (${placeholders})`
    ).run(nowISO, ...ids);

    try {
      await mirrorOrdersToGoogleSheets(creds, spreadsheetId, tabName);
      const doneISO = new Date().toISOString();
      db.prepare(
        `UPDATE sheets_sync_queue SET status = 'synced', last_error = NULL, updated_at = ? WHERE id IN (${placeholders})`
      ).run(doneISO, ...ids);
      writeAppSetting(LAST_SUCCESS_KEY, doneISO);
      deleteAppSetting(LAST_ERROR_KEY);
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Gagal mengirim sinkronisasi ke Google Sheets.';
      const failISO = new Date().toISOString();
      writeAppSetting(LAST_ERROR_KEY, errMsg);

      for (const item of dueItems) {
        const nextAttempts = item.attempts + 1;
        const isFinalFailure = nextAttempts >= MAX_RETRY_ATTEMPTS;
        const backoffSec = Math.min(900, 5 * Math.pow(2, Math.max(0, nextAttempts - 1)));
        const nextRetryAt = new Date(Date.now() + backoffSec * 1000).toISOString();

        db.prepare(
          `UPDATE sheets_sync_queue
           SET status = ?, attempts = ?, next_retry_at = ?, last_error = ?, updated_at = ?
           WHERE id = ?`
        ).run(
          isFinalFailure ? 'failed' : 'pending',
          nextAttempts,
          nextRetryAt,
          errMsg,
          failISO,
          item.id
        );
      }

      if (registeredSheetsFailureHook) {
        const maxAttempted = Math.max(...dueItems.map((i) => i.attempts + 1));
        const anyFinal = dueItems.some((i) => i.attempts + 1 >= MAX_RETRY_ATTEMPTS);
        try {
          registeredSheetsFailureHook(errMsg, {
            isFinalFailure: anyFinal,
            attempts: maxAttempted,
            operationCount: dueItems.length,
          });
        } catch {
          // Sentinel observer must never break queue error handling
        }
      }
    }

    return getSheetsMirrorStatus();
  } finally {
    isWorkerRunning = false;
  }
}

export function retryFailedSheetsQueue(): number {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const res = db
    .prepare(
      `UPDATE sheets_sync_queue
       SET status = 'pending', attempts = 0, next_retry_at = ?, last_error = NULL, updated_at = ?
       WHERE status = 'failed'`
    )
    .run(nowISO, nowISO);
  return Number(res.changes ?? 0);
}

export function startSheetsMirrorWorker() {
  if (workerTimer) return;
  // Recover any stale 'processing' rows after server restart
  try {
    const db = getDb();
    db.prepare(
      `UPDATE sheets_sync_queue SET status = 'pending', updated_at = ? WHERE status = 'processing'`
    ).run(new Date().toISOString());
  } catch {
    // ignore startup recovery error
  }

  workerTimer = setInterval(() => {
    void processSheetsQueueTick(false);
  }, 5000);
  workerTimer.unref?.();
}

export function stopSheetsMirrorWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
