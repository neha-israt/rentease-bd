import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson, enforceRateLimit } from "@/lib/api";
import { reviewSubmissionSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { reviewSubmission } from "@/lib/services/payments";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    enforceRateLimit(`payment-review:${landlord.id}`, 200, 15 * 60_000);
    const { id } = await ctx.params;
    const input = reviewSubmissionSchema.parse(await readJson(req));
    const result = await reviewSubmission(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      submissionId: id,
      action: input.action,
      reason: input.reason,
      ip: getIp(req),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
