import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { publishBillsSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { publishBill, publishBillsForProperty } from "@/lib/services/billing";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = publishBillsSchema.parse(await readJson(req));
    const db = getDb();
    if (input.billId) {
      const result = await publishBill(db, {
        landlordId: landlord.id,
        actorUserId: user.id,
        billId: input.billId,
        ip: getIp(req),
      });
      return jsonOk({ published: 1, ...result });
    }
    const result = await publishBillsForProperty(db, {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: input.propertyId!,
      month: input.month!,
      ip: getIp(req),
    });
    return jsonOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
