import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { reminderSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { sendManualReminder } from "@/lib/services/reminders";
import type { TemplateKey } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const input = reminderSchema.parse({ ...(await readJson(req) as Record<string, unknown>), billId: id });
    const result = await sendManualReminder(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      billId: id,
      template: input.template as TemplateKey,
      ip: getIp(req),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
