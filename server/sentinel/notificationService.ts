import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../db/database.ts';
import { redactSecretsInString } from '../security/redaction.ts';
import { sanitizeEvidenceObject, sanitizeTelemetryString } from './sanitizer.ts';
import {
  appendSentinelAuditTrail,
  generateSentinelId,
  insertNotification,
  listNotifications,
  markNotificationRead,
} from './sentinelStore.ts';
import type {
  SentinelIncidentRecord,
  SentinelNotificationRecord,
  SentinelRemediationActionRecord,
} from './sentinelTypes.ts';

function computeHonestResolutionStatus(
  incident: SentinelIncidentRecord,
  remediation?: SentinelRemediationActionRecord | null
): string {
  if (
    incident.status === 'VERIFIED_RESOLVED' &&
    incident.verificationResult === 'PASSED'
  ) {
    return 'RESOLVED_VERIFIED';
  }
  if (incident.status === 'ROLLBACK_TRIGGERED') {
    return 'ROLLED_BACK_ADMIN_REQUIRED';
  }
  if (incident.status === 'AWAITING_APPROVAL' || remediation?.status === 'PENDING_APPROVAL') {
    return 'AWAITING_ADMIN_APPROVAL';
  }
  if (incident.status === 'ESCALATED' || incident.verificationResult === 'FAILED') {
    return 'ESCALATED_NEEDS_HUMAN_ACTION';
  }
  if (incident.status === 'CLOSED') {
    return 'CLOSED_BY_ADMIN';
  }
  return 'INVESTIGATING_OPEN';
}

function buildAiActionSummary(
  incident: SentinelIncidentRecord,
  remediation?: SentinelRemediationActionRecord | null
): string {
  if (remediation) {
    if (remediation.status === 'VERIFIED') {
      return `Tindakan otomatis "${remediation.actionKey}" selesai dan terverifikasi.`;
    }
    if (remediation.status === 'ROLLED_BACK') {
      return `Tindakan "${remediation.actionKey}" gagal verifikasi dan telah di-rollback: ${remediation.rollbackDetail ?? 'state dipulihkan'}.`;
    }
    if (remediation.status === 'PENDING_APPROVAL') {
      return `Menunggu persetujuan admin untuk menjalankan "${remediation.actionKey}".`;
    }
    if (remediation.status === 'DENIED') {
      return `Tindakan "${remediation.actionKey}" ditolak policy/admin: ${remediation.errorMessage ?? 'dibatasi aturan keamanan'}.`;
    }
    return `Status tindakan "${remediation.actionKey}": ${remediation.status}.`;
  }
  return sanitizeTelemetryString(incident.actionTaken || incident.aiDiagnosis.reasoningSummary, 300);
}

async function sendExternalWebhookNotification(
  channel: 'email' | 'telegram' | 'webhook',
  notif: SentinelNotificationRecord
): Promise<{ status: SentinelNotificationRecord['deliveryStatus']; detail: string }> {
  const externalApproved = process.env.KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED === '1';
  if (!externalApproved) {
    return {
      status: 'SKIPPED_UNAPPROVED',
      detail: `Pengiriman ke channel ${channel} dilewati karena KSB_SENTINEL_EXTERNAL_ALERTS_APPROVED belum diaktifkan.`,
    };
  }

  if (channel === 'telegram') {
    const botToken = (process.env.KSB_SENTINEL_TELEGRAM_BOT_TOKEN ?? '').trim();
    const chatId = (process.env.KSB_SENTINEL_TELEGRAM_CHAT_ID ?? '').trim();
    if (!botToken || !chatId) {
      return {
        status: 'FAILED',
        detail: 'Konfigurasi token bot / chat ID Telegram belum tersedia.',
      };
    }
    const rawText = [
      `[KSB SENTINEL] ${notif.severity} - ${notif.title}`,
      `Modul: ${notif.affectedModule}`,
      `Dampak: ${notif.operationalImpact}`,
      `Tindakan: ${notif.aiActionSummary}`,
      `Status: ${notif.resolutionStatus}`,
      `Link: ${notif.incidentLink}`,
    ].join('\n');
    const text = redactSecretsInString(rawText, { maxLength: 2000 });

    try {
      const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) {
        return { status: 'FAILED', detail: `Telegram HTTP ${res.status}` };
      }
      return { status: 'DELIVERED', detail: 'Terkirim via Telegram Bot API.' };
    } catch (err) {
      return {
        status: 'FAILED',
        detail: sanitizeTelemetryString(
          err instanceof Error ? err.message : 'Telegram request gagal.',
          300
        ),
      };
    }
  }

  if (channel === 'webhook') {
    const url = (process.env.KSB_SENTINEL_WEBHOOK_URL ?? '').trim();
    if (!url) {
      return { status: 'FAILED', detail: 'KSB_SENTINEL_WEBHOOK_URL belum dikonfigurasi.' };
    }
    try {
      const sanitizedPayload = sanitizeEvidenceObject(notif);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitizedPayload),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) {
        return { status: 'FAILED', detail: `Webhook HTTP ${res.status}` };
      }
      return { status: 'DELIVERED', detail: 'Terkirim ke webhook administrator.' };
    } catch (err) {
      return {
        status: 'FAILED',
        detail: sanitizeTelemetryString(
          err instanceof Error ? err.message : 'Webhook gagal dikirim.',
          300
        ),
      };
    }
  }

  const emailWebhook = (process.env.KSB_SENTINEL_EMAIL_RELAY_URL ?? '').trim();
  if (!emailWebhook) {
    return {
      status: 'FAILED',
      detail: 'Relay email admin (KSB_SENTINEL_EMAIL_RELAY_URL) belum dikonfigurasi.',
    };
  }
  try {
    const sanitizedPayload = sanitizeEvidenceObject(notif);
    const res = await fetch(emailWebhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizedPayload),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok
      ? { status: 'DELIVERED', detail: 'Terkirim ke relay email admin.' }
      : { status: 'FAILED', detail: `Email relay HTTP ${res.status}` };
  } catch (err) {
    return {
      status: 'FAILED',
      detail: sanitizeTelemetryString(
        err instanceof Error ? err.message : 'Email relay gagal.',
        300
      ),
    };
  }
}

