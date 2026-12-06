import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { roomSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { createRoom } from "@/lib/services/properties";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = roomSchema.parse(await readJson(req));
    const result = createRoom(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: input.propertyId,
      name: input.name,
      monthlyRentPaisa: input.monthlyRent,
      description: input.description,
      ip: getIp(req),
    });
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
