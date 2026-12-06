import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import { eligibleTenants, getPropertyForLandlord } from "@/lib/services/billing";
import type { ExpenseCategory } from "@/lib/constants";

export type ExpenseWithAllocations = {
  id: string;
  property_id: string;
  month: string;
  category: ExpenseCategory;
  label: string | null;
  amount_paisa: number;
  allocation_method: "equal" | "custom";
  notes: string | null;
  created_at: string;
  allocations: { tenant_id: string; amount_paisa: number }[];
};

export function expensesLocked(db: Db, propertyId: string, month: string): boolean {
  const row = db
    .prepare(
      "SELECT COUNT(*) AS n FROM bills WHERE property_id = ? AND month = ? AND published_at IS NOT NULL",
    )
    .get(propertyId, month) as { n: number };
  return row.n > 0;
}

export function listExpenses(db: Db, propertyId: string, month: string): ExpenseWithAllocations[] {
  const expenses = db
    .prepare(
      `SELECT id, property_id, month, category, label, amount_paisa, allocation_method, notes, created_at
       FROM monthly_expenses WHERE property_id = ? AND month = ? ORDER BY created_at`,
    )
    .all(propertyId, month) as Omit<ExpenseWithAllocations, "allocations">[];
  const allocStmt = db.prepare(
    "SELECT tenant_id, amount_paisa FROM expense_allocations WHERE expense_id = ? ORDER BY amount_paisa DESC",
  );
  return expenses.map((e) => ({
    ...e,
    allocations: allocStmt.all(e.id) as { tenant_id: string; amount_paisa: number }[],
  }));
}

function validateAllocations(
  db: Db,
  propertyId: string,
  month: string,
  amountPaisa: number,
  method: "equal" | "custom",
  allocations: { tenantId: string; amountPaisa: number }[],
): void {
  if (!Number.isSafeInteger(amountPaisa) || amountPaisa <= 0) {
    throw new ApiError("Expense amount must be greater than zero", 400);
  }
  if (method === "equal") return;
  const eligible = new Set(eligibleTenants(db, propertyId, month).map((t) => t.id));
  if (eligible.size === 0) throw new ApiError("No eligible tenants to allocate this expense to", 400);
  const seen = new Set<string>();
  let total = 0;
  for (const a of allocations) {
    if (!eligible.has(a.tenantId)) {
      throw new ApiError("A custom allocation references a tenant who is not active in this property", 400);
    }
    if (seen.has(a.tenantId)) throw new ApiError("Duplicate tenant in custom allocations", 400);
    if (!Number.isSafeInteger(a.amountPaisa) || a.amountPaisa < 0) {
      throw new ApiError("Custom allocation amounts must be zero or more", 400);
    }
    seen.add(a.tenantId);
    total += a.amountPaisa;
  }
  if (total !== amountPaisa) {
    throw new ApiError(
      `Custom allocations must add up exactly to the expense total. Allocated ${(total / 100).toFixed(2)} BDT of ${(amountPaisa / 100).toFixed(2)} BDT.`,
      400,
    );
  }
}

