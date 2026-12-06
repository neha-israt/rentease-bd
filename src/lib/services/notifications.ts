import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { DEFAULT_TEMPLATES, parseTemplates, type TemplateKey } from "@/lib/constants";
import { sendEmail, sendSms, sendWhatsApp, type ChannelResult } from "@/lib/notifications/channels";

export type NotificationChannel = "email" | "sms" | "whatsapp";

type SettingsRow = {
  email_enabled: number;
  sms_enabled: number;
  whatsapp_enabled: number;
};

export type NotifyInput = {
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  metadata?: Record<string, unknown>;
  dedupeKey?: string | null;
  /** Override recipient (used for tenant records without an activated account). */
  email?: string | null;
  phone?: string | null;
  subject?: string;
  channels?: NotificationChannel[];
};

export type NotifyResult = {
  notificationId: string | null;
  duplicate: boolean;
  deliveries: Array<{ channel: NotificationChannel; result: ChannelResult }>;
};

function settingsForUser(db: Db, userId: string): SettingsRow {
  const row = db
    .prepare(
      `SELECT ls.email_enabled, ls.sms_enabled, ls.whatsapp_enabled
       FROM users u
       LEFT JOIN landlords l ON l.user_id = u.id
       LEFT JOIN tenants t ON t.user_id = u.id
       LEFT JOIN landlord_settings ls ON ls.landlord_id = COALESCE(l.id, t.landlord_id)
       WHERE u.id = ?`,
    )
    .get(userId) as SettingsRow | undefined;
  return row ?? { email_enabled: 1, sms_enabled: 0, whatsapp_enabled: 0 };
}

/**
 * Create an in-app notification and attempt the enabled outbound channels.
 * Delivery outcomes are recorded honestly: when a provider is not configured
 * the row is marked "not_configured" — nothing is ever reported as sent.
 */
export async function notify(db: Db, input: NotifyInput): Promise<NotifyResult> {
  const user = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.name, t.phone AS tenant_phone
       FROM users u LEFT JOIN tenants t ON t.user_id = u.id WHERE u.id = ?`,
    )
    .get(input.userId) as
    | { id: string; email: string; role: string; name: string; tenant_phone: string | null }
    | undefined;
  if (!user) return { notificationId: null, duplicate: false, deliveries: [] };

  const id = randomUUID();
  const result = db
    .prepare(
      `INSERT INTO notifications (id, user_id, type, title, message, link, metadata, dedupe_key)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
    )
    .run(
      id,
      input.userId,
      input.type,
      input.title,
      input.message,
      input.link ?? null,
      input.metadata ? JSON.stringify(input.metadata) : null,
      input.dedupeKey ?? null,
    );

  if (result.changes === 0) {
    return { notificationId: null, duplicate: true, deliveries: [] };
  }

  const settings = settingsForUser(db, input.userId);
  const enabled: Record<NotificationChannel, boolean> = {
    email: Boolean(settings.email_enabled),
    sms: Boolean(settings.sms_enabled),
    whatsapp: Boolean(settings.whatsapp_enabled),
  };
  const channels = input.channels ?? (["email", "sms", "whatsapp"] as NotificationChannel[]);
  const email = input.email ?? user.email;
  const phone = input.phone ?? user.tenant_phone;
  const deliveries: NotifyResult["deliveries"] = [];

  for (const channel of channels) {
    if (!enabled[channel]) continue;
    if (channel === "email" && !email) continue;
    if ((channel === "sms" || channel === "whatsapp") && !phone) continue;

    let channelResult: ChannelResult;
    if (channel === "email") {
      channelResult = await sendEmail({
        to: email!,
        subject: input.subject ?? input.title,
        text: input.message,
        html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0b1b33">
          <h2 style="margin:0 0 12px">${escapeHtml(input.title)}</h2>
          <p>${escapeHtml(input.message).replace(/\n/g, "<br/>")}</p>
          ${input.link ? `<p><a href="${process.env.APP_URL || "http://localhost:3000"}${input.link}">Open RentEase BD</a></p>` : ""}
          <p style="color:#64748b;font-size:12px;margin-top:24px">RentEase BD · Rent & utility management</p>
        </div>`,
      });
    } else if (channel === "sms") {
      channelResult = await sendSms({ to: phone!, message: input.message });
    } else {
      channelResult = await sendWhatsApp({ to: phone!, message: input.message });
    }

    db.prepare(
      `INSERT INTO notification_deliveries (id, notification_id, channel, status, provider, recipient, error)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      randomUUID(),
      id,
      channel,
      channelResult.status,
      channelResult.provider,
      channel === "email" ? email! : phone!,
      channelResult.error ?? null,
    );
    deliveries.push({ channel, result: channelResult });
  }

  return { notificationId: id, duplicate: false, deliveries };
}

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
}

export function landlordTemplates(db: Db, landlordId: string): Record<TemplateKey, string> {
  const row = db
    .prepare("SELECT templates_json FROM landlord_settings WHERE landlord_id = ?")
    .get(landlordId) as { templates_json: string } | undefined;
  return parseTemplates(row?.templates_json ?? JSON.stringify(DEFAULT_TEMPLATES));
}

export function templateFor(
  db: Db,
  landlordId: string,
  key: TemplateKey,
  vars: Record<string, string>,
): string {
  const templates = landlordTemplates(db, landlordId);
  return renderTemplate(templates[key] ?? DEFAULT_TEMPLATES[key], vars);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
