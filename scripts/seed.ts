/**
 * Seed RentEase BD with a realistic demo landlord, property, tenants, bills,
 * payments and notifications.
 *
 *   npm run db:seed
 *
 * The script is idempotent: it removes the previous demo dataset (matched by
 * the demo email addresses) before inserting fresh rows. Non-demo data is
 * never touched.
 */
import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { createDatabase, databasePath } from "@/lib/db";
import { SCHEMA_SQL } from "@/lib/db/schema";
import { calculateBills, type BillTenantInput, type ExpenseInput } from "@/lib/billing/engine";
import { hashPassword } from "@/lib/auth/password";
import { addMonths, currentMonth, dueDateForMonth, monthLabel, todayDhaka } from "@/lib/dates";
import { DEFAULT_TEMPLATES, type ExpenseCategory } from "@/lib/constants";
import { formatBDT } from "@/lib/money";

const LANDLORD_EMAIL = "demo@rentease.bd";
const LANDLORD_PASSWORD = "Demo1234!";
const TENANT_PASSWORD = "Tenant1234!";
const DUE_DAY = 10;

type TenantSeed = {
  key: string;
  name: string;
  email: string;
  phone: string;
  rentPaisa: number;
  room: string;
};

const TENANT_SEEDS: TenantSeed[] = [
  { key: "rahim", name: "Rahim Uddin", email: "rahim@example.com", phone: "+8801711000001", rentPaisa: 500_000, room: "101" },
  { key: "karim", name: "Karim Hossain", email: "karim@example.com", phone: "+8801711000002", rentPaisa: 500_000, room: "101" },
  { key: "hasan", name: "Hasan Mahmud", email: "hasan@example.com", phone: "+8801711000003", rentPaisa: 600_000, room: "102" },
  { key: "fahim", name: "Fahim Ahmed", email: "fahim@example.com", phone: "+8801711000004", rentPaisa: 600_000, room: "102" },
  { key: "nabil", name: "Nabil Islam", email: "nabil@example.com", phone: "+8801711000005", rentPaisa: 550_000, room: "103" },
];

const ROOM_SEEDS = [
  { name: "101", rentPaisa: 1_000_000, description: "Two-seat student room with attached bathroom" },
  { name: "102", rentPaisa: 1_200_000, description: "Two-seat student room with balcony" },
  { name: "103", rentPaisa: 550_000, description: "Single-seat room" },
];

const CURRENT_EXPENSES: Array<{ category: ExpenseCategory; label: string; amountPaisa: number }> = [
  { category: "electricity", label: "Electricity bill", amountPaisa: 400_000 },
  { category: "water", label: "Water bill", amountPaisa: 120_000 },
  { category: "wifi", label: "Wi-Fi bill", amountPaisa: 100_000 },
  { category: "maid", label: "Maid service", amountPaisa: 300_000 },
];

// Previous month electricity was slightly lower, which makes the carried
// forward demo balance a clean ৳3,800 for Karim.
const PREVIOUS_EXPENSES: Array<{ category: ExpenseCategory; label: string; amountPaisa: number }> = [
  { category: "electricity", label: "Electricity bill", amountPaisa: 380_000 },
  { category: "water", label: "Water bill", amountPaisa: 120_000 },
  { category: "wifi", label: "Wi-Fi bill", amountPaisa: 100_000 },
  { category: "maid", label: "Maid service", amountPaisa: 300_000 },
];

function uuid(): string {
  return randomUUID();
}

function ts(date: string, hour = 9, minute = 0): string {
  return `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000Z`;
}

function dateInMonth(month: string, day: number, notAfter: string): string {
  const candidate = `${month}-${String(day).padStart(2, "0")}`;
  return candidate > notAfter ? notAfter : candidate;
}

/** Remove only the demo dataset. Approved payments are immutable, so the
 *  triggers are temporarily dropped and restored from the canonical schema. */
