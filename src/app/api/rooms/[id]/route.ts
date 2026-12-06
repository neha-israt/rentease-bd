import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { roomSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { deleteRoom, getRoomOwnership, updateRoom } from "@/lib/services/properties";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const db = getDb();
    const ownership = getRoomOwnership(db, landlord.id, id);
    const input = roomSchema.parse({ ...(await readJson(req) as Record<string, unknown>), propertyId: ownership.property_id });
    updateRoom(db, {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: ownership.property_id,
      roomId: id,
      name: input.name,
      monthlyRentPaisa: input.monthlyRent,
      description: input.description,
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
    const db = getDb();
    const ownership = getRoomOwnership(db, landlord.id, id);
    deleteRoom(db, {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: ownership.property_id,
      roomId: id,
      ip: getIp(req),
    });
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
