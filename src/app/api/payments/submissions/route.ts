import { getDb } from "@/lib/db";
import {
  assertSameOrigin,
  getIp,
  handleApiError,
  jsonOk,
  enforceRateLimit,
  requestLocale,
} from "@/lib/api";
import { requireApiTenant } from "@/lib/auth/api";
import { paymentSubmissionSchema } from "@/lib/validation";
import { submitPayment } from "@/lib/services/payments";
import { deleteScreenshot, saveScreenshot } from "@/lib/uploads";
import type { PaymentMethod } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiTenant();
    enforceRateLimit(`payment-submit:${user.id}`, 20, 60 * 60_000, "Too many payment submissions. Please try again later.");
    const form = await req.formData();
    const input = paymentSubmissionSchema.parse({
      billId: form.get("billId"),
      amount: form.get("amount"),
      method: form.get("method"),
      transactionId: form.get("transactionId"),
      paymentDate: form.get("paymentDate"),
      screenshotPath: "",
    });

    const file = form.get("screenshot");
    let screenshotPath: string | null = null;
    if (file instanceof File && file.size > 0) {
      screenshotPath = await saveScreenshot(file);
    }

    try {
      const result = await submitPayment(getDb(), {
        userId: user.id,
        billId: input.billId,
        amountPaisa: input.amount,
        method: input.method as PaymentMethod,
        transactionId: input.transactionId,
        paymentDate: input.paymentDate,
        screenshotPath,
        ip: getIp(req),
      });
      return jsonOk(result, 201);
    } catch (error) {
      if (screenshotPath) await deleteScreenshot(screenshotPath);
      throw error;
    }
  } catch (error) {
    return handleApiError(error, requestLocale(req));
  }
}
