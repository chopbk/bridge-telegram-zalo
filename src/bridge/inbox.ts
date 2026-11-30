import { InputFile, type Api } from 'grammy';
import { getEnv } from '../config/env.js';
import logger from '../config/logger.js';
import {
  clearInboxTopicId,
  getInboxConfig,
  setInboxEnabled,
  setInboxTopicId,
  type InboxChannel,
} from '../db/settings.js';
import type { NormalizedInbound } from '../zalo/types.js';
import { zaloStylesToTelegramHtml } from './format.js';
import { downloadZaloMedia } from './media.js';

const INBOX_META: Record<
  InboxChannel,
  { title: string; welcome: string[] }
> = {
  user: {
    title: '📥 Zalo Inbox · User',
    welcome: [
      '📥 <b>Zalo Inbox · User</b>',
      'Tin <b>1-1</b> Zalo <i>chưa gắn topic riêng</i> vào đây.',
      'Thấy tiềm năng → <code>/useradd &lt;zalo_id&gt;</code> (mặc định readonly).',
      'Group: topic <b>Inbox · Group</b> — <code>/inbox group on</code>',
      'Tắt: <code>/inbox off</code>',
    ],
  },
  group: {
    title: '📥 Zalo Inbox · Group',
    welcome: [
      '📥 <b>Zalo Inbox · Group</b>',
      'Tin <b>group</b> Zalo <i>chưa gắn topic riêng</i> vào đây.',
      'Thấy tiềm năng → <code>/useradd &lt;group_id&gt; group</code> (mặc định readonly).',
      'Tắt: <code>/inbox group off</code>',
    ],
  },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function inboxChannelForMessage(msg: NormalizedInbound): InboxChannel {
  return msg.threadKind === 'group' ? 'group' : 'user';
}

/**
 * Đảm bảo có forum topic inbox cho channel; tạo mới nếu chưa có.
 */
export async function ensureInboxTopic(
  api: Api,
  channel: InboxChannel = 'user',
): Promise<number> {
  const env = getEnv();
  const cfg = getInboxConfig(channel);
  if (cfg.topicId != null) {
    return cfg.topicId;
  }

  const meta = INBOX_META[channel];
  const topic = await api.createForumTopic(env.telegramForumGroupId, meta.title);
  const topicId = topic.message_thread_id;
  setInboxTopicId(topicId, channel);
  setInboxEnabled(true, channel);
  await api
    .sendMessage(env.telegramForumGroupId, meta.welcome.join('\n'), {
      message_thread_id: topicId,
      parse_mode: 'HTML',
    })
    .catch(() => undefined);
  logger.info({ topicId, channel }, 'Created Zalo inbox forum topic');
  return topicId;
}

export async function enableInbox(
  api: Api,
  channel: InboxChannel = 'user',
): Promise<{ topicId: number; created: boolean }> {
  const before = getInboxConfig(channel).topicId;
  const topicId = await ensureInboxTopic(api, channel);
  setInboxEnabled(true, channel);
  return { topicId, created: before == null };
}

/** Bật cả user + group inbox (tạo topic nếu thiếu). */
export async function enableAllInboxes(api: Api): Promise<{
  user: { topicId: number; created: boolean };
  group: { topicId: number; created: boolean };
}> {
  const user = await enableInbox(api, 'user');
  const group = await enableInbox(api, 'group');
  return { user, group };
}

export function disableInbox(channel?: InboxChannel): void {
  if (channel) {
    setInboxEnabled(false, channel);
    return;
  }
  setInboxEnabled(false, 'user');
  setInboxEnabled(false, 'group');
}

export async function recreateInboxTopic(
  api: Api,
  channel: InboxChannel = 'user',
): Promise<number> {
  clearInboxTopicId(channel);
  return ensureInboxTopic(api, channel);
}

function inboxHeaderHtml(msg: NormalizedInbound): string {
  const kind = msg.threadKind === 'group' ? 'group' : 'user';
  const name =
    kind === 'group'
      ? msg.displayName || `Group ${msg.zaloUserId}`
      : msg.displayName || msg.senderName || msg.zaloUserId;
  const lines = [
    `📥 <b>[${kind}]</b> ${escapeHtml(name)}`,
    `<code>id=${escapeHtml(msg.zaloUserId)}</code>`,
  ];
  if (kind === 'group' && (msg.senderName || msg.senderId)) {
    lines.push(`👤 ${escapeHtml(msg.senderName || msg.senderId || '')}`);
  }
  if (msg.isSelf) lines.push('<i>(tin của bạn)</i>');
  lines.push(
    kind === 'group'
      ? `➕ <code>/useradd ${escapeHtml(msg.zaloUserId)} group</code>`
      : `➕ <code>/useradd ${escapeHtml(msg.zaloUserId)}</code>`,
  );
  return lines.join('\n');
}

/**
 * Forward tin Zalo chưa map → inbox user hoặc group (tuỳ threadKind).
 * @returns true nếu đã gửi; false nếu inbox channel đó tắt / chưa có topic.
 */
export async function forwardUnknownToInbox(
  api: Api,
  msg: NormalizedInbound,
): Promise<boolean> {
  const channel = inboxChannelForMessage(msg);
  const cfg = getInboxConfig(channel);
  if (!cfg.enabled || cfg.topicId == null) return false;

  const env = getEnv();
  const topicId = cfg.topicId;
  const header = inboxHeaderHtml(msg);
  const text = (msg.text ?? '').trim();

  try {
    if (msg.images && msg.images.length > 0) {
      const captionBody = text || '(ảnh)';
      const caption =
        header +
        '\n\n' +
        zaloStylesToTelegramHtml(captionBody, msg.styles ?? []);
      await sendInboxPhotos(api, topicId, msg.images.map((i) => i.url), caption);
      return true;
    }

    if (msg.unsupportedKind) {
      const body =
        `[Chưa hỗ trợ] ${msg.unsupportedKind}` +
        (msg.messageId ? ` (msg ${msg.messageId})` : '');
      await api.sendMessage(env.telegramForumGroupId, `${header}\n\n${escapeHtml(body)}`, {
        message_thread_id: topicId,
        parse_mode: 'HTML',
      });
      return true;
    }

    if (!text) return false;

    const bodyHtml = zaloStylesToTelegramHtml(text, msg.styles ?? []);
    await api.sendMessage(env.telegramForumGroupId, `${header}\n\n${bodyHtml}`, {
      message_thread_id: topicId,
      parse_mode: 'HTML',
    });
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/thread not found|message thread not found|TOPIC_DELETED|chat not found/i.test(message)) {
      logger.warn({ topicId, channel }, 'Inbox topic missing — clearing id');
      clearInboxTopicId(channel);
      setInboxEnabled(false, channel);
    }
    logger.error(
      { err, zaloUserId: msg.zaloUserId, topicId, channel },
      'Forward to inbox failed',
    );
    throw err;
  }
}

