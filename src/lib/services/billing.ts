import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { calculateBills, BillingError, type BillTenantInput, type ExpenseInput } from "@/lib/billing/engine";
import type { Bill, BillStatus, ExpenseCategory } from "@/lib/constants";
import { dueDateForMonth, monthEnd, monthLabel, todayDhaka } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import { notify, templateFor } from "@/lib/services/notifications";

type PropertyRow = { id: string; landlord_id: string; name: string };

type EligibleRow = {
  id: string;
  full_name: string;
  monthly_rent_paisa: number;
  room_id: string | null;
  room_name: string | null;
};

type ExpenseRow = {
  id: string;
  category: ExpenseCategory;
  label: string | null;
  amount_paisa: number;
  allocation_method: "equal" | "custom";
};

export function getSettings(db: Db, landlordId: string) {
  const row = db
    .prepare(
      `SELECT landlord_id, due_day, reminder_days_before, auto_generate_bills, auto_publish_bills,
              email_enabled, sms_enabled, whatsapp_enabled, templates_json
       FROM landlord_settings WHERE landlord_id = ?`,
    )
    .get(landlordId) as
    | {
        landlord_id: string;
        due_day: number;
        reminder_days_before: number;
        auto_generate_bills: number;
        auto_publish_bills: number;
        email_enabled: number;
        sms_enabled: number;
        whatsapp_enabled: number;
        templates_json: string;
      }
    | undefined;
  if (row) return row;
  db.prepare("INSERT INTO landlord_settings (landlord_id) VALUES (?)").run(landlordId);
  return getSettings(db, landlordId);
}

export function getPropertyForLandlord(db: Db, landlordId: string, propertyId: string): PropertyRow {
  const property = db
    .prepare("SELECT id, landlord_id, name FROM properties WHERE id = ? AND landlord_id = ?")
    .get(propertyId, landlordId) as PropertyRow | undefined;
  if (!property) throw new ApiError("Property not found", 404);
  return property;
}

