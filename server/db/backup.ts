import fs from 'node:fs';
import path from 'node:path';
import { getDataDir } from './database.ts';
import { getAllOrders, getAllTariffs, getAllTechnicians } from './repository.ts';

const BACKUP_RETENTION_DAYS = 14;

export interface DailyBackupInfo {
  fileName: string;
  dateISO: string;
  sizeBytes: number;
  createdAt: string;
}

function getBackupDir(): string {
  return path.join(getDataDir(), 'backups');
}

function getTodayDateISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildBackupPayload() {
  return {
    app: 'KITA SIAP BANTU Field Service CRM',
    hotline: '0896 4357 3243',
    exportedAt: new Date().toISOString(),
    version: 4,
    orders: getAllOrders({ includeTechTokens: false }),
    tariffs: getAllTariffs(),
    technicians: getAllTechnicians(),
  };
}

export function runDailyBackupIfNeeded(force = false): DailyBackupInfo | null {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const todayISO = getTodayDateISO();
  const fileName = `ksb-auto-backup-${todayISO}.json`;
  const targetPath = path.join(backupDir, fileName);

  if (!force && fs.existsSync(targetPath)) {
    const stat = fs.statSync(targetPath);
    return {
      fileName,
      dateISO: todayISO,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
    };
  }

  const payload = buildBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  fs.writeFileSync(targetPath, json, 'utf8');

  // Prune old backups beyond retention window
  const files = fs
    .readdirSync(backupDir)
    .filter((f) => /^ksb-auto-backup-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse();

  for (const stale of files.slice(BACKUP_RETENTION_DAYS)) {
    try {
      fs.unlinkSync(path.join(backupDir, stale));
    } catch {
      // ignore unlink error
    }
  }

  const stat = fs.statSync(targetPath);
  return {
    fileName,
    dateISO: todayISO,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
}

export function listDailyBackups(): DailyBackupInfo[] {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) return [];

  return fs
    .readdirSync(backupDir)
    .filter((f) => /^ksb-auto-backup-\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()
    .reverse()
    .map((fileName) => {
      const fullPath = path.join(backupDir, fileName);
      const stat = fs.statSync(fullPath);
      const match = fileName.match(/(\d{4}-\d{2}-\d{2})/);
      return {
        fileName,
        dateISO: match ? match[1] : '',
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    });
}

let backupTimer: NodeJS.Timeout | null = null;

export function startDailyBackupScheduler() {
  try {
    runDailyBackupIfNeeded(false);
  } catch (err) {
    console.error('Gagal menjalankan auto-backup awal:', err);
  }

  if (backupTimer) return;
  backupTimer = setInterval(
    () => {
      try {
        runDailyBackupIfNeeded(false);
      } catch (err) {
        console.error('Gagal menjalankan auto-backup berkala:', err);
      }
    },
    6 * 60 * 60 * 1000
  );
  backupTimer.unref?.();
}