async function sendInboxPhotos(
  api: Api,
  topicId: number,
  urls: string[],
  captionHtml: string,
): Promise<void> {
  const env = getEnv();
  const chatId = env.telegramForumGroupId;
  const buffers: Buffer[] = [];
  for (const url of urls) {
    try {
      buffers.push(await downloadZaloMedia(url));
    } catch (err) {
      logger.warn({ err, url: url.slice(0, 100) }, 'Inbox photo download failed');
    }
  }

  if (buffers.length === 0) {
    await api.sendMessage(
      chatId,
      `${captionHtml}\n\n[Ảnh] Không tải được file`,
      { message_thread_id: topicId, parse_mode: 'HTML' },
    );
    return;
  }

  if (buffers.length === 1) {
    await api.sendPhoto(chatId, new InputFile(buffers[0]!, 'zalo-photo.jpg'), {
      message_thread_id: topicId,
      caption: captionHtml.slice(0, 1024),
      parse_mode: 'HTML',
    });
    return;
  }

  const media = buffers.map((buf, i) => ({
    type: 'photo' as const,
    media: new InputFile(buf, `zalo-photo-${i + 1}.jpg`),
    ...(i === 0
      ? { caption: captionHtml.slice(0, 1024), parse_mode: 'HTML' as const }
      : {}),
  }));
  await api.sendMediaGroup(chatId, media, { message_thread_id: topicId });
}

export function formatInboxStatusLine(
  label: string,
  channel: InboxChannel,
): string {
  const cfg = getInboxConfig(channel);
  if (cfg.enabled && cfg.topicId != null) {
    return `${label} BẬT — topic_id=${cfg.topicId}`;
  }
  if (cfg.topicId != null) {
    return `${label} TẮT — topic_id=${cfg.topicId}`;
  }
  return `${label} chưa tạo`;
}