export async function dispatchIncidentNotification(params: {
  incident: SentinelIncidentRecord;
  remediation?: SentinelRemediationActionRecord | null;
  channels?: Array<'in_app' | 'email' | 'telegram' | 'webhook'>;
  title?: string;
  actor?: string;
  db?: DatabaseSync;
  onBroadcastSse?: (event: string, payload: unknown) => void;
}): Promise<SentinelNotificationRecord[]> {
  const db = params.db ?? getDb();
  const channels: Array<'in_app' | 'email' | 'telegram' | 'webhook'> =
    params.channels && params.channels.length > 0 ? params.channels : ['in_app'];
  const resolutionStatus = computeHonestResolutionStatus(params.incident, params.remediation);
  const title = sanitizeTelemetryString(
    params.title ??
      `[${params.incident.severity}] ${params.incident.affectedModule}: ${params.incident.errorDescription}`,
    180
  );
  const operationalImpact = sanitizeTelemetryString(params.incident.businessImpact, 300);
  const aiActionSummary = buildAiActionSummary(params.incident, params.remediation);
  const incidentLink = `/admin?tab=sentinel&incident=${encodeURIComponent(params.incident.id)}`;
  const results: SentinelNotificationRecord[] = [];

  for (const channel of channels) {
    const nowISO = new Date().toISOString();
    const baseRecord: SentinelNotificationRecord = {
      id: generateSentinelId('NTF'),
      incidentId: params.incident.id,
      createdAt: nowISO,
      channel,
      deliveryStatus: channel === 'in_app' ? 'DELIVERED' : 'QUEUED',
      title,
      severity: params.incident.severity,
      affectedModule: sanitizeTelemetryString(params.incident.affectedModule, 120),
      operationalImpact,
      aiActionSummary,
      resolutionStatus,
      incidentLink,
      readAt: null,
    };

    if (channel !== 'in_app') {
      const outcome = await sendExternalWebhookNotification(channel, baseRecord);
      baseRecord.deliveryStatus = outcome.status;
      appendSentinelAuditTrail({
        actor: params.actor ?? 'sentinel_notifier',
        eventType: `NOTIFICATION_${channel.toUpperCase()}_${outcome.status}`,
        targetId: params.incident.id,
        summary: sanitizeTelemetryString(outcome.detail, 400),
        payload: { notificationId: baseRecord.id },
        db,
      });
    }

    const saved = insertNotification(baseRecord, db);
    results.push(saved);

    if (channel === 'in_app') {
      params.onBroadcastSse?.('sentinel_notification', saved);
    }
  }

  return results;
}

export function getNotificationsFeed(limit = 100, db?: DatabaseSync): SentinelNotificationRecord[] {
  return listNotifications(limit, db);
}

export function acknowledgeNotification(id: string, db?: DatabaseSync): boolean {
  return markNotificationRead(id, db);
}
