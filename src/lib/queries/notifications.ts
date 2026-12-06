import type { Db } from "@/lib/db";
import type { NotificationRow } from "@/lib/constants";
import {
  formatBDTFor,
  formatDateFor,
  methodLabel,
  monthLabelFor,
  t,
  type Locale,
} from "@/lib/i18n";

export function unreadNotificationCount(db: Db, userId: string): number {
  return (
    db.prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL").get(userId) as {
      n: number;
    }
  ).n;
}

type Meta = Record<string, unknown>;

function parseMeta(raw: string | null): Meta {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Meta) : {};
  } catch {
    return {};
  }
}

function metaString(meta: Meta, key: string): string | null {
  const value = meta[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function metaNumber(meta: Meta, key: string): number | null {
  const value = meta[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function amountFromMessage(message: string): number | null {
  const match = /৳\s*([\d,]+(?:\.\d+)?)/.exec(message);
  if (!match?.[1]) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

function reasonFromMessage(message: string): string | null {
  const match = /Reason:\s*(.+?)(?:\.\s*Please|\.$|$)/.exec(message);
  return match?.[1]?.trim() || null;
}

type BillContext = {
  month: string;
  total_paisa: number;
  paid_paisa: number;
  due_date: string;
  property_name: string;
  tenant_name: string;
};

function billContext(db: Db, billId: string | null): BillContext | null {
  if (!billId) return null;
  const row = db
    .prepare(
      `SELECT b.month, b.total_paisa, b.paid_paisa, b.due_date,
              p.name AS property_name, t.full_name AS tenant_name
       FROM bills b
       JOIN properties p ON p.id = b.property_id
       JOIN tenants t ON t.id = b.tenant_id
       WHERE b.id = ?`,
    )
    .get(billId) as BillContext | undefined;
  return row ?? null;
}

type SubmissionContext = {
  amount_paisa: number;
  rejection_reason: string | null;
  method: string;
  month: string;
  total_paisa: number;
  paid_paisa: number;
  due_date: string;
  property_name: string;
};

function submissionContext(db: Db, submissionId: string | null): SubmissionContext | null {
  if (!submissionId) return null;
  const row = db
    .prepare(
      `SELECT ps.amount_paisa, ps.rejection_reason, ps.method,
              b.month, b.total_paisa, b.paid_paisa, b.due_date, p.name AS property_name
       FROM payment_submissions ps
       JOIN bills b ON b.id = ps.bill_id
       JOIN properties p ON p.id = b.property_id
       WHERE ps.id = ?`,
    )
    .get(submissionId) as SubmissionContext | undefined;
  return row ?? null;
}

type PaymentContext = {
  amount_paisa: number;
  method: string;
  receipt_no: string | null;
  month: string;
  total_paisa: number;
  paid_paisa: number;
  due_date: string;
  property_name: string;
};

function paymentContext(db: Db, paymentId: string | null): PaymentContext | null {
  if (!paymentId) return null;
  const row = db
    .prepare(
      `SELECT pay.amount_paisa, pay.method, pay.receipt_no,
              b.month, b.total_paisa, b.paid_paisa, b.due_date, p.name AS property_name
       FROM payments pay
       JOIN bills b ON b.id = pay.bill_id
       JOIN properties p ON p.id = b.property_id
       WHERE pay.id = ?`,
    )
    .get(paymentId) as PaymentContext | undefined;
  return row ?? null;
}

/**
 * Render a stored notification in the tenant's language.
 *
 * Notification rows are written once in English so email/SMS delivery and the
 * landlord experience stay stable. For the tenant portal we rebuild the text
 * from the type plus structured metadata, falling back to the referenced bill
 * or submission. English returns the stored row unchanged.
 */
function localizeNotification(
  db: Db,
  row: NotificationRow,
  locale: Locale,
): { title: string; message: string } | null {
  const meta = parseMeta(row.metadata);
  const billId = metaString(meta, "billId");
  const metaMonth = metaString(meta, "month");
  const metaAmount = metaNumber(meta, "amountPaisa");
  const metaProperty = metaString(meta, "propertyName");
  const metaDue = metaString(meta, "dueDate");
  const metaReason = metaString(meta, "reason");
  const bill = billContext(db, billId);

  switch (row.type) {
    case "bill_published": {
      const month = metaMonth ?? bill?.month;
      const amount = metaAmount ?? bill?.total_paisa;
      const property = metaProperty ?? bill?.property_name;
      const due = metaDue ?? bill?.due_date;
      if (!month || amount === undefined || amount === null || !property || !due) return null;
      const monthText = monthLabelFor(month, locale);
      return {
        title: t(locale, "notif.billPublished.title", { month: monthText }),
        message: t(locale, "notif.billPublished.message", {
          month: monthText,
          property,
          amount: formatBDTFor(amount, locale),
          dueDate: formatDateFor(due, locale),
        }),
      };
    }

    case "payment_approved": {
      const submission = submissionContext(db, metaString(meta, "submissionId"));
      const month = metaMonth ?? submission?.month ?? bill?.month;
      const amount = submission?.amount_paisa ?? metaAmount ?? amountFromMessage(row.message);
      if (!month || amount === null) return null;
      return {
        title: t(locale, "notif.paymentApproved.title"),
        message: t(locale, "notif.paymentApproved.message", {
          amount: formatBDTFor(amount, locale),
          month: monthLabelFor(month, locale),
        }),
      };
    }

    case "payment_rejected": {
      const submission = submissionContext(db, metaString(meta, "submissionId"));
      const month = metaMonth ?? submission?.month ?? bill?.month;
      if (!month) return null;
      const reason =
        metaReason ?? submission?.rejection_reason ?? reasonFromMessage(row.message) ?? t(locale, "notif.reasonNotProvided");
      return {
        title: t(locale, "notif.paymentRejected.title"),
        message: t(locale, "notif.paymentRejected.message", {
          month: monthLabelFor(month, locale),
          reason,
        }),
      };
    }

    case "payment_recorded": {
      const payment = paymentContext(db, metaString(meta, "paymentId"));
      const month = metaMonth ?? payment?.month ?? bill?.month;
      const amount = payment?.amount_paisa ?? metaAmount;
      const method = payment?.method ?? metaString(meta, "method") ?? "other";
      const receiptNo = payment?.receipt_no ?? metaString(meta, "receiptNo");
      const property = metaProperty ?? payment?.property_name ?? bill?.property_name;
      if (!month || amount === null || amount === undefined || !property || !receiptNo) return null;
      return {
        title: t(locale, "notif.paymentRecorded.title"),
        message: t(locale, "notif.paymentRecorded.message", {
          amount: formatBDTFor(amount, locale),
          method: methodLabel(locale, method),
          month: monthLabelFor(month, locale),
          property,
          receiptNo,
        }),
      };
    }

    case "payment_reminder":
    case "due_soon":
    case "overdue": {
      const month = metaMonth ?? bill?.month;
      const amount = bill ? Math.max(0, bill.total_paisa - bill.paid_paisa) : metaAmount;
      const property = metaProperty ?? bill?.property_name;
      const due = metaDue ?? bill?.due_date;
      if (!month || amount === null || amount === undefined || !property || !due) return null;
      const monthText = monthLabelFor(month, locale);
      if (row.type === "payment_reminder") {
        return {
          title: t(locale, "notif.paymentReminder.title"),
          message: t(locale, "notif.paymentReminder.message", {
            month: monthText,
            amount: formatBDTFor(amount, locale),
            property,
            dueDate: formatDateFor(due, locale),
          }),
        };
      }
      if (row.type === "due_soon") {
        return {
          title: t(locale, "notif.dueSoon.title"),
          message: t(locale, "notif.dueSoon.message", {
            month: monthText,
            amount: formatBDTFor(amount, locale),
            dueDate: formatDateFor(due, locale),
          }),
        };
      }
      return {
        title: t(locale, "notif.overdue.title"),
        message: t(locale, "notif.overdue.message", {
          month: monthText,
          amount: formatBDTFor(amount, locale),
          property,
        }),
      };
    }

    default:
      return null;
  }
}

export function listNotifications(
  db: Db,
  userId: string,
  limit = 50,
  locale: Locale = "en",
): NotificationRow[] {
  const rows = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, limit) as NotificationRow[];
  if (locale === "en") return rows;
  return rows.map((row) => {
    const localized = localizeNotification(db, row, locale);
    return localized ? { ...row, ...localized } : row;
  });
}

export function markNotificationRead(db: Db, userId: string, notificationId: string): void {
  db.prepare(
    "UPDATE notifications SET read_at = COALESCE(read_at, strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE id = ? AND user_id = ?",
  ).run(notificationId, userId);
}

export function markAllNotificationsRead(db: Db, userId: string): void {
  db.prepare(
    "UPDATE notifications SET read_at = COALESCE(read_at, strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE user_id = ? AND read_at IS NULL",
  ).run(userId);
}
