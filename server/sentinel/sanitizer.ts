import {
  detectSecretsInString,
  redactSecretsInString,
  redactSensitiveValue,
} from '../security/redaction.ts';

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
  return detectSecretsInString(rawText);
}

export function sanitizeTelemetryString(raw: unknown, maxLen = 800): string {
  const initial = String(raw ?? '');
  if (!initial) return '';

  // Always redact secrets BEFORE any truncation so partial trailing secrets cannot leak
  let out = redactSecretsInString(initial);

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
  if (input === null || input === undefined || typeof input !== 'object') {
    return { value: sanitizeTelemetryString(input) };
  }

  const baseRedacted = redactSensitiveValue(input);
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

  if (Array.isArray(baseRedacted)) {
    return { value: sanitizeVal(baseRedacted, depth) };
  }
  const normalized = sanitizeVal(baseRedacted, depth);
  return normalized && typeof normalized === 'object' && !Array.isArray(normalized)
    ? (normalized as Record<string, unknown>)
    : { value: sanitizeTelemetryString(normalized) };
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
