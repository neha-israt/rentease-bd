import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { tenantCreateSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { createTenant } from "@/lib/services/properties";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = tenantCreateSchema.parse(await readJson(req));
    const result = createTenant(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      propertyId: input.propertyId,
      roomId: input.roomId,
      monthlyRentPaisa: input.monthlyRent,
      moveInDate: input.moveInDate,
      status: input.status,
      ip: getIp(req),
    });
    revalidatePath("/dashboard/tenants");
    revalidatePath("/dashboard");
    return jsonOk(result, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
