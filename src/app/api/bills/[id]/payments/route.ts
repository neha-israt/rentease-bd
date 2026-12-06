import { getDb } from "@/lib/db";
import { assertSameOrigin, enforceRateLimit, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { manualPaymentSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { recordManualPayment } from "@/lib/services/payments";
import type { PaymentMethod } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    enforceRateLimit(`manual-payment:${landlord.id}`, 120, 60 * 60_000, "Too many payments recorded. Please try again later.");
    const { id } = await ctx.params;
    const input = manualPaymentSchema.parse(await readJson(req));
    const result = await recordManualPayment(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      billId: id,
      amountPaisa: input.amount,
      method: input.method as PaymentMethod,
      transactionId: input.transactionId,
      paymentDate: input.paymentDate,
      ip: getIp(req),
    });
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
