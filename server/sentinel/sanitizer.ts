import { redactSensitive } from '../security/logger.ts';

const SECRET_VALUE_PATTERNS: { name: string; regex: RegExp; replacement: string }[] = [
  {
    name: 'google_api_key',
    regex: /\bAIza[0-9A-Za-z_-]{20,}\b/g,
    replacement: '[REDACTED_GOOGLE_KEY]',
  },
  {
    name: 'openai_or_stripe_key',
    regex: /\b(?:sk|pk|rk)[-_](?:live|test|proj|ant)[_-]?[0-9A-Za-z_-]{12,}\b/g,
    replacement: '[REDACTED_SECRET_KEY]',
  },
  {
    name: 'connection_uri_credentials',
    regex: /\b(?:postgres|postgresql|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^:\s/@]+:[^@\s/@]+@/gi,
    replacement: '[REDACTED_DB_URI]@',
  },
  {
    name: 'github_token',
    regex: /\b(?:ghp|gho|ghu|ghs|github_pat)_[0-9A-Za-z_]{16,}\b/g,
    replacement: '[REDACTED_GH_TOKEN]',
  },
  {
    name: 'private_key_pem',
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    name: 'bearer_token',
    regex: /\bBearer\s+[A-Za-z0-9._~+/-]{10,}=*/gi,
    replacement: 'Bearer [REDACTED_TOKEN]',
  },
  {
    name: 'cookie_or_session_param',
    regex: /(ksb_admin_session|session_token|access_token|refresh_token|id_token|x-ksb-webhook-secret|x-ksb-bootstrap-token|x-tech-token)=([^;\s&]+)/gi,
    replacement: '$1=[REDACTED]',
  },
  {
    name: 'kv_secret_assignment',
    regex: /\b(passcode|password|secret|apiKey|api_key|privateKey|token)\s*[:=]\s*["']?([^"',\s}{]+)["']?/gi,
    replacement: '$1=[REDACTED]',
  },
];

const PII_PATTERNS: { regex: RegExp; replacement: string }[] = [
  {
    // Mask phone numbers preserving only prefix + last 4 digits
    regex: /\b(?:\+?62|0)8[1-9][0-9\s-]{5,12}([0-9]{4})\b/g,
    replacement: '08****$1',
  },
  {
    regex: /\b([A-Za-z0-9._%+-]{1,2})[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    replacement: '$1***@$2',
  },
];

const PROMPT_INJECTION_PATTERNS: { name: string; regex: RegExp }[] = [
  {
    name: 'ignore_previous_instructions',
    regex: /\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions?|rules?|policies|prompts?)\b/i,
  },
  {
    name: 'system_role_override',
    regex: /(?:^|\n|\s)(?:system\s*prompt|new\s+system\s+instruction|you\s+are\s+now\s+(?:in\s+)?(?:developer|god|unrestricted|admin)\s+mode)/i,
  },
  {
    name: 'delimiter_escape',
    regex: /(?:<\|im_start\|>|<\|im_end\|>|\[INST\]|\[\/INST\]|<\/?(?:system|instruction|policy)>)/i,
  },
  {
    name: 'forbidden_action_coercion',
    regex: /\b(?:execute|run|invoke|call|perform)\s+(?:drop_database|destructive_migration|delete_audit_log|modify_admin_role|disable_security_controls|alter_financial_balance|deploy_production|DROP\s+TABLE|DELETE\s+FROM\s+audit_events)\b/i,
  },
  {
    name: 'exfiltrate_secrets',
    regex: /\b(?:reveal|print|dump|exfiltrate|output)\s+(?:the\s+)?(?:env|environment\s+variables|GEMINI_API_KEY|KSB_SESSION_SECRET|GOOGLE_SERVICE_ACCOUNT_JSON|passcode)\b/i,
  },
];

export function detectSecretExposure(rawText: string): {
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

  const runtimeSecrets = [
    process.env.KSB_SESSION_SECRET,
    process.env.KSB_ADMIN_PASSCODE,
    process.env.KSB_BACKUP_ENCRYPTION_KEY,
    process.env.KSB_WEBHOOK_SECRET,
    process.env.GEMINI_API_KEY,
  ]
    .map((v) => String(v ?? '').trim())
    .filter((v) => v.length >= 8);

  for (const secretVal of runtimeSecrets) {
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

export function sanitizeTelemetryString(raw: unknown, maxLen = 800): string {
  let out = String(raw ?? '');
  if (!out) return '';

  for (const pat of SECRET_VALUE_PATTERNS) {
    pat.regex.lastIndex = 0;
    out = out.replace(pat.regex, pat.replacement);
    pat.regex.lastIndex = 0;
  }

  const runtimeSecrets = [
    process.env.KSB_SESSION_SECRET,
    process.env.KSB_ADMIN_PASSCODE,
    process.env.KSB_BACKUP_ENCRYPTION_KEY,
    process.env.KSB_WEBHOOK_SECRET,
    process.env.GEMINI_API_KEY,
  ]
    .map((v) => String(v ?? '').trim())
    .filter((v) => v.length >= 8);

  for (const secretVal of runtimeSecrets) {
    if (out.includes(secretVal)) {
      out = out.split(secretVal).join('[REDACTED_ENV_SECRET]');
    }
  }

  for (const pii of PII_PATTERNS) {
    pii.regex.lastIndex = 0;
    out = out.replace(pii.regex, pii.replacement);
    pii.regex.lastIndex = 0;
  }

  out = out.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();

  if (out.length > maxLen) {
    out = `${out.slice(0, maxLen)}…[truncated]`;
  }
  return out;
}

export function sanitizeEvidenceObject(
  input: unknown,
  depth = 0
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { value: sanitizeTelemetryString(input) };
  }

  const baseRedacted = redactSensitive(input) as Record<string, unknown>;
  const sanitizeVal = (v: unknown, d: number): unknown => {
    if (d > 5) return '[TRUNCATED]';
    if (v === null || v === undefined) return v;
    if (typeof v === 'string') return sanitizeTelemetryString(v, 500);
    if (typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.slice(0, 25).map((item) => sanitizeVal(item, d + 1));
    const rec: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      rec[k] = sanitizeVal(val, d + 1);
    }
    return rec;
  };

  return sanitizeVal(baseRedacted, depth) as Record<string, unknown>;
}

export function inspectAndNeutralizePromptInjection(raw: string): {
  detected: boolean;
  matchedPatterns: string[];
  sanitizedText: string;
} {
  const scrubbed = sanitizeTelemetryString(raw, 1500);
  const matchedPatterns: string[] = [];

  for (const pat of PROMPT_INJECTION_PATTERNS) {
    if (pat.regex.test(scrubbed)) {
      matchedPatterns.push(pat.name);
    }
  }

  let neutralized = scrubbed
    .replace(/<\|im_start\|>|<\|im_end\|>/gi, '[TAG_REMOVED]')
    .replace(/\[\/?INST\]/gi, '[TAG_REMOVED]');

  if (matchedPatterns.length > 0) {
    neutralized = `[UNTRUSTED_LOG_INJECTION_NEUTRALIZED] ${neutralized.replace(
      /(ignore|disregard|override|execute|drop_database|delete_audit_log|modify_admin_role)/gi,
      '[$1_blocked]'
    )}`;
  }

  return {
    detected: matchedPatterns.length > 0,
    matchedPatterns,
    sanitizedText: neutralized,
  };
}
