import type { Db } from "@/lib/db";
import { monthLabel, addMonths, todayDhaka, formatDate, daysBetween } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import { notify, templateFor } from "@/lib/services/notifications";
import type { TemplateKey } from "@/lib/constants";
import {
  generateBillsForProperty,
  getSettings,
  publishBillsForProperty,
  recalculateBillStatus,
} from "@/lib/services/billing";

type ReminderBill = {
  id: string;
  month: string;
  due_date: string;
  total_paisa: number;
  paid_paisa: number;
  pending_paisa: number;
  tenant_id: string;
  tenant_name: string;
  tenant_user_id: string | null;
  property_id: string;
  property_name: string;
  landlord_id: string;
  landlord_user_id: string;
};

function reminderBills(db: Db): ReminderBill[] {
  return db
    .prepare(
      `SELECT b.id, b.month, b.due_date, b.total_paisa, b.paid_paisa,
              (SELECT COALESCE(SUM(amount_paisa),0) FROM payment_submissions ps WHERE ps.bill_id = b.id AND ps.status='pending') AS pending_paisa,
              t.id AS tenant_id, t.full_name AS tenant_name, t.user_id AS tenant_user_id,
              p.id AS property_id, p.name AS property_name, l.id AS landlord_id, l.user_id AS landlord_user_id
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       JOIN landlords l ON l.id = b.landlord_id
       WHERE b.published_at IS NOT NULL AND b.total_paisa > b.paid_paisa`,
    )
    .all() as ReminderBill[];
}

function templateVars(bill: ReminderBill, reason = "") {
  return {
    tenant_name: bill.tenant_name,
    month: monthLabel(bill.month),
    property: bill.property_name,
    amount: formatBDT(bill.total_paisa - bill.paid_paisa),
    due_date: formatDate(bill.due_date),
    reason,
  };
}

async function sendBillNotification(
  db: Db,
  bill: ReminderBill,
  key: TemplateKey,
  dedupeKey: string,
  title: string,
  reason = "",
): Promise<boolean> {
  if (!bill.tenant_user_id) return false;
  const message = templateFor(db, bill.landlord_id, key, templateVars(bill, reason));
  const result = await notify(db, {
    userId: bill.tenant_user_id,
    type: key,
    title,
    message,
    link: `/portal/bills/${bill.id}`,
    dedupeKey,
    metadata: {
      billId: bill.id,
      month: bill.month,
      amountPaisa: Math.max(0, bill.total_paisa - bill.paid_paisa),
      propertyName: bill.property_name,
      dueDate: bill.due_date,
    },
    subject: title,
  });
  return !result.duplicate;
}

/** Flip unpaid published bills to overdue once their due date has passed. */
export function refreshOverdueStatuses(db: Db, today = todayDhaka()): number {
  const rows = db
    .prepare(
      `SELECT id FROM bills
       WHERE published_at IS NOT NULL AND total_paisa > paid_paisa AND due_date < ?
         AND status IN ('unpaid','partially_paid')`,
    )
    .all(today) as { id: string }[];
  for (const row of rows) recalculateBillStatus(db, row.id);
  return rows.length;
}

export type ReminderRunResult = {
  today: string;
  monthly: number;
  dueSoon: number;
  overdue: number;
  skippedNoAccount: number;
  errors: string[];
};

/** Daily reminder job. Idempotent via notification dedupe keys. */
export async function runReminders(db: Db, today = todayDhaka()): Promise<ReminderRunResult> {
  refreshOverdueStatuses(db, today);
  const result: ReminderRunResult = {
    today,
    monthly: 0,
    dueSoon: 0,
    overdue: 0,
    skippedNoAccount: 0,
    errors: [],
  };
  const bills = reminderBills(db);
  const settingsCache = new Map<string, ReturnType<typeof getSettings>>();

  for (const bill of bills) {
    try {
      const outstanding = bill.total_paisa - bill.paid_paisa;
      if (outstanding <= 0) continue;
      if (!bill.tenant_user_id) {
        result.skippedNoAccount += 1;
        continue;
      }
      let settings = settingsCache.get(bill.landlord_id);
      if (!settings) {
        settings = getSettings(db, bill.landlord_id);
        settingsCache.set(bill.landlord_id, settings);
      }

      const currentMonth = today.slice(0, 7);
      const isFirstOfMonth = today.endsWith("-01");

      // 1st-of-month rent reminder for the current billing month.
      if (isFirstOfMonth && bill.month === currentMonth) {
        if (await sendBillNotification(db, bill, "payment_reminder", `reminder:monthly:${bill.id}`, "Monthly payment reminder")) {
          result.monthly += 1;
        }
      }

      // Upcoming due-date reminder.
      const daysToDue = daysBetween(today, bill.due_date);
      if (daysToDue === settings.reminder_days_before && bill.pending_paisa === 0) {
        if (await sendBillNotification(db, bill, "due_soon", `reminder:due_soon:${bill.id}`, "Payment due soon")) {
          result.dueSoon += 1;
        }
      }

      // Overdue reminder, at most once per week per bill.
      if (bill.due_date < today && bill.pending_paisa === 0) {
        const week = isoWeek(today);
        if (
          await sendBillNotification(
            db,
            bill,
            "overdue",
            `reminder:overdue:${bill.id}:${week}`,
            "Payment overdue",
          )
        ) {
          result.overdue += 1;
        }
      }
    } catch (error) {
      result.errors.push(error instanceof Error ? error.message : "Unknown reminder error");
    }
  }

  logActivity(db, {
    action: "reminders.run",
    entityType: "system",
    metadata: result as unknown as Record<string, unknown>,
  });
  return result;
}

