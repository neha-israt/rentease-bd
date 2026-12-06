import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson } from "@/lib/api";
import { tenantUpdateSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { deleteTenant, updateTenant } from "@/lib/services/properties";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const { id } = await ctx.params;
    const input = tenantUpdateSchema.parse(await readJson(req));
    updateTenant(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      tenantId: id,
      fullName: input.fullName,
      phone: input.phone,
      email: input.email,
      roomId: input.roomId,
      monthlyRentPaisa: input.monthlyRent,
      moveInDate: input.moveInDate,
      status: input.status,
      ip: getIp(req),
    });
    // Invalidate the client router cache so the list/detail reflect the new
    // status immediately, even after client-side navigation.
    revalidatePath("/dashboard/tenants");
    revalidatePath(`/dashboard/tenants/${id}`);
    revalidatePath("/dashboard");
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
    deleteTenant(getDb(), {
      landlordId: landlord.id,
      actorUserId: user.id,
      tenantId: id,
      ip: getIp(req),
    });
    revalidatePath("/dashboard/tenants");
    revalidatePath("/dashboard");
    return jsonOk({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
