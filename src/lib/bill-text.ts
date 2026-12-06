import type { BillItem } from "@/lib/constants";
import { formatBDTFor, t, toLocaleDigits, type Locale, type MessageKey } from "@/lib/i18n";

type SnapshotExpense = {
  category: string;
  label: string;
  amountPaisa: number;
  allocationMethod: "equal" | "custom";
  allocations: Record<string, number>;
};

export type BillCalculationSnapshot = {
  generatedAt?: string;
  expenses?: SnapshotExpense[];
  tenantId?: string;
  tenantName?: string;
  roomName?: string | null;
};

/** Parse the immutable calculation snapshot stored with each published bill. */
export function parseBillSnapshot(raw: string | null | undefined): BillCalculationSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as BillCalculationSnapshot;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

const LABEL_KEYS: Record<string, MessageKey> = {
  "monthly rent": "billitem.rent",
  "electricity bill": "billitem.electricity",
  "gas bill": "billitem.gas",
  "water bill": "billitem.water",
  "wi-fi bill": "billitem.wifi",
  "maid service": "billitem.maid",
  "maid / service": "billitem.maid",
  "other expense": "billitem.other",
  "previous outstanding balance": "billitem.previousDue",
  electricity: "billitem.electricity",
  gas: "billitem.gas",
  water: "billitem.water",
  wifi: "billitem.wifi",
  other: "billitem.other",
};

/**
 * Localize a bill item label. System-generated labels (rent, utilities) are
 * translated; a genuinely custom expense label is kept as entered by the
 * landlord because it is user data, not interface copy.
 */
export function billItemLabel(
  locale: Locale,
  item: Pick<BillItem, "category" | "label">,
): string {
  if (locale === "en") return item.label;
  const known = LABEL_KEYS[item.label.trim().toLowerCase()];
  if (known) return t(locale, known);
  return item.label;
}

function findExpense(
  item: Pick<BillItem, "category" | "label" | "sort_order">,
  snapshot: BillCalculationSnapshot | null,
): SnapshotExpense | null {
  const expenses = snapshot?.expenses;
  if (!expenses?.length) return null;
  const index = Math.floor(item.sort_order / 10) - 1;
  const byOrder = index >= 0 ? expenses[index] : undefined;
  if (byOrder && byOrder.category === item.category) return byOrder;
  return expenses.find((expense) => expense.category === item.category && expense.label === item.label) ?? null;
}

/**
 * Localize the calculation explanation using the bill snapshot so the numbers
 * and tenant count stay exact, instead of translating the stored English note.
 */
export function billItemNote(
  locale: Locale,
  item: Pick<BillItem, "category" | "label" | "amount_paisa" | "calculation_note" | "sort_order">,
  context: { snapshot: BillCalculationSnapshot | null; tenantName: string; roomName: string | null },
): string {
  if (locale === "en") return item.calculation_note ?? "";
  if (item.category === "previous_due") return t(locale, "billitem.previousDueNote");
  if (item.category === "rent") {
    return context.roomName
      ? t(locale, "billitem.rentNoteRoom", { name: context.tenantName, room: context.roomName })
      : t(locale, "billitem.rentNote", { name: context.tenantName });
  }

  const expense = findExpense(item, context.snapshot);
  if (expense) {
    const label = billItemLabel(locale, item);
    const tenantCount = Object.keys(expense.allocations ?? {}).length;
    if (expense.allocationMethod === "equal" && tenantCount > 0) {
      return t(locale, "billitem.equalNote", {
        label,
        total: formatBDTFor(expense.amountPaisa, locale),
        tenants: toLocaleDigits(tenantCount, locale),
        share: formatBDTFor(item.amount_paisa, locale),
      });
    }
    return t(locale, "billitem.customNote", {
      label,
      total: formatBDTFor(expense.amountPaisa, locale),
    });
  }

  return item.calculation_note ?? "";
}