export function eligibleTenants(db: Db, propertyId: string, month: string): BillTenantInput[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.full_name, t.monthly_rent_paisa, a.room_id, r.name AS room_name
       FROM tenants t
       JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       JOIN rooms r ON r.id = a.room_id
       WHERE r.property_id = ?
         AND t.status = 'active'
         AND t.move_in_date <= ?
         AND a.start_date <= ?
       ORDER BY t.full_name`,
    )
    .all(propertyId, monthEnd(month), monthEnd(month)) as EligibleRow[];
  return rows.map((r) => ({
    id: r.id,
    name: r.full_name,
    roomId: r.room_id,
    roomName: r.room_name,
    rentPaisa: r.monthly_rent_paisa,
  }));
}

function expensesForBilling(db: Db, propertyId: string, month: string): ExpenseInput[] {
  const expenses = db
    .prepare(
      `SELECT id, category, label, amount_paisa, allocation_method
       FROM monthly_expenses WHERE property_id = ? AND month = ? ORDER BY created_at`,
    )
    .all(propertyId, month) as ExpenseRow[];
  return expenses.map((e) => {
    const allocations =
      e.allocation_method === "custom"
        ? (db
            .prepare("SELECT tenant_id, amount_paisa FROM expense_allocations WHERE expense_id = ?")
            .all(e.id) as { tenant_id: string; amount_paisa: number }[])
        : [];
    return {
      id: e.id,
      category: e.category,
      label: e.label || e.category,
      amountPaisa: e.amount_paisa,
      allocationMethod: e.allocation_method,
      customAllocations: allocations.map((a) => ({ tenantId: a.tenant_id, amountPaisa: a.amount_paisa })),
    };
  });
}

export function previousDues(
  db: Db,
  landlordId: string,
  tenantIds: string[],
  beforeMonth: string,
): Record<string, number> {
  if (tenantIds.length === 0) return {};
  const placeholders = tenantIds.map(() => "?").join(",");
  const rows = db
    .prepare(
      `SELECT tenant_id, SUM(CASE WHEN total_paisa > paid_paisa THEN total_paisa - paid_paisa ELSE 0 END) AS due
       FROM bills
       WHERE landlord_id = ? AND month < ? AND published_at IS NOT NULL AND tenant_id IN (${placeholders})
       GROUP BY tenant_id`,
    )
    .all(landlordId, beforeMonth, ...tenantIds) as { tenant_id: string; due: number }[];
  return Object.fromEntries(rows.map((r) => [r.tenant_id, r.due]));
}

export type GenerateResult = {
  propertyId: string;
  propertyName: string;
  month: string;
  created: number;
  skipped: number;
  totalPaisa: number;
  billIds: string[];
};

export async function generateBillsForProperty(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    propertyId: string;
    month: string;
    regenerateDrafts?: boolean;
    ip?: string | null;
    notifyLandlord?: boolean;
  },
): Promise<GenerateResult> {
  const property = getPropertyForLandlord(db, input.landlordId, input.propertyId);
  const settings = getSettings(db, input.landlordId);
  const tenants = eligibleTenants(db, input.propertyId, input.month);
  if (tenants.length === 0) {
    throw new ApiError("No active tenants with room assignments are eligible for this month", 400);
  }

  const expenses = expensesForBilling(db, input.propertyId, input.month);
  const dues = previousDues(db, input.landlordId, tenants.map((t) => t.id), input.month);

  let calculation;
  try {
    calculation = calculateBills({
      month: input.month,
      tenants,
      expenses,
      previousDueByTenant: dues,
    });
  } catch (error) {
    if (error instanceof BillingError) throw new ApiError(error.message, 400);
    throw error;
  }

  const dueDate = dueDateForMonth(input.month, settings.due_day);
  const now = new Date().toISOString();
  const billIds: string[] = [];
  let skipped = 0;
  let totalPaisa = 0;

  const tx = db.transaction(() => {
    if (input.regenerateDrafts) {
      db.prepare(
        `DELETE FROM bills WHERE property_id = ? AND month = ? AND landlord_id = ? AND published_at IS NULL`,
      ).run(input.propertyId, input.month, input.landlordId);
    }

    for (const draft of calculation.tenants) {
      const existing = db
        .prepare("SELECT id FROM bills WHERE tenant_id = ? AND month = ?")
        .get(draft.tenant.id, input.month);
      if (existing) {
        skipped += 1;
        continue;
      }
      const billId = randomUUID();
      db.prepare(
        `INSERT INTO bills (
          id, landlord_id, property_id, tenant_id, room_id, month,
          rent_paisa, electricity_paisa, gas_paisa, water_paisa, wifi_paisa, maid_paisa, other_paisa,
          previous_due_paisa, total_paisa, paid_paisa, status, due_date, calculation_snapshot
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'draft', ?, ?)`,
      ).run(
        billId,
        input.landlordId,
        input.propertyId,
        draft.tenant.id,
        draft.tenant.roomId,
        input.month,
        draft.rentPaisa,
        draft.categoryTotals.electricity,
        draft.categoryTotals.gas,
        draft.categoryTotals.water,
        draft.categoryTotals.wifi,
        draft.categoryTotals.maid,
        draft.categoryTotals.other,
        draft.previousDuePaisa,
        draft.totalPaisa,
        dueDate,
        JSON.stringify({
          ...calculation.snapshot,
          propertyId: input.propertyId,
          propertyName: property.name,
          tenantId: draft.tenant.id,
          tenantName: draft.tenant.name,
          roomName: draft.tenant.roomName,
        }),
      );
      const insertItem = db.prepare(
        `INSERT INTO bill_items (id, bill_id, category, label, amount_paisa, allocation_method, calculation_note, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const item of draft.items) {
        insertItem.run(
          randomUUID(),
          billId,
          item.category,
          item.label,
          item.amountPaisa,
          item.allocationMethod,
          item.calculationNote,
          item.sortOrder,
        );
      }
      billIds.push(billId);
      totalPaisa += draft.totalPaisa;
    }

    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "bills.generated",
      entityType: "property",
      entityId: input.propertyId,
      metadata: {
        month: input.month,
        created: billIds.length,
        skipped,
        totalPaisa,
        generatedAt: now,
      },
      ip: input.ip,
    });
  });
  tx();

  if (billIds.length > 0 && input.notifyLandlord !== false) {
    await notify(db, {
      userId: input.actorUserId,
      type: "bills_generated",
      title: `${billIds.length} draft bill${billIds.length === 1 ? "" : "s"} generated`,
      message: `${property.name} · ${monthLabel(input.month)} · ${formatBDT(totalPaisa)} total. Review and publish when ready.`,
      link: `/dashboard/bills?month=${input.month}&property=${input.propertyId}`,
      dedupeKey: `bills_generated:${input.propertyId}:${input.month}:${billIds.length}`,
      metadata: { propertyId: input.propertyId, month: input.month },
    });
  }

  return {
    propertyId: input.propertyId,
    propertyName: property.name,
    month: input.month,
    created: billIds.length,
    skipped,
    totalPaisa,
    billIds,
  };
}

export function computeBillStatus(bill: {
  total_paisa: number;
  paid_paisa: number;
  due_date: string;
  published_at: string | null;
  pending_paisa: number;
}, today = todayDhaka()): BillStatus {
  if (!bill.published_at) return "draft";
  if (bill.paid_paisa >= bill.total_paisa) return "paid";
  if (bill.pending_paisa > 0) return "pending_verification";
  if (bill.paid_paisa > 0) return "partially_paid";
  if (bill.due_date < today) return "overdue";
  return "unpaid";
}

