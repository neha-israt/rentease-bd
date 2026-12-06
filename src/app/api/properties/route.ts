import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { propertySchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { createProperty } from "@/lib/services/properties";
import type { PropertyType } from "@/lib/constants";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = propertySchema.parse(await readJson(req));
    const result = createProperty(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      name: input.name,
      address: input.address,
      floors: input.floors,
      propertyType: input.propertyType as PropertyType,
      description: input.description,
      ip: getIp(req),
    });
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