function clearDemoData(db: Database.Database): void {
  const demoEmails = [LANDLORD_EMAIL, ...TENANT_SEEDS.map((t) => t.email)];
  const emailPlaceholders = demoEmails.map(() => "?").join(",");
  const users = db
    .prepare(`SELECT id FROM users WHERE email IN (${emailPlaceholders})`)
    .all(...demoEmails) as { id: string }[];
  const userIds = users.map((u) => u.id);
  const landlord = db
    .prepare("SELECT l.id FROM landlords l JOIN users u ON u.id = l.user_id WHERE u.email = ?")
    .get(LANDLORD_EMAIL) as { id: string } | undefined;

  db.exec("DROP TRIGGER IF EXISTS payments_immutable_update; DROP TRIGGER IF EXISTS payments_immutable_delete;");
  try {
    db.transaction(() => {
      if (landlord) {
        const lid = landlord.id;
        db.prepare("DELETE FROM payments WHERE bill_id IN (SELECT id FROM bills WHERE landlord_id = ?)").run(lid);
        db.prepare("DELETE FROM payment_submissions WHERE bill_id IN (SELECT id FROM bills WHERE landlord_id = ?)").run(lid);
        db.prepare("DELETE FROM bill_items WHERE bill_id IN (SELECT id FROM bills WHERE landlord_id = ?)").run(lid);
        db.prepare("DELETE FROM bills WHERE landlord_id = ?").run(lid);
        db.prepare(
          `DELETE FROM expense_allocations WHERE expense_id IN (
             SELECT id FROM monthly_expenses WHERE property_id IN (
               SELECT id FROM properties WHERE landlord_id = ?))`,
        ).run(lid);
        db.prepare(
          "DELETE FROM monthly_expenses WHERE property_id IN (SELECT id FROM properties WHERE landlord_id = ?)",
        ).run(lid);
        db.prepare("DELETE FROM invitations WHERE landlord_id = ?").run(lid);
        db.prepare(
          "DELETE FROM tenant_assignments WHERE tenant_id IN (SELECT id FROM tenants WHERE landlord_id = ?)",
        ).run(lid);
        db.prepare("DELETE FROM tenants WHERE landlord_id = ?").run(lid);
        db.prepare("DELETE FROM rooms WHERE property_id IN (SELECT id FROM properties WHERE landlord_id = ?)").run(lid);
        db.prepare("DELETE FROM properties WHERE landlord_id = ?").run(lid);
        db.prepare("DELETE FROM activity_logs WHERE landlord_id = ?").run(lid);
        db.prepare("DELETE FROM landlord_settings WHERE landlord_id = ?").run(lid);
        db.prepare("DELETE FROM landlords WHERE id = ?").run(lid);
      }
      if (userIds.length > 0) {
        const placeholders = userIds.map(() => "?").join(",");
        db.prepare(`DELETE FROM notifications WHERE user_id IN (${placeholders})`).run(...userIds);
        db.prepare(`DELETE FROM activity_logs WHERE actor_user_id IN (${placeholders})`).run(...userIds);
        db.prepare(`DELETE FROM users WHERE id IN (${placeholders})`).run(...userIds);
      }
    })();
  } finally {
    db.exec(SCHEMA_SQL);
  }
}

type InsertedBill = {
  id: string;
  tenantKey: string;
  tenantId: string;
  month: string;
  totalPaisa: number;
  paidPaisa: number;
  pendingPaisa: number;
  dueDate: string;
  publishedAt: string;
  status: string;
};

function computeStatus(bill: InsertedBill, today: string): string {
  if (!bill.publishedAt) return "draft";
  if (bill.paidPaisa >= bill.totalPaisa) return "paid";
  if (bill.pendingPaisa > 0) return "pending_verification";
  if (bill.paidPaisa > 0) return "partially_paid";
  if (bill.dueDate < today) return "overdue";
  return "unpaid";
}

function refreshBill(db: Database.Database, bill: InsertedBill, today: string): void {
  const status = computeStatus(bill, today);
  db.prepare("UPDATE bills SET paid_paisa = ?, status = ?, updated_at = ? WHERE id = ?").run(
    bill.paidPaisa,
    status,
    ts(today, 12),
    bill.id,
  );
  bill.status = status;
}

function insertExpenses(
  db: Database.Database,
  input: {
    propertyId: string;
    month: string;
    createdBy: string;
    createdAt: string;
    expenses: Array<{ category: ExpenseCategory; label: string; amountPaisa: number }>;
  },
): ExpenseInput[] {
  return input.expenses.map((expense) => {
    const id = uuid();
    db.prepare(
      `INSERT INTO monthly_expenses
         (id, property_id, month, category, label, amount_paisa, allocation_method, notes, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'equal', NULL, ?, ?, ?)`,
    ).run(
      id,
      input.propertyId,
      input.month,
      expense.category,
      expense.label,
      expense.amountPaisa,
      input.createdBy,
      input.createdAt,
      input.createdAt,
    );
    return {
      id,
      category: expense.category,
      label: expense.label,
      amountPaisa: expense.amountPaisa,
      allocationMethod: "equal",
      customAllocations: [],
    };
  });
}

