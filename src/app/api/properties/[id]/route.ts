import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { propertySchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { deleteProperty, updateProperty } from "@/lib/services/properties";
import type { PropertyType } from "@/lib/constants";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const input = propertySchema.parse(await readJson(req));
    updateProperty(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: id,
      name: input.name,
      address: input.address,
      floors: input.floors,
      propertyType: input.propertyType as PropertyType,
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
    deleteProperty(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      propertyId: id,
      ip: getIp(req),
    });
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