export function createExpense(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    propertyId: string;
    month: string;
    category: ExpenseCategory;
    label: string | null;
    amountPaisa: number;
    allocationMethod: "equal" | "custom";
    allocations: { tenantId: string; amountPaisa: number }[];
    notes: string | null;
    ip?: string | null;
  },
): { id: string } {
  getPropertyForLandlord(db, input.landlordId, input.propertyId);
  if (expensesLocked(db, input.propertyId, input.month)) {
    throw new ApiError("Bills for this property and month are already published. Expenses are locked.", 409);
  }
  validateAllocations(db, input.propertyId, input.month, input.amountPaisa, input.allocationMethod, input.allocations);
  const id = randomUUID();
  db.transaction(() => {
    db.prepare(
      `INSERT INTO monthly_expenses (id, property_id, month, category, label, amount_paisa, allocation_method, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.propertyId,
      input.month,
      input.category,
      input.label,
      input.amountPaisa,
      input.allocationMethod,
      input.notes,
      input.actorUserId,
    );
    if (input.allocationMethod === "custom") {
      const stmt = db.prepare(
        "INSERT INTO expense_allocations (id, expense_id, tenant_id, amount_paisa) VALUES (?, ?, ?, ?)",
      );
      for (const a of input.allocations) {
        if (a.amountPaisa > 0) stmt.run(randomUUID(), id, a.tenantId, a.amountPaisa);
      }
    }
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "expense.created",
      entityType: "monthly_expense",
      entityId: id,
      metadata: {
        propertyId: input.propertyId,
        month: input.month,
        category: input.category,
        amountPaisa: input.amountPaisa,
        allocationMethod: input.allocationMethod,
      },
      ip: input.ip,
    });
  })();
  return { id };
}

export function updateExpense(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    expenseId: string;
    category: ExpenseCategory;
    label: string | null;
    amountPaisa: number;
    allocationMethod: "equal" | "custom";
    allocations: { tenantId: string; amountPaisa: number }[];
    notes: string | null;
    ip?: string | null;
  },
): void {
  const expense = db
    .prepare(
      `SELECT e.id, e.property_id, e.month FROM monthly_expenses e
       JOIN properties p ON p.id = e.property_id
       WHERE e.id = ? AND p.landlord_id = ?`,
    )
    .get(input.expenseId, input.landlordId) as { id: string; property_id: string; month: string } | undefined;
  if (!expense) throw new ApiError("Expense not found", 404);
  if (expensesLocked(db, expense.property_id, expense.month)) {
    throw new ApiError("Bills for this month are already published. Expenses are locked.", 409);
  }
  validateAllocations(
    db,
    expense.property_id,
    expense.month,
    input.amountPaisa,
    input.allocationMethod,
    input.allocations,
  );
  db.transaction(() => {
    db.prepare(
      `UPDATE monthly_expenses SET category = ?, label = ?, amount_paisa = ?, allocation_method = ?, notes = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
    ).run(input.category, input.label, input.amountPaisa, input.allocationMethod, input.notes, expense.id);
    db.prepare("DELETE FROM expense_allocations WHERE expense_id = ?").run(expense.id);
    if (input.allocationMethod === "custom") {
      const stmt = db.prepare(
        "INSERT INTO expense_allocations (id, expense_id, tenant_id, amount_paisa) VALUES (?, ?, ?, ?)",
      );
      for (const a of input.allocations) {
        if (a.amountPaisa > 0) stmt.run(randomUUID(), expense.id, a.tenantId, a.amountPaisa);
      }
    }
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "expense.updated",
      entityType: "monthly_expense",
      entityId: expense.id,
      metadata: { amountPaisa: input.amountPaisa, allocationMethod: input.allocationMethod },
      ip: input.ip,
    });
  })();
}

export function deleteExpense(
  db: Db,
  input: { landlordId: string; actorUserId: string; expenseId: string; ip?: string | null },
): void {
  const expense = db
    .prepare(
      `SELECT e.id, e.property_id, e.month FROM monthly_expenses e
       JOIN properties p ON p.id = e.property_id WHERE e.id = ? AND p.landlord_id = ?`,
    )
    .get(input.expenseId, input.landlordId) as { id: string; property_id: string; month: string } | undefined;
  if (!expense) throw new ApiError("Expense not found", 404);
  if (expensesLocked(db, expense.property_id, expense.month)) {
    throw new ApiError("Bills for this month are already published. Expenses are locked.", 409);
  }
  db.prepare("DELETE FROM monthly_expenses WHERE id = ?").run(expense.id);
  logActivity(db, {
    actorUserId: input.actorUserId,
    landlordId: input.landlordId,
    action: "expense.deleted",
    entityType: "monthly_expense",
    entityId: expense.id,
    ip: input.ip,
  });
}
