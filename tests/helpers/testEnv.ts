import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resetAuthRuntimeCacheForTest } from '../../server/auth.ts';
import { closeDb, getDb, setDbDataDirOverride } from '../../server/db/database.ts';

export interface IsolatedTestEnv {
  tempDir: string;
  cleanup: () => void;
}

const ENV_KEYS_TO_RESTORE = [
  'NODE_ENV',
  'KSB_DATA_DIR',
  'KSB_SESSION_SECRET',
  'KSB_ADMIN_PASSCODE',
  'KSB_ADMIN_BOOTSTRAP_TOKEN',
  'KSB_REQUIRE_BOOTSTRAP_TOKEN',
  'KSB_WEBHOOK_SECRET',
  'KSB_TRUST_PROXY',
  'PUBLIC_BASE_URL',
  'KSB_EMBED_ALLOWED_ORIGINS',
  'KSB_BACKUP_ENCRYPTION_KEY',
] as const;

export function setupIsolatedTestEnv(): IsolatedTestEnv {
  const savedEnv = new Map<string, string | undefined>();
  for (const key of ENV_KEYS_TO_RESTORE) {
    savedEnv.set(key, process.env[key]);
    if (key !== 'NODE_ENV') {
      delete process.env[key];
    }
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksb-p2a-test-'));
  resetAuthRuntimeCacheForTest();
  setDbDataDirOverride(tempDir);
  getDb();

  return {
    tempDir,
    cleanup: () => {
      closeDb();
      setDbDataDirOverride(null);
      resetAuthRuntimeCacheForTest();
      for (const key of ENV_KEYS_TO_RESTORE) {
        const prev = savedEnv.get(key);
        if (prev === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = prev;
        }
      }
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}
