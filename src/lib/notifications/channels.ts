import nodemailer, { type Transporter } from "nodemailer";

export type ChannelResult = {
  status: "sent" | "not_configured" | "failed";
  provider: string;
  error?: string;
};

let transporter: Transporter | null = null;

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
}

function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth:
        process.env.SMTP_USER && process.env.SMTP_PASS
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
    });
  }
  return transporter;
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<ChannelResult> {
  if (!isEmailConfigured()) {
    return { status: "not_configured", provider: "smtp" };
  }
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { status: "sent", provider: "smtp" };
  } catch (error) {
    return {
      status: "failed",
      provider: "smtp",
      error: error instanceof Error ? error.message.slice(0, 300) : "Unknown email error",
    };
  }
}

export function isSmsConfigured(): boolean {
  return process.env.SMS_PROVIDER === "greenweb" && Boolean(process.env.GREENWEB_TOKEN);
}

export async function sendSms(input: { to: string; message: string }): Promise<ChannelResult> {
  if (!isSmsConfigured()) return { status: "not_configured", provider: "greenweb" };
  try {
    const to = input.to.replace(/^\+/, "");
    const body = new URLSearchParams({
      token: process.env.GREENWEB_TOKEN!,
      to,
      message: input.message,
      ...(process.env.GREENWEB_SENDER_ID ? { senderid: process.env.GREENWEB_SENDER_ID } : {}),
    });
    const res = await fetch("https://api.greenweb.com.bd/api.php", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) {
      return { status: "failed", provider: "greenweb", error: `HTTP ${res.status}` };
    }
    return { status: "sent", provider: "greenweb" };
  } catch (error) {
    return {
      status: "failed",
      provider: "greenweb",
      error: error instanceof Error ? error.message.slice(0, 300) : "Unknown SMS error",
    };
  }
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_WEBHOOK_URL);
}

export async function sendWhatsApp(input: { to: string; message: string }): Promise<ChannelResult> {
  if (!isWhatsAppConfigured()) return { status: "not_configured", provider: "webhook" };
  try {
    const res = await fetch(process.env.WHATSAPP_WEBHOOK_URL!, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.WHATSAPP_TOKEN ? { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` } : {}),
      },
      body: JSON.stringify({ to: input.to, message: input.message }),
    });
    if (!res.ok) return { status: "failed", provider: "webhook", error: `HTTP ${res.status}` };
    return { status: "sent", provider: "webhook" };
  } catch (error) {
    return {
      status: "failed",
      provider: "webhook",
      error: error instanceof Error ? error.message.slice(0, 300) : "Unknown WhatsApp error",
    };
  }
}

export function channelConfiguration() {
  return {
    email: isEmailConfigured(),
    sms: isSmsConfigured(),
    whatsapp: isWhatsAppConfigured(),
  };
}