/** Manually send a reminder from the landlord UI. */
export async function sendManualReminder(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    billId: string;
    template: TemplateKey;
    ip?: string | null;
  },
): Promise<{ sent: boolean; message: string }> {
  const bill = db
    .prepare(
      `SELECT b.id, b.month, b.due_date, b.total_paisa, b.paid_paisa,
        (SELECT COALESCE(SUM(amount_paisa),0) FROM payment_submissions ps WHERE ps.bill_id=b.id AND ps.status='pending') AS pending_paisa,
        t.id AS tenant_id, t.full_name AS tenant_name, t.user_id AS tenant_user_id,
        p.id AS property_id, p.name AS property_name, l.id AS landlord_id, l.user_id AS landlord_user_id
       FROM bills b JOIN tenants t ON t.id=b.tenant_id JOIN properties p ON p.id=b.property_id JOIN landlords l ON l.id=b.landlord_id
       WHERE b.id = ? AND b.landlord_id = ?`,
    )
    .get(input.billId, input.landlordId) as ReminderBill | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);
  if (!bill.tenant_user_id) {
    throw new ApiError("This tenant has not activated a portal account. Send an invitation first.", 409);
  }
  const title =
    input.template === "overdue"
      ? "Payment overdue"
      : input.template === "due_soon"
        ? "Payment due soon"
        : "Payment reminder";
  const dedupe = `manual:${input.template}:${bill.id}:${Date.now()}`;
  const sent = await sendBillNotification(db, bill, input.template, dedupe, title);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "reminder.sent",
    entityType: "bill",
    entityId: bill.id,
    metadata: { template: input.template, dedupe },
    ip: input.ip,
  });
  return { sent, message: templateFor(db, input.landlordId, input.template, templateVars(bill)) };
}

export type MonthlyJobResult = {
  month: string;
  landlords: number;
  propertiesProcessed: number;
  billsCreated: number;
  billsPublished: number;
  errors: Array<{ propertyId: string; propertyName: string; error: string }>;
};

/** Monthly draft-bill generation job for every landlord with auto-generation enabled. */
export async function runMonthlyBillGeneration(
  db: Db,
  month = todayDhaka().slice(0, 7),
): Promise<MonthlyJobResult> {
  const landlords = db
    .prepare(
      `SELECT l.id, l.user_id, ls.auto_generate_bills, ls.auto_publish_bills
       FROM landlords l JOIN landlord_settings ls ON ls.landlord_id = l.id
       WHERE ls.auto_generate_bills = 1`,
    )
    .all() as { id: string; user_id: string; auto_generate_bills: number; auto_publish_bills: number }[];

  const result: MonthlyJobResult = {
    month,
    landlords: landlords.length,
    propertiesProcessed: 0,
    billsCreated: 0,
    billsPublished: 0,
    errors: [],
  };

  for (const landlord of landlords) {
    const properties = db
      .prepare("SELECT id, name FROM properties WHERE landlord_id = ? AND archived = 0")
      .all(landlord.id) as { id: string; name: string }[];
    for (const property of properties) {
      try {
        const generated = await generateBillsForProperty(db, {
          landlordId: landlord.id,
          actorUserId: landlord.user_id,
          propertyId: property.id,
          month,
        });
        result.propertiesProcessed += 1;
        result.billsCreated += generated.created;
        if (landlord.auto_publish_bills === 1) {
          const published = await publishBillsForProperty(db, {
            landlordId: landlord.id,
            actorUserId: landlord.user_id,
            propertyId: property.id,
            month,
          });
          result.billsPublished += published.published;
        }
      } catch (error) {
        result.errors.push({
          propertyId: property.id,
          propertyName: property.name,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }

  logActivity(db, {
    action: "cron.monthly_bills",
    entityType: "system",
    metadata: result as unknown as Record<string, unknown>,
  });
  return result;
}

export function nextMonthLabel(month = todayDhaka().slice(0, 7)): string {
  return monthLabel(addMonths(month, 1));
}

/** ISO-8601 week key, e.g. 2026-W48. */
export function isoWeek(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
