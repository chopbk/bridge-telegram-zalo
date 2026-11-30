import { getEnv } from '../config/env.js';
import { getDb } from './client.js';

const KEY_SIGNATURE_ENABLED = 'forward_signature_enabled';
const KEY_SIGNATURE_TEXT = 'forward_signature_text';
const KEY_INBOX_TOPIC_ID = 'zalo_inbox_topic_id';
const KEY_INBOX_ENABLED = 'zalo_inbox_enabled';
const KEY_INBOX_GROUP_TOPIC_ID = 'zalo_inbox_group_topic_id';
const KEY_INBOX_GROUP_ENABLED = 'zalo_inbox_group_enabled';

function nowIso(): string {
  return new Date().toISOString();
}

export function getSetting(key: string): string | null {
  const row = getDb()
    .prepare(`SELECT value FROM app_settings WHERE key = ?`)
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  getDb()
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    )
    .run(key, value, nowIso());
}

export function deleteSetting(key: string): void {
  getDb().prepare(`DELETE FROM app_settings WHERE key = ?`).run(key);
}

export type SignatureConfig = {
  enabled: boolean;
  text: string;
};

/** Chữ ký chỉ cho broadcast channel→Zalo. DB ghi đè env FORWARD_SIGNATURE. */
export function getSignatureConfig(): SignatureConfig {
  const envDefault = (getEnv().FORWARD_SIGNATURE ?? '').trim();
  const storedText = getSetting(KEY_SIGNATURE_TEXT);
  const text = (storedText ?? envDefault).trim();
  const enabledRaw = getSetting(KEY_SIGNATURE_ENABLED);
  const enabled =
    enabledRaw == null ? text.length > 0 : enabledRaw === '1' || enabledRaw === 'true';
  return { enabled: enabled && text.length > 0, text };
}

export function setSignatureText(text: string): SignatureConfig {
  const trimmed = text.trim();
  setSetting(KEY_SIGNATURE_TEXT, trimmed);
  setSetting(KEY_SIGNATURE_ENABLED, trimmed ? '1' : '0');
  return getSignatureConfig();
}

export function setSignatureEnabled(enabled: boolean): SignatureConfig {
  setSetting(KEY_SIGNATURE_ENABLED, enabled ? '1' : '0');
  return getSignatureConfig();
}

/** Ghép chữ ký vào cuối nội dung (plain). */
export function appendSignaturePlain(body: string): string {
  const { enabled, text } = getSignatureConfig();
  if (!enabled || !text) return body;
  const base = body.trimEnd();
  if (!base) return `— ${text}`;
  return `${base}\n\n— ${text}`;
}

/** Ghép chữ ký HTML (Telegram parse_mode=HTML). */
export function appendSignatureHtml(bodyHtml: string): string {
  const { enabled, text } = getSignatureConfig();
  if (!enabled || !text) return bodyHtml;
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const base = bodyHtml.trimEnd();
  if (!base) return `— ${escaped}`;
  return `${base}\n\n— ${escaped}`;
}

/** Inbox 1-1 vs inbox group — tách topic forum. */
export type InboxChannel = 'user' | 'group';

export type InboxConfig = {
  enabled: boolean;
  topicId: number | null;
};

function inboxKeys(channel: InboxChannel): { topic: string; enabled: string } {
  if (channel === 'group') {
    return { topic: KEY_INBOX_GROUP_TOPIC_ID, enabled: KEY_INBOX_GROUP_ENABLED };
  }
  return { topic: KEY_INBOX_TOPIC_ID, enabled: KEY_INBOX_ENABLED };
}

export function getInboxConfig(channel: InboxChannel = 'user'): InboxConfig {
  const keys = inboxKeys(channel);
  const topicRaw = getSetting(keys.topic);
  const topicId =
    topicRaw && Number.isFinite(Number(topicRaw)) ? Number(topicRaw) : null;
  const enabledRaw = getSetting(keys.enabled);
  // Có topic thì mặc định bật; chưa có topic → tắt đến khi /inbox on
  const enabled =
    enabledRaw == null ? topicId != null : enabledRaw === '1' || enabledRaw === 'true';
  return { enabled, topicId };
}

export function setInboxTopicId(
  topicId: number,
  channel: InboxChannel = 'user',
): void {
  setSetting(inboxKeys(channel).topic, String(topicId));
}

export function setInboxEnabled(
  enabled: boolean,
  channel: InboxChannel = 'user',
): void {
  setSetting(inboxKeys(channel).enabled, enabled ? '1' : '0');
}

export function clearInboxTopicId(channel: InboxChannel = 'user'): void {
  deleteSetting(inboxKeys(channel).topic);
}
