import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";
import { formatBDT, splitEqually } from "@/lib/money";

export type BillTenantInput = {
  id: string;
  name: string;
  roomId: string | null;
  roomName: string | null;
  rentPaisa: number;
};

export type ExpenseInput = {
  id: string;
  category: ExpenseCategory;
  label: string;
  amountPaisa: number;
  allocationMethod: "equal" | "custom";
  customAllocations: { tenantId: string; amountPaisa: number }[];
};

export type BillItemDraft = {
  category: string;
  label: string;
  amountPaisa: number;
  allocationMethod: "equal" | "custom" | null;
  calculationNote: string;
  sortOrder: number;
};

export type TenantBillDraft = {
  tenant: BillTenantInput;
  rentPaisa: number;
  categoryTotals: Record<ExpenseCategory, number>;
  items: BillItemDraft[];
  previousDuePaisa: number;
  totalPaisa: number;
};

export type BillingResult = {
  month: string;
  tenants: TenantBillDraft[];
  snapshot: {
    version: 1;
    month: string;
    generatedAt: string;
    expenses: Array<{
      id: string;
      category: ExpenseCategory;
      label: string;
      amountPaisa: number;
      allocationMethod: "equal" | "custom";
      allocations: Record<string, number>;
    }>;
    totals: { rentPaisa: number; utilitiesPaisa: number; previousDuePaisa: number; totalPaisa: number };
  };
};

export class BillingError extends Error {}

const CATEGORY_LABELS: Record<ExpenseCategory, string> = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.value, c.label]),
) as Record<ExpenseCategory, string>;

const EMPTY_CATEGORIES = (): Record<ExpenseCategory, number> => ({
  electricity: 0,
  gas: 0,
  water: 0,
  wifi: 0,
  maid: 0,
  other: 0,
});

/**
 * Pure monthly bill calculator.
 *
 * - Rent is taken per tenant from the supplied input (snapshot at generation).
 * - Equal-split expenses are divided among all eligible tenants, with exact
 *   paisa remainders distributed deterministically.
 * - Custom allocations must reference eligible tenants and sum exactly to the
 *   expense total. This prevents silent money leakage.
 * - Previous dues are supplied per tenant and copied into the bill snapshot.
 */
export function calculateBills(input: {
  month: string;
  tenants: BillTenantInput[];
  expenses: ExpenseInput[];
  previousDueByTenant?: Record<string, number>;
  generatedAt?: string;
}): BillingResult {
  const { month, tenants, expenses } = input;
  if (tenants.length === 0) throw new BillingError("No eligible tenants for this property and month");
  const ids = tenants.map((t) => t.id);
  if (new Set(ids).size !== ids.length) throw new BillingError("Duplicate tenant in billing input");

  const perTenant = new Map<string, TenantBillDraft>();
  for (const tenant of tenants) {
    if (!Number.isSafeInteger(tenant.rentPaisa) || tenant.rentPaisa < 0) {
      throw new BillingError(`Invalid rent for ${tenant.name}`);
    }
    perTenant.set(tenant.id, {
      tenant,
      rentPaisa: tenant.rentPaisa,
      categoryTotals: EMPTY_CATEGORIES(),
      items: [
        {
          category: "rent",
          label: "Monthly rent",
          amountPaisa: tenant.rentPaisa,
          allocationMethod: null,
          calculationNote: `Monthly rent for ${tenant.roomName ? `${tenant.name} (${tenant.roomName})` : tenant.name}`,
          sortOrder: 0,
        },
      ],
      previousDuePaisa: 0,
      totalPaisa: tenant.rentPaisa,
    });
  }

  const expenseSnapshots: BillingResult["snapshot"]["expenses"] = [];
  let order = 10;

  for (const expense of expenses) {
    if (!Number.isSafeInteger(expense.amountPaisa) || expense.amountPaisa < 0) {
      throw new BillingError(`Invalid amount for ${expense.label}`);
    }
    let allocations: Record<string, number>;

    if (expense.allocationMethod === "equal") {
      allocations = splitEqually(expense.amountPaisa, ids);
    } else {
      allocations = {};
      const seen = new Set<string>();
      for (const a of expense.customAllocations) {
        if (!perTenant.has(a.tenantId)) {
          throw new BillingError(`Custom allocation references a tenant outside this property: ${a.tenantId}`);
        }
        if (seen.has(a.tenantId)) throw new BillingError(`Duplicate custom allocation for tenant ${a.tenantId}`);
        if (!Number.isSafeInteger(a.amountPaisa) || a.amountPaisa < 0) {
          throw new BillingError("Custom allocation amounts must be non-negative");
        }
        seen.add(a.tenantId);
        allocations[a.tenantId] = a.amountPaisa;
      }
      const allocated = Object.values(allocations).reduce((a, b) => a + b, 0);
      if (allocated !== expense.amountPaisa) {
        throw new BillingError(
          `Custom allocations for ${expense.label} add up to ${formatBDT(allocated)}, but the expense is ${formatBDT(
            expense.amountPaisa,
          )}`,
        );
      }
    }

    const label = expense.label?.trim() || CATEGORY_LABELS[expense.category];
    for (const tenant of tenants) {
      const draft = perTenant.get(tenant.id)!;
      const share = allocations[tenant.id] ?? 0;
      draft.categoryTotals[expense.category] += share;
      draft.totalPaisa += share;
      draft.items.push({
        category: expense.category,
        label,
        amountPaisa: share,
        allocationMethod: expense.allocationMethod,
        calculationNote:
          expense.allocationMethod === "equal"
            ? `${label} ${formatBDT(expense.amountPaisa)} ÷ ${tenants.length} tenants = ${formatBDT(share)} each`
            : `${label}: custom share assigned by the landlord (expense total ${formatBDT(expense.amountPaisa)})`,
        sortOrder: order,
      });
    }
    expenseSnapshots.push({
      id: expense.id,
      category: expense.category,
      label,
      amountPaisa: expense.amountPaisa,
      allocationMethod: expense.allocationMethod,
      allocations,
    });
    order += 10;
  }

  const previousDueByTenant = input.previousDueByTenant ?? {};
  for (const tenant of tenants) {
    const draft = perTenant.get(tenant.id)!;
    const previous = Math.max(0, Math.round(previousDueByTenant[tenant.id] ?? 0));
    draft.previousDuePaisa = previous;
    draft.totalPaisa += previous;
    if (previous > 0) {
      draft.items.push({
        category: "previous_due",
        label: "Previous outstanding balance",
        amountPaisa: previous,
        allocationMethod: null,
        calculationNote: "Unpaid balance carried forward from earlier published bills",
        sortOrder: 10_000,
      });
    }
  }

  const drafts = tenants
    .map((t) => perTenant.get(t.id)!)
    .sort((a, b) => a.tenant.name.localeCompare(b.tenant.name));

  return {
    month,
    tenants: drafts,
    snapshot: {
      version: 1,
      month,
      generatedAt: input.generatedAt ?? new Date().toISOString(),
      expenses: expenseSnapshots,
      totals: {
        rentPaisa: drafts.reduce((a, b) => a + b.rentPaisa, 0),
        utilitiesPaisa: drafts.reduce(
          (a, b) => a + Object.values(b.categoryTotals).reduce((x, y) => x + y, 0),
          0,
        ),
        previousDuePaisa: drafts.reduce((a, b) => a + b.previousDuePaisa, 0),
        totalPaisa: drafts.reduce((a, b) => a + b.totalPaisa, 0),
      },
    },
  };
}
