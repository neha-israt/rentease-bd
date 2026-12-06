import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk } from "@/lib/api";
import { requireApiLandlord } from "@/lib/auth/api";
import { deleteDraftBill } from "@/lib/services/billing";
import { logActivity } from "@/lib/services/activity";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const db = getDb();
    deleteDraftBill(db, landlord.id, id);
    logActivity(db, {
      actorUserId: user.id,
      landlordId: landlord.id,
      action: "bill.draft_deleted",
      entityType: "bill",
      entityId: id,
      ip: getIp(req),
    });
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
