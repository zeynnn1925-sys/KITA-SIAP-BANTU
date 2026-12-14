const SENSITIVE_KEY_PATTERN =
  /(?:backup_?codes?|recovery_?codes?|totp(?:_?(?:code|secret|uri))?|otpauth|(?<![a-z])otp(?:_?(?:code|secret))?|passcode|password|passwd|pwd|token|secret|authorization|proxy-?authorization|cookie|set-?cookie|ksb_admin_session|ksb_ba\.|private_?key(?:_?id)?|service_?account|credential|credentials|api_?key|access_?key|client_?secret|access_?token|refresh_?token|id_?token|session_?token|database_?url|connection_?string|bot_?token|webhook_?url|relay_?url|encryption_?keys?|x-ksb-bootstrap-token|x-ksb-webhook-secret|x-tech-token)/i;

const EXPLICIT_SENSITIVE_ENV_KEYS = [
  'KSB_SESSION_SECRET',
  'KSB_ADMIN_PASSCODE',
  'KSB_ADMIN_BOOTSTRAP_TOKEN',
  'KSB_BACKUP_ENCRYPTION_KEY',
  'KSB_BACKUP_ENCRYPTION_KEYS',
  'KSB_WEBHOOK_SECRET',
  'GEMINI_API_KEY',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_SECRETS',
  'GOOGLE_SERVICE_ACCOUNT_JSON',
  'KSB_GCS_CREDENTIALS_JSON',
  'DATABASE_URL',
  'KSB_SENTINEL_TELEGRAM_BOT_TOKEN',
  'KSB_SENTINEL_WEBHOOK_URL',
  'KSB_SENTINEL_EMAIL_RELAY_URL',
  'GOOGLE_CLIENT_SECRET',
  'OAUTH_CLIENT_SECRET',
] as const;

const DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX =
  /(?:_SECRET|_SECRETS|_TOKEN|_PASSWORD|_PASSCODE|_PRIVATE_KEY|_SIGNING_KEY|_ACCESS_KEY|_API_KEY|_ENCRYPTION_KEYS?|_CREDENTIALS_JSON|_BOT_TOKEN|_WEBHOOK_URL|_RELAY_URL|_DATABASE_URL|_CONNECTION_STRING|_DSN)$/i;

export interface SecretPatternRule {
  name: string;
  regex: RegExp;
  replacement: string;
}

