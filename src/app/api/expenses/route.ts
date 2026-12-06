import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { expenseSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { createExpense } from "@/lib/services/expenses";
import type { ExpenseCategory } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = expenseSchema.parse(await readJson(req));
    const result = createExpense(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: input.propertyId,
      month: input.month,
      category: input.category as ExpenseCategory,
      label: input.label,
      amountPaisa: input.amount,
      allocationMethod: input.allocationMethod,
      allocations: input.allocations.map((a) => ({ tenantId: a.tenantId, amountPaisa: a.amount })),
      notes: input.notes,
      ip: getIp(req),
    });
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
