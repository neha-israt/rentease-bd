import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { generateBillsSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { generateBillsForProperty } from "@/lib/services/billing";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = generateBillsSchema.parse(await readJson(req));
    const result = await generateBillsForProperty(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: input.propertyId,
      month: input.month,
      regenerateDrafts: input.regenerateDrafts,
      ip: getIp(req),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