function insertBillsForMonth(
  db: Database.Database,
  input: {
    landlordId: string;
    propertyId: string;
    propertyName: string;
    month: string;
    tenants: BillTenantInput[];
    expenses: ExpenseInput[];
    previousDueByTenant: Record<string, number>;
    dueDate: string;
    publishedAt: string;
    today: string;
    keyByTenantId: Map<string, string>;
  },
): Map<string, InsertedBill> {
  const calculation = calculateBills({
    month: input.month,
    tenants: input.tenants,
    expenses: input.expenses,
    previousDueByTenant: input.previousDueByTenant,
    generatedAt: input.publishedAt,
  });

  const result = new Map<string, InsertedBill>();
  for (const draft of calculation.tenants) {
    const billId = uuid();
    const tenantKey = input.keyByTenantId.get(draft.tenant.id);
    if (!tenantKey) throw new Error(`Missing tenant key for ${draft.tenant.id}`);
    const initialStatus = input.dueDate < input.today ? "overdue" : "unpaid";

    db.prepare(
      `INSERT INTO bills (
         id, landlord_id, property_id, tenant_id, room_id, month,
         rent_paisa, electricity_paisa, gas_paisa, water_paisa, wifi_paisa, maid_paisa, other_paisa,
         previous_due_paisa, total_paisa, paid_paisa, status, due_date, published_at,
         calculation_snapshot, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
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
      initialStatus,
      input.dueDate,
      input.publishedAt,
      JSON.stringify({
        ...calculation.snapshot,
        propertyId: input.propertyId,
        propertyName: input.propertyName,
        tenantId: draft.tenant.id,
        tenantName: draft.tenant.name,
        roomName: draft.tenant.roomName,
      }),
      input.publishedAt,
      input.publishedAt,
    );

    const insertItem = db.prepare(
      `INSERT INTO bill_items (id, bill_id, category, label, amount_paisa, allocation_method, calculation_note, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of draft.items) {
      insertItem.run(
        uuid(),
        billId,
        item.category,
        item.label,
        item.amountPaisa,
        item.allocationMethod,
        item.calculationNote,
        item.sortOrder,
        input.publishedAt,
      );
    }

    result.set(tenantKey, {
      id: billId,
      tenantKey,
      tenantId: draft.tenant.id,
      month: input.month,
      totalPaisa: draft.totalPaisa,
      paidPaisa: 0,
      pendingPaisa: 0,
      dueDate: input.dueDate,
      publishedAt: input.publishedAt,
      status: initialStatus,
    });
  }
  return result;
}

function recordApprovedPayment(
  db: Database.Database,
  input: {
    bill: InsertedBill;
    tenantId: string;
    landlordUserId: string;
    amountPaisa: number;
    method: string;
    transactionId: string;
    paidDate: string;
    submittedAt: string;
    approvedAt: string;
    today: string;
  },
): void {
  const submissionId = uuid();
  db.prepare(
    `INSERT INTO payment_submissions
       (id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date, screenshot_path,
        status, rejection_reason, reviewed_by_user_id, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'approved', NULL, ?, ?, ?, ?)`,
  ).run(
    submissionId,
    input.bill.id,
    input.tenantId,
    input.amountPaisa,
    input.method,
    input.transactionId,
    input.paidDate,
    input.landlordUserId,
    input.approvedAt,
    input.submittedAt,
    input.approvedAt,
  );

  db.prepare(
    `INSERT INTO payments
       (id, bill_id, submission_id, tenant_id, amount_paisa, method, transaction_id, paid_at, approved_by_user_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuid(),
    input.bill.id,
    submissionId,
    input.tenantId,
    input.amountPaisa,
    input.method,
    input.transactionId,
    input.paidDate,
    input.landlordUserId,
    input.approvedAt,
  );

  input.bill.paidPaisa += input.amountPaisa;
  refreshBill(db, input.bill, input.today);
}

function recordPendingSubmission(
  db: Database.Database,
  input: {
    bill: InsertedBill;
    tenantId: string;
    amountPaisa: number;
    method: string;
    transactionId: string;
    paidDate: string;
    submittedAt: string;
    today: string;
  },
): void {
  db.prepare(
    `INSERT INTO payment_submissions
       (id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date, screenshot_path,
        status, rejection_reason, reviewed_by_user_id, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'pending', NULL, NULL, NULL, ?, ?)`,
  ).run(
    uuid(),
    input.bill.id,
    input.tenantId,
    input.amountPaisa,
    input.method,
    input.transactionId,
    input.paidDate,
    input.submittedAt,
    input.submittedAt,
  );
  input.bill.pendingPaisa += input.amountPaisa;
  refreshBill(db, input.bill, input.today);
}

function recordRejectedSubmission(
  db: Database.Database,
  input: {
    bill: InsertedBill;
    tenantId: string;
    landlordUserId: string;
    amountPaisa: number;
    method: string;
    transactionId: string;
    paidDate: string;
    submittedAt: string;
    reviewedAt: string;
    reason: string;
    today: string;
  },
): void {
  db.prepare(
    `INSERT INTO payment_submissions
       (id, bill_id, tenant_id, amount_paisa, method, transaction_id, payment_date, screenshot_path,
        status, rejection_reason, reviewed_by_user_id, reviewed_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'rejected', ?, ?, ?, ?, ?)`,
  ).run(
    uuid(),
    input.bill.id,
    input.tenantId,
    input.amountPaisa,
    input.method,
    input.transactionId,
    input.paidDate,
    input.reason,
    input.landlordUserId,
    input.reviewedAt,
    input.submittedAt,
    input.reviewedAt,
  );
  refreshBill(db, input.bill, input.today);
}

function addNotification(
  db: Database.Database,
  input: {
    userId: string;
    type: string;
    title: string;
    message: string;
    link?: string;
    metadata?: Record<string, unknown>;
    dedupeKey: string;
    createdAt: string;
    readAt?: string;
  },
): void {
  db.prepare(
    `INSERT INTO notifications
       (id, user_id, type, title, message, link, metadata, dedupe_key, read_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuid(),
    input.userId,
    input.type,
    input.title,
    input.message,
    input.link ?? null,
    input.metadata ? JSON.stringify(input.metadata) : null,
    input.dedupeKey,
    input.readAt ?? null,
    input.createdAt,
  );
}

function addActivity(
  db: Database.Database,
  input: {
    landlordId: string;
    actorUserId: string;
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Record<string, unknown>;
    createdAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO activity_logs (id, actor_user_id, landlord_id, action, entity_type, entity_id, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    uuid(),
    input.actorUserId,
    input.landlordId,
    input.action,
    input.entityType,
    input.entityId ?? null,
    input.metadata ? JSON.stringify(input.metadata) : null,
    input.createdAt,
  );
}

function main(): void {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
    console.error(
      "Refusing to seed demo accounts in production. Re-run with `npm run db:seed -- --force` if this is intentional.",
    );
    process.exitCode = 1;
    return;
  }

  const today = todayDhaka();
  const month = currentMonth();
  const previousMonth = addMonths(month, -1);
  const currentDueDate = dueDateForMonth(month, DUE_DAY);
  const previousDueDate = dueDateForMonth(previousMonth, DUE_DAY);
  const currentDay = Number(today.slice(8, 10));
  const currentPublishedDate = `${month}-${String(Math.min(5, currentDay)).padStart(2, "0")}`;
  const previousPublishedDate = `${previousMonth}-05`;
  const currentPublishedAt = ts(currentPublishedDate, 9);
  const previousPublishedAt = ts(previousPublishedDate, 9);

  const db = createDatabase(databasePath());
  try {
    clearDemoData(db);

    const landlordUserId = uuid();
    const landlordId = uuid();
    const propertyId = uuid();
    const landlordHash = hashPassword(LANDLORD_PASSWORD);
    const tenantHash = hashPassword(TENANT_PASSWORD);
    const moveInDate = `${addMonths(month, -6)}-01`;

    db.transaction(() => {
      db.prepare(
        `INSERT INTO users (id, email, password_hash, name, phone, role, is_demo)
         VALUES (?, ?, ?, ?, ?, 'landlord', 1)`,
      ).run(landlordUserId, LANDLORD_EMAIL, landlordHash, "Rafiq Ahmed", "+8801700000000");

      db.prepare(
        `INSERT INTO landlords (id, user_id, business_name, phone, is_demo)
         VALUES (?, ?, ?, ?, 1)`,
      ).run(landlordId, landlordUserId, "Green View Properties", "+8801700000000");

      db.prepare(
        `INSERT INTO landlord_settings
           (landlord_id, due_day, reminder_days_before, auto_generate_bills, auto_publish_bills,
            email_enabled, sms_enabled, whatsapp_enabled, templates_json)
         VALUES (?, ?, 3, 1, 0, 1, 0, 0, ?)`,
      ).run(landlordId, DUE_DAY, JSON.stringify(DEFAULT_TEMPLATES));

      db.prepare(
        `INSERT INTO properties
           (id, landlord_id, name, address, floors, property_type, description, is_demo, archived)
         VALUES (?, ?, ?, ?, 3, 'student_mess', ?, 1, 0)`,
      ).run(
        propertyId,
        landlordId,
        "Green View Student Mess",
        "House 12, Road 5, Mohammadpur, Dhaka 1207",
        "A friendly student mess with three rooms, home-cooked meals and utilities included in the monthly split.",
      );

      const roomIds = new Map<string, string>();
      for (const room of ROOM_SEEDS) {
        const roomId = uuid();
        roomIds.set(room.name, roomId);
        db.prepare(
          `INSERT INTO rooms (id, property_id, name, monthly_rent_paisa, description)
           VALUES (?, ?, ?, ?, ?)`,
        ).run(roomId, propertyId, room.name, room.rentPaisa, room.description);
      }

      const tenantIdByKey = new Map<string, string>();
      const userIdByKey = new Map<string, string>();
      const keyByTenantId = new Map<string, string>();
      const tenantRows: BillTenantInput[] = [];

      for (const seed of TENANT_SEEDS) {
        const userId = uuid();
        const tenantId = uuid();
        const roomId = roomIds.get(seed.room);
        if (!roomId) throw new Error(`Unknown room ${seed.room}`);

        db.prepare(
          `INSERT INTO users (id, email, password_hash, name, phone, role, is_demo)
           VALUES (?, ?, ?, ?, ?, 'tenant', 1)`,
        ).run(userId, seed.email, tenantHash, seed.name, seed.phone);

        db.prepare(
          `INSERT INTO tenants
             (id, landlord_id, user_id, full_name, phone, email, monthly_rent_paisa, move_in_date, status, is_demo)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 1)`,
        ).run(tenantId, landlordId, userId, seed.name, seed.phone, seed.email, seed.rentPaisa, moveInDate);

        db.prepare(
          `INSERT INTO tenant_assignments (id, tenant_id, room_id, start_date, end_date, is_active)
           VALUES (?, ?, ?, ?, NULL, 1)`,
        ).run(uuid(), tenantId, roomId, moveInDate);

        tenantIdByKey.set(seed.key, tenantId);
        userIdByKey.set(seed.key, userId);
        keyByTenantId.set(tenantId, seed.key);
        tenantRows.push({
          id: tenantId,
          name: seed.name,
          roomId,
          roomName: seed.room,
          rentPaisa: seed.rentPaisa,
        });
      }

      // --- Previous month -------------------------------------------------
      const previousExpenseInputs = insertExpenses(db, {
        propertyId,
        month: previousMonth,
        createdBy: landlordUserId,
        createdAt: ts(dateInMonth(previousMonth, 2, today), 8),
        expenses: PREVIOUS_EXPENSES,
      });
      const previousBills = insertBillsForMonth(db, {
        landlordId,
        propertyId,
        propertyName: "Green View Student Mess",
        month: previousMonth,
        tenants: tenantRows,
        expenses: previousExpenseInputs,
        previousDueByTenant: {},
        dueDate: previousDueDate,
        publishedAt: previousPublishedAt,
        today,
        keyByTenantId,
      });

      const previousApproved: Array<{
        key: string;
        amountPaisa: number;
        method: string;
        transactionId: string;
        paidDay: number;
      }> = [
        { key: "rahim", amountPaisa: 680_000, method: "bkash", transactionId: "BKASH7Q2M4P", paidDay: 7 },
        { key: "karim", amountPaisa: 300_000, method: "nagad", transactionId: "NAGAD3R8T6K", paidDay: 9 },
        { key: "hasan", amountPaisa: 780_000, method: "bkash", transactionId: "BKASH5W9J1L", paidDay: 6 },
        { key: "fahim", amountPaisa: 780_000, method: "bkash", transactionId: "BKASH2N7V8C", paidDay: 8 },
        { key: "nabil", amountPaisa: 730_000, method: "nagad", transactionId: "NAGAD6B4X9D", paidDay: 10 },
      ];

      for (const payment of previousApproved) {
        const bill = previousBills.get(payment.key);
        const tenantId = tenantIdByKey.get(payment.key);
        if (!bill || !tenantId) throw new Error(`Missing previous bill for ${payment.key}`);
        const paidDate = `${previousMonth}-${String(payment.paidDay).padStart(2, "0")}`;
        recordApprovedPayment(db, {
          bill,
          tenantId,
          landlordUserId,
          amountPaisa: payment.amountPaisa,
          method: payment.method,
          transactionId: payment.transactionId,
          paidDate,
          submittedAt: ts(paidDate, 18),
          approvedAt: ts(paidDate, 20),
          today,
        });
      }

      // Carry forward any previous outstanding balance into the current bill.
      const previousDueByTenant: Record<string, number> = {};
      for (const [key, bill] of previousBills) {
        const tenantId = tenantIdByKey.get(key);
        if (tenantId) previousDueByTenant[tenantId] = Math.max(0, bill.totalPaisa - bill.paidPaisa);
      }

      // --- Current month --------------------------------------------------
      const currentExpenseInputs = insertExpenses(db, {
        propertyId,
        month,
        createdBy: landlordUserId,
        createdAt: ts(dateInMonth(month, 2, today), 8),
        expenses: CURRENT_EXPENSES,
      });
      const currentBills = insertBillsForMonth(db, {
        landlordId,
        propertyId,
        propertyName: "Green View Student Mess",
        month,
        tenants: tenantRows,
        expenses: currentExpenseInputs,
        previousDueByTenant,
        dueDate: currentDueDate,
        publishedAt: currentPublishedAt,
        today,
        keyByTenantId,
      });

      const rahimBill = currentBills.get("rahim");
      const karimBill = currentBills.get("karim");
      const fahimBill = currentBills.get("fahim");
      const nabilBill = currentBills.get("nabil");
      if (!rahimBill || !karimBill || !fahimBill || !nabilBill) {
        throw new Error("Current month bills were not created as expected");
      }

      // Rahim paid in full.
      recordApprovedPayment(db, {
        bill: rahimBill,
        tenantId: tenantIdByKey.get("rahim")!,
        landlordUserId,
        amountPaisa: 684_000,
        method: "bkash",
        transactionId: "BKASH9K2P5M",
        paidDate: dateInMonth(month, 7, today),
        submittedAt: ts(dateInMonth(month, 7, today), 18),
        approvedAt: ts(dateInMonth(month, 8, today), 10),
        today,
      });

      // Nabil paid partially.
      recordApprovedPayment(db, {
        bill: nabilBill,
        tenantId: tenantIdByKey.get("nabil")!,
        landlordUserId,
        amountPaisa: 400_000,
        method: "bkash",
        transactionId: "BKASH4T7R1N",
        paidDate: dateInMonth(month, 11, today),
        submittedAt: ts(dateInMonth(month, 11, today), 19),
        approvedAt: ts(dateInMonth(month, 12, today), 9),
        today,
      });

      // Karim submitted proof that is still waiting for verification.
      recordPendingSubmission(db, {
        bill: karimBill,
        tenantId: tenantIdByKey.get("karim")!,
        amountPaisa: 300_000,
        method: "bkash",
        transactionId: "BKASH8L3W6Q",
        paidDate: dateInMonth(month, 20, today),
        submittedAt: ts(dateInMonth(month, 20, today), 21),
        today,
      });

      // Fahim's proof was rejected — it must not count as paid.
      recordRejectedSubmission(db, {
        bill: fahimBill,
        tenantId: tenantIdByKey.get("fahim")!,
        landlordUserId,
        amountPaisa: 200_000,
        method: "nagad",
        transactionId: "NAGAD1C5H9Z",
        paidDate: dateInMonth(month, 13, today),
        submittedAt: ts(dateInMonth(month, 13, today), 20),
        reviewedAt: ts(dateInMonth(month, 14, today), 11),
        reason: "TrxID not found in the Nagad statement. Please check the transaction ID and submit again.",
        today,
      });

      // --- Notifications --------------------------------------------------
      const landlordUserIdForNotify = landlordUserId;
      addNotification(db, {
        userId: landlordUserIdForNotify,
        type: "payment_submitted",
        title: "New payment awaiting verification",
        message: `Karim Hossain submitted ${formatBDT(300_000)} via bKash (TrxID BKASH8L3W6Q) for ${monthLabel(month)} at Green View Student Mess.`,
        link: "/dashboard/payments?status=pending",
        metadata: { billId: karimBill.id, month },
        dedupeKey: `demo:payment_submitted:${karimBill.id}`,
        createdAt: ts(dateInMonth(month, 20, today), 21),
      });
      addNotification(db, {
        userId: landlordUserIdForNotify,
        type: "payment_rejected",
        title: "Payment proof rejected",
        message: `You rejected Fahim Ahmed's ${formatBDT(200_000)} submission for ${monthLabel(month)}. The tenant can resubmit.`,
        link: "/dashboard/payments?status=rejected",
        metadata: { billId: fahimBill.id, month },
        dedupeKey: `demo:payment_rejected:${fahimBill.id}`,
        createdAt: ts(dateInMonth(month, 14, today), 11),
        readAt: ts(dateInMonth(month, 14, today), 12),
      });
      addNotification(db, {
        userId: landlordUserIdForNotify,
        type: "bills_generated",
        title: "5 bills generated",
        message: `Green View Student Mess · ${monthLabel(month)} · ${formatBDT(4_050_000)} total. Review and publish when ready.`,
        link: `/dashboard/bills?month=${month}&property=${propertyId}`,
        metadata: { month, propertyId },
        dedupeKey: `demo:bills_generated:${month}`,
        createdAt: currentPublishedAt,
        readAt: ts(dateInMonth(month, 6, today), 9),
      });
      addNotification(db, {
        userId: landlordUserIdForNotify,
        type: "payment_approved",
        title: "Payment approved",
        message: `You approved Rahim Uddin's ${formatBDT(684_000)} payment for ${monthLabel(month)}.`,
        link: `/dashboard/bills/${rahimBill.id}`,
        metadata: { billId: rahimBill.id, month },
        dedupeKey: `demo:payment_approved:${rahimBill.id}`,
        createdAt: ts(dateInMonth(month, 8, today), 10),
        readAt: ts(dateInMonth(month, 8, today), 11),
      });

      for (const seed of TENANT_SEEDS) {
        const userId = userIdByKey.get(seed.key);
        const bill = currentBills.get(seed.key);
        if (!userId || !bill) continue;
        addNotification(db, {
          userId,
          type: "bill_published",
          title: `${monthLabel(month)} bill published`,
          message: `Your ${monthLabel(month)} bill for Green View Student Mess is ready. Total: ${formatBDT(bill.totalPaisa)}. Due: ${currentDueDate}.`,
          link: `/portal/bills/${bill.id}`,
          metadata: { billId: bill.id, month },
          dedupeKey: `demo:bill_published:${bill.id}`,
          createdAt: currentPublishedAt,
          readAt: seed.key === "hasan" || seed.key === "fahim" ? undefined : ts(dateInMonth(month, 6, today), 10),
        });
      }

      const rahimUserId = userIdByKey.get("rahim");
      const nabilUserId = userIdByKey.get("nabil");
      const fahimUserId = userIdByKey.get("fahim");
      const hasanUserId = userIdByKey.get("hasan");
      const karimUserId = userIdByKey.get("karim");

      if (rahimUserId) {
        addNotification(db, {
          userId: rahimUserId,
          type: "payment_approved",
          title: "Payment approved",
          message: `Your payment of ${formatBDT(684_000)} for ${monthLabel(month)} has been approved. Thank you!`,
          link: `/portal/bills/${rahimBill.id}`,
          metadata: { billId: rahimBill.id, month },
          dedupeKey: `demo:tenant_payment_approved:${rahimBill.id}`,
          createdAt: ts(dateInMonth(month, 8, today), 10),
          readAt: ts(dateInMonth(month, 8, today), 12),
        });
      }
      if (nabilUserId) {
        addNotification(db, {
          userId: nabilUserId,
          type: "payment_approved",
          title: "Partial payment approved",
          message: `Your payment of ${formatBDT(400_000)} for ${monthLabel(month)} has been approved. ${formatBDT(334_000)} remains outstanding.`,
          link: `/portal/bills/${nabilBill.id}`,
          metadata: { billId: nabilBill.id, month },
          dedupeKey: `demo:tenant_payment_approved:${nabilBill.id}`,
          createdAt: ts(dateInMonth(month, 12, today), 9),
        });
      }
      if (fahimUserId) {
        addNotification(db, {
          userId: fahimUserId,
          type: "payment_rejected",
          title: "Payment submission rejected",
          message: "Your payment submission for this month was rejected. Reason: TrxID not found in the Nagad statement. Please check and resubmit.",
          link: `/portal/bills/${fahimBill.id}`,
          metadata: { billId: fahimBill.id, month },
          dedupeKey: `demo:tenant_payment_rejected:${fahimBill.id}`,
          createdAt: ts(dateInMonth(month, 14, today), 11),
        });
      }
      if (hasanUserId) {
        addNotification(db, {
          userId: hasanUserId,
          type: "overdue",
          title: "Payment overdue",
          message: `Your ${monthLabel(month)} bill of ${formatBDT(784_000)} at Green View Student Mess is overdue. Please pay or contact your landlord.`,
          link: `/portal/bills/${currentBills.get("hasan")!.id}`,
          metadata: { billId: currentBills.get("hasan")!.id, month },
          dedupeKey: `demo:tenant_overdue:${currentBills.get("hasan")!.id}`,
          createdAt: ts(dateInMonth(month, 18, today), 8),
        });
      }
      if (karimUserId) {
        addNotification(db, {
          userId: karimUserId,
          type: "payment_reminder",
          title: "Payment reminder",
          message: `A friendly reminder for your ${monthLabel(month)} balance at Green View Student Mess. Your submitted proof is awaiting verification.`,
          link: `/portal/bills/${karimBill.id}`,
          metadata: { billId: karimBill.id, month },
          dedupeKey: `demo:tenant_reminder:${karimBill.id}`,
          createdAt: ts(dateInMonth(month, 22, today), 8),
        });
      }

      // --- Activity log ---------------------------------------------------
      addActivity(db, {
        landlordId,
        actorUserId: landlordUserId,
        action: "bills.generated",
        entityType: "property",
        entityId: propertyId,
        metadata: { month, created: 5, skipped: 0, totalPaisa: 4_050_000 },
        createdAt: currentPublishedAt,
      });
      addActivity(db, {
        landlordId,
        actorUserId: landlordUserId,
        action: "bill.published",
        entityType: "property",
        entityId: propertyId,
        metadata: { month, published: 5 },
        createdAt: ts(dateInMonth(month, 5, today), 9, 30),
      });
      addActivity(db, {
        landlordId,
        actorUserId: landlordUserId,
        action: "payment.approved",
        entityType: "payment",
        entityId: rahimBill.id,
        metadata: { billId: rahimBill.id, amountPaisa: 684_000, transactionId: "BKASH9K2P5M" },
        createdAt: ts(dateInMonth(month, 8, today), 10),
      });
      addActivity(db, {
        landlordId,
        actorUserId: landlordUserId,
        action: "payment.rejected",
        entityType: "payment_submission",
        entityId: fahimBill.id,
        metadata: { billId: fahimBill.id, amountPaisa: 200_000, reason: "TrxID not found" },
        createdAt: ts(dateInMonth(month, 14, today), 11),
      });
    })();

    const counts = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM properties WHERE landlord_id = ?) AS properties,
           (SELECT COUNT(*) FROM rooms WHERE property_id = ?) AS rooms,
           (SELECT COUNT(*) FROM tenants WHERE landlord_id = ?) AS tenants,
           (SELECT COUNT(*) FROM bills WHERE landlord_id = ?) AS bills,
           (SELECT COUNT(*) FROM payments WHERE bill_id IN (SELECT id FROM bills WHERE landlord_id = ?)) AS payments`,
      )
      .get(landlordId, propertyId, landlordId, landlordId, landlordId) as {
      properties: number;
      rooms: number;
      tenants: number;
      bills: number;
      payments: number;
    };

    console.log("RentEase BD demo data seeded successfully.\n");
    console.log("Landlord login");
    console.log(`  Email:    ${LANDLORD_EMAIL}`);
    console.log(`  Password: ${LANDLORD_PASSWORD}`);
    console.log("\nTenant logins (all use the same password)");
    for (const tenant of TENANT_SEEDS) {
      console.log(`  ${tenant.email.padEnd(22)} ${TENANT_PASSWORD}   (${tenant.name}, Room ${tenant.room})`);
    }
    console.log(`\nDemo dataset: ${counts.properties} property, ${counts.rooms} rooms, ${counts.tenants} tenants, ${counts.bills} bills, ${counts.payments} approved payments.`);
    console.log(`Current month ${monthLabel(month)}: 5 published bills totalling ${formatBDT(4_050_000)}.`);
    console.log("Includes paid, partially paid, pending verification, rejected and overdue examples.");
    console.log("\nRun `npm run dev` and open http://localhost:3000/login");
  } finally {
    db.close();
  }
}

main();