export const SECRET_VALUE_PATTERNS: readonly SecretPatternRule[] = [
  {
    name: 'google_api_key',
    regex: /\bAIza[0-9A-Za-z_-]{20,}\b/g,
    replacement: '[REDACTED_GOOGLE_KEY]',
  },
  {
    name: 'google_oauth_token',
    regex: /\b(?:ya29\.[0-9A-Za-z._-]{16,}|1\/\/[0-9A-Za-z._-]{16,})\b/g,
    replacement: '[REDACTED_OAUTH_TOKEN]',
  },
  {
    name: 'openai_or_stripe_key',
    regex: /\b(?:sk|pk|rk)[-_](?:live|test|proj|ant)[_-]?[0-9A-Za-z_-]{12,}\b/g,
    replacement: '[REDACTED_SECRET_KEY]',
  },
  {
    name: 'github_token',
    regex: /\b(?:ghp|gho|ghu|ghs|github_pat)_[0-9A-Za-z_]{16,}\b/g,
    replacement: '[REDACTED_GH_TOKEN]',
  },
  {
    name: 'otpauth_uri',
    regex: /\botpauth:\/\/(?:totp|hotp)\/[^\s"'<>]+/gi,
    replacement: '[REDACTED_OTPAUTH_URI]',
  },
  {
    name: 'telegram_bot_url',
    regex: /https:\/\/api\.telegram\.org\/bot[^\s/?#"'<>]+/gi,
    replacement: 'https://api.telegram.org/bot[REDACTED_TELEGRAM_TOKEN]',
  },
  {
    name: 'telegram_bot_token',
    regex: /\b\d{6,12}:[A-Za-z0-9_-]{25,}\b/g,
    replacement: '[REDACTED_TELEGRAM_TOKEN]',
  },
  {
    name: 'webhook_url',
    regex:
      /https:\/\/(?:hooks\.slack\.com\/services\/[^\s"'<>]+|(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/[^\s"'<>]+|chat\.googleapis\.com\/v1\/spaces\/[^\s"'<>]+)/gi,
    replacement: '[REDACTED_WEBHOOK_URL]',
  },
  {
    name: 'connection_uri_credentials',
    regex:
      /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis(?:s)?|amqp(?:s)?|mssql|sqlserver|https?):\/\/[^:\s/@"']+:[^@\s/@"']*@/gi,
    replacement: '[REDACTED_DB_URI]@',
  },
  {
    name: 'private_key_pem',
    regex:
      /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    name: 'service_account_json_field',
    regex:
      /("(?:private_key|private_key_id|client_secret|refresh_token|access_token)"\s*:\s*")([^"\\]*(?:\\.[^"\\]*)*)(")/gi,
    replacement: '$1[REDACTED]$3',
  },
  {
    name: 'bearer_or_basic_auth',
    regex: /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi,
    replacement: '$1 [REDACTED_TOKEN]',
  },
  {
    name: 'http_cookie_header',
    regex: /(\b(?:Cookie|Set-Cookie)\s*:\s*)([^\r\n]+)/gi,
    replacement: '$1[REDACTED_COOKIE]',
  },
  {
    name: 'query_string_credential',
    regex:
      /([?&](?:token|access_?token|refresh_?token|id_?token|session_?token|session_?id|api_?key|apikey|key|secret|client_?secret|password|passcode|passwd|pwd|otp|totp|backup_?codes?|recovery_?codes?|code|sig|signature|auth|bot_?token|webhook_?secret|x-ksb-bootstrap-token|x-ksb-webhook-secret|x-tech-token|X-Goog-Signature|X-Goog-Credential)=)([^&\s#"'<>]+)/gi,
    replacement: '$1[REDACTED]',
  },
  {
    name: 'cookie_or_session_param',
    regex:
      /(ksb_admin_session|(?:__(?:Secure|Host)-)?(?:ksb_ba|better-auth)\.[A-Za-z0-9_.-]+|session_token|session_id|access_token|refresh_token|id_token|x-ksb-webhook-secret|x-ksb-bootstrap-token|x-tech-token)=([^;\s&"']+)/gi,
    replacement: '$1=[REDACTED]',
  },
  {
    name: 'kv_secret_array_assignment',
    regex:
      /(["']?(?:backup_?codes?|recovery_?codes?)["']?\s*[:=]\s*)\[[^\]]*\]/gi,
    replacement: '$1[REDACTED]',
  },
  {
    name: 'kv_secret_quoted_assignment',
    regex:
      /(["']?(?:passcode|password|passwd|backup_?codes?|recovery_?codes?|recovery_?key|totp(?:_?(?:code|secret|uri))?|otp(?:_?(?:code|secret))?|secret|better_?auth_?secrets?|session_?secret|backup_?encryption_?keys?|encryption_?keys?|api_?key|apiKey|client_?secret|clientSecret|private_?key|privateKey|private_?key_?id|access_?token|accessToken|refresh_?token|refreshToken|id_?token|idToken|session_?token|sessionToken|bot_?token|botToken|webhook_?url|webhookUrl|database_?url|databaseUrl|cookie|set_?cookie|authorization|proxy_?authorization|credentials?|token)["']?\s*[:=]\s*)(?:"[^"\\]*(?:\\.[^"\\]*)*"|'[^'\\]*(?:\\.[^'\\]*)*')/gi,
    replacement: '$1"[REDACTED]"',
  },
  {
    name: 'kv_secret_assignment',
    regex:
      /\b(passcode|password|passwd|backup_?codes?|recovery_?codes?|recovery_?key|totp(?:_?(?:code|secret|uri))?|otp(?:_?(?:code|secret))?|secret|better_?auth_?secrets?|session_?secret|backup_?encryption_?keys?|encryption_?keys?|apiKey|api_key|clientSecret|client_secret|privateKey|private_key|private_key_id|accessToken|access_token|refreshToken|refresh_token|idToken|id_token|sessionToken|session_token|botToken|bot_token|webhookUrl|webhook_url|databaseUrl|database_url|cookie|set_?cookie|authorization|proxy_?authorization|credentials?|token)(\s*[:=]\s*)([^"',\s}{;]+)/gi,
    replacement: '$1$2[REDACTED]',
  },
];

const TRIVIAL_NON_SECRET_LITERALS = new Set(['true', 'false', 'null', 'undefined', 'none', 'local']);

function addSecretCandidate(out: Set<string>, candidate: string, minLength = 8): void {
  const trimmed = candidate.trim();
  if (trimmed.length < minLength) return;
  if (TRIVIAL_NON_SECRET_LITERALS.has(trimmed.toLowerCase())) return;
  out.add(trimmed);
}

function extractInnerSecretsFromEnvValue(
  key: string,
  rawVal: string,
  out: Set<string>,
  minLength = 8
): void {
  const trimmed = rawVal.trim();
  if (!trimmed) return;
  addSecretCandidate(out, trimmed, minLength);

  if (key === 'KSB_SENTINEL_TELEGRAM_BOT_TOKEN' || key.endsWith('_BOT_TOKEN')) {
    const encoded = encodeURIComponent(trimmed);
    if (encoded !== trimmed) {
      addSecretCandidate(out, encoded, minLength);
    }
  }

  if (key === 'BETTER_AUTH_SECRETS') {
    for (const part of trimmed.split(',')) {
      const colonIdx = part.indexOf(':');
      const secretSegment = (colonIdx >= 0 ? part.slice(colonIdx + 1) : part).trim();
      addSecretCandidate(out, secretSegment, 8);
    }
  }

  if (key === 'KSB_BACKUP_ENCRYPTION_KEYS' || key.endsWith('_ENCRYPTION_KEYS')) {
    for (const part of trimmed.split(',')) {
      const entry = part.trim();
      if (!entry) continue;
      addSecretCandidate(out, entry, 8);
      const colonIdx = entry.indexOf(':');
      const keyspec = (colonIdx >= 0 ? entry.slice(colonIdx + 1) : entry).trim();
      addSecretCandidate(out, keyspec, 8);
      if (/^hex:/i.test(keyspec)) {
        addSecretCandidate(out, keyspec.slice(4), 8);
      } else if (/^base64:/i.test(keyspec)) {
        addSecretCandidate(out, keyspec.slice(7), 8);
      }
    }
  }

  if (key === 'KSB_BACKUP_ENCRYPTION_KEY' || key.endsWith('_ENCRYPTION_KEY')) {
    if (/^hex:/i.test(trimmed)) {
      addSecretCandidate(out, trimmed.slice(4), 8);
    } else if (/^base64:/i.test(trimmed)) {
      addSecretCandidate(out, trimmed.slice(7), 8);
    }
  }

  if (
    key === 'GOOGLE_SERVICE_ACCOUNT_JSON' ||
    key === 'KSB_GCS_CREDENTIALS_JSON' ||
    trimmed.startsWith('{')
  ) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const field of ['private_key', 'private_key_id', 'client_secret']) {
        const v = parsed?.[field];
        if (typeof v === 'string' && v.trim().length >= 8) {
          const cleanField = v.trim();
          addSecretCandidate(out, cleanField, 8);
          addSecretCandidate(out, cleanField.replace(/\n/g, '\\n'), 8);
          addSecretCandidate(out, cleanField.replace(/\\n/g, '\n'), 8);
        }
      }
    } catch {
      // Ignore malformed JSON; raw value is still scrubbed
    }
  }

  if (key === 'DATABASE_URL' || /^[a-z0-9+.-]+:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.password) {
        addSecretCandidate(out, parsed.password, 6);
        addSecretCandidate(out, decodeURIComponent(parsed.password), 6);
      }
      const queryPassword = parsed.searchParams.get('password');
      if (queryPassword) {
        addSecretCandidate(out, queryPassword, 6);
      }
    } catch {
      // Ignore non-URL strings; raw value is still scrubbed
    }
  }
}

export function collectRuntimeSecrets(): string[] {
  const secrets = new Set<string>();

  for (const key of EXPLICIT_SENSITIVE_ENV_KEYS) {
    const val = process.env[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      extractInnerSecretsFromEnvValue(key, val, secrets, 6);
    }
  }

  for (const [key, val] of Object.entries(process.env)) {
    if (typeof val !== 'string' || !val.trim()) continue;
    if (key.startsWith('VITE_')) continue;
    if (DISCOVERED_SENSITIVE_ENV_KEY_SUFFIX.test(key)) {
      extractInnerSecretsFromEnvValue(key, val, secrets, 8);
    }
  }

  return Array.from(secrets).sort((a, b) => b.length - a.length);
}

export function detectSecretsInString(rawText: string): {
  exposed: boolean;
  matchedTypes: string[];
} {
  const text = String(rawText ?? '');
  if (!text) return { exposed: false, matchedTypes: [] };
  const matchedTypes: string[] = [];

  for (const pat of SECRET_VALUE_PATTERNS) {
    pat.regex.lastIndex = 0;
    if (pat.regex.test(text)) {
      matchedTypes.push(pat.name);
    }
    pat.regex.lastIndex = 0;
  }

  for (const secretVal of collectRuntimeSecrets()) {
    if (text.includes(secretVal)) {
      matchedTypes.push('runtime_env_secret');
      break;
    }
  }

  return {
    exposed: matchedTypes.length > 0,
    matchedTypes: Array.from(new Set(matchedTypes)),
  };
}

export function redactSecretsInString(
  rawText: unknown,
  options?: { maxLength?: number }
): string {
  let out = String(rawText ?? '');
  if (!out) return '';

  // Match runtime environment secrets first so full JSON/URI secrets are scrubbed completely
  for (const secretVal of collectRuntimeSecrets()) {
    if (out.includes(secretVal)) {
      out = out.split(secretVal).join('[REDACTED_ENV_SECRET]');
    }
  }

  for (const pat of SECRET_VALUE_PATTERNS) {
    pat.regex.lastIndex = 0;
    out = out.replace(pat.regex, pat.replacement);
    pat.regex.lastIndex = 0;
  }

  if (options?.maxLength && out.length > options.maxLength) {
    return `${out.slice(0, options.maxLength)}…[len:${out.length}]`;
  }
  return out;
}

export function isSensitiveKeyName(key: string): boolean {
  return SENSITIVE_KEY_PATTERN.test(key);
}

function redactObjectInternal(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
  maxStringLen: number,
  maxStackLen: number
): unknown {
  if (depth > 6) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return redactSecretsInString(value, { maxLength: maxStringLen });
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (typeof value === 'symbol') {
    return '[Symbol]';
  }
  if (typeof value === 'function') {
    return '[Function]';
  }

  if (Buffer.isBuffer(value) || ArrayBuffer.isView(value)) {
    return `[Binary len=${value.byteLength}]`;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '[InvalidDate]' : value.toISOString();
  }
  if (value instanceof RegExp) {
    return redactSecretsInString(value.toString(), { maxLength: maxStringLen });
  }
  if (value instanceof URL) {
    return redactSecretsInString(value.toString(), { maxLength: maxStringLen });
  }

  if (typeof value === 'object') {
    if (seen.has(value)) {
      return '[CIRCULAR]';
    }
    seen.add(value);

    try {
      if (Array.isArray(value)) {
        return value
          .slice(0, 50)
          .map((item) =>
            redactObjectInternal(item, depth + 1, seen, maxStringLen, maxStackLen)
          );
      }

      if (value instanceof Set) {
        return Array.from(value)
          .slice(0, 50)
          .map((item) =>
            redactObjectInternal(item, depth + 1, seen, maxStringLen, maxStackLen)
          );
      }

      if (value instanceof Map) {
        const mapOut: Record<string, unknown> = {};
        let count = 0;
        for (const [k, v] of value.entries()) {
          if (count >= 50) break;
          count += 1;
          const keyStr = String(k);
          mapOut[keyStr] = isSensitiveKeyName(keyStr)
            ? '[REDACTED]'
            : redactObjectInternal(v, depth + 1, seen, maxStringLen, maxStackLen);
        }
        return mapOut;
      }

      const out: Record<string, unknown> = {};
      const rec = value as Record<string, unknown>;

      if (value instanceof Error) {
        out.name = redactSecretsInString(value.name || 'Error', {
          maxLength: 120,
        });
        out.message = redactSecretsInString(value.message ?? '', {
          maxLength: maxStringLen,
        });
        if (typeof value.stack === 'string' && value.stack.length > 0) {
          out.stack = redactSecretsInString(value.stack, {
            maxLength: maxStackLen,
          });
        }
        const errWithCause = value as Error & { cause?: unknown };
        if (errWithCause.cause !== undefined) {
          out.cause = redactObjectInternal(
            errWithCause.cause,
            depth + 1,
            seen,
            maxStringLen,
            maxStackLen
          );
        }
      }

      const propNames = Object.getOwnPropertyNames(value);
      for (const propName of propNames) {
        if (
          value instanceof Error &&
          (propName === 'name' ||
            propName === 'message' ||
            propName === 'stack' ||
            propName === 'cause')
        ) {
          continue;
        }
        if (isSensitiveKeyName(propName)) {
          out[propName] = '[REDACTED]';
          continue;
        }
        let propVal: unknown;
        try {
          propVal = rec[propName];
        } catch {
          out[propName] = '[UNREADABLE]';
          continue;
        }
        out[propName] = redactObjectInternal(
          propVal,
          depth + 1,
          seen,
          maxStringLen,
          maxStackLen
        );
      }

      return out;
    } finally {
      seen.delete(value);
    }
  }

  return redactSecretsInString(String(value), { maxLength: maxStringLen });
}

export function redactSensitiveValue(
  value: unknown,
  options?: { maxStringLen?: number; maxStackLen?: number }
): unknown {
  const maxStringLen = options?.maxStringLen ?? 500;
  const maxStackLen = options?.maxStackLen ?? 1500;
  return redactObjectInternal(value, 0, new WeakSet<object>(), maxStringLen, maxStackLen);
}
