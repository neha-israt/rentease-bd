import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { expenseSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { deleteExpense, updateExpense } from "@/lib/services/expenses";
import type { ExpenseCategory } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const input = expenseSchema.parse(await readJson(req));
    updateExpense(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      expenseId: id,
      category: input.category as ExpenseCategory,
      label: input.label,
      amountPaisa: input.amount,
      allocationMethod: input.allocationMethod,
      allocations: input.allocations.map((a) => ({ tenantId: a.tenantId, amountPaisa: a.amount })),
      notes: input.notes,
      ip: getIp(req),
    });
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    deleteExpense(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      expenseId: id,
      ip: getIp(req),
    });
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
