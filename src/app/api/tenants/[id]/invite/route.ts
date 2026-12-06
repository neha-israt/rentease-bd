import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson, enforceRateLimit } from "@/lib/api";
import { inviteSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { createTenantInvitation } from "@/lib/services/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    enforceRateLimit(`tenant-invite:${landlord.id}`, 20, 60 * 60_000, "Too many invitations. Please try again later.");
    const { id } = await ctx.params;
    let body: unknown = {};
    try {
      body = await readJson(req);
    } catch {
      body = {};
    }
    const input = inviteSchema.parse({ ...(body as object), tenantId: id });
    const result = await createTenantInvitation(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      tenantId: id,
      emailOverride: input.email,
      ip: getIp(req),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