export function recalculateBillStatus(db: Db, billId: string): BillStatus {
  const bill = db
    .prepare(
      `SELECT id, total_paisa, due_date, published_at, status,
        (SELECT COALESCE(SUM(amount_paisa), 0) FROM payments WHERE bill_id = bills.id) AS paid,
        (SELECT COALESCE(SUM(amount_paisa), 0) FROM payment_submissions WHERE bill_id = bills.id AND status = 'pending') AS pending
       FROM bills WHERE id = ?`,
    )
    .get(billId) as
    | {
        id: string;
        total_paisa: number;
        due_date: string;
        published_at: string | null;
        status: BillStatus;
        paid: number;
        pending: number;
      }
    | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);

  const status = computeBillStatus({
    total_paisa: bill.total_paisa,
    paid_paisa: bill.paid,
    due_date: bill.due_date,
    published_at: bill.published_at,
    pending_paisa: bill.pending,
  });
  db.prepare(
    "UPDATE bills SET paid_paisa = ?, status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(bill.paid, status, billId);
  return status;
}

export async function publishBill(
  db: Db,
  input: { landlordId: string; actorUserId: string; billId: string; ip?: string | null },
): Promise<{ billId: string; status: BillStatus; tenantName: string }> {
  const bill = db
    .prepare(
      `SELECT b.*, t.full_name AS tenant_name, t.user_id AS tenant_user_id, p.name AS property_name
       FROM bills b
       JOIN tenants t ON t.id = b.tenant_id
       JOIN properties p ON p.id = b.property_id
       WHERE b.id = ? AND b.landlord_id = ?`,
    )
    .get(input.billId, input.landlordId) as
    | (Bill & { tenant_name: string; tenant_user_id: string | null; property_name: string })
    | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);
  if (bill.published_at) throw new ApiError("This bill has already been published", 409);
  if (bill.status !== "draft") throw new ApiError("Only draft bills can be published", 409);

  const status: BillStatus = bill.due_date < todayDhaka() ? "overdue" : "unpaid";
  db.prepare(
    `UPDATE bills SET published_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), status = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
  ).run(status, bill.id);

  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "bill.published",
    entityType: "bill",
    entityId: bill.id,
    metadata: { month: bill.month, totalPaisa: bill.total_paisa, tenantId: bill.tenant_id },
    ip: input.ip,
  });

  if (bill.tenant_user_id) {
    const message = templateFor(db, input.landlordId, "bill_published", {
      tenant_name: bill.tenant_name,
      month: monthLabel(bill.month),
      property: bill.property_name,
      amount: formatBDT(bill.total_paisa),
      due_date: bill.due_date,
    });
    await notify(db, {
      userId: bill.tenant_user_id,
      type: "bill_published",
      title: `${monthLabel(bill.month)} bill published`,
      message,
      link: `/portal/bills/${bill.id}`,
      dedupeKey: `bill_published:${bill.id}`,
      metadata: {
        billId: bill.id,
        month: bill.month,
        amountPaisa: bill.total_paisa,
        propertyName: bill.property_name,
        dueDate: bill.due_date,
      },
      subject: `Your ${monthLabel(bill.month)} bill from ${bill.property_name}`,
    });
  }

  return { billId: bill.id, status, tenantName: bill.tenant_name };
}

export async function publishBillsForProperty(
  db: Db,
  input: { landlordId: string; actorUserId: string; propertyId: string; month: string; ip?: string | null },
): Promise<{ published: number; billIds: string[] }> {
  getPropertyForLandlord(db, input.landlordId, input.propertyId);
  const drafts = db
    .prepare(
      `SELECT id FROM bills WHERE landlord_id = ? AND property_id = ? AND month = ? AND status = 'draft' AND published_at IS NULL`,
    )
    .all(input.landlordId, input.propertyId, input.month) as { id: string }[];
  for (const draft of drafts) {
    await publishBill(db, { ...input, billId: draft.id });
  }
  return { published: drafts.length, billIds: drafts.map((d) => d.id) };
}

export function deleteDraftBill(db: Db, landlordId: string, billId: string): void {
  const bill = db
    .prepare("SELECT id, status, landlord_id FROM bills WHERE id = ? AND landlord_id = ?")
    .get(billId, landlordId) as { id: string; status: BillStatus; landlord_id: string } | undefined;
  if (!bill) throw new ApiError("Bill not found", 404);
  if (bill.status !== "draft") throw new ApiError("Published bills cannot be deleted", 409);
  db.prepare("DELETE FROM bills WHERE id = ?").run(billId);
}
