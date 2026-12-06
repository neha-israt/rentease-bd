import { ApiError } from "@/lib/api";
import { getLandlordByUserId, getSessionUser, getTenantByUserId, type SessionUser } from "@/lib/auth/session";

export async function requireApiUser(): Promise<{ user: SessionUser }> {
  const user = await getSessionUser();
  if (!user) throw new ApiError("Please log in to continue", 401);
  return { user };
}

export async function requireApiLandlord(): Promise<{
  user: SessionUser;
  landlord: NonNullable<ReturnType<typeof getLandlordByUserId>>;
}> {
  const { user } = await requireApiUser();
  if (user.role !== "landlord") throw new ApiError("Landlord access required", 403);
  const landlord = getLandlordByUserId(user.id);
  if (!landlord) throw new ApiError("Landlord profile not found", 403);
  return { user, landlord };
}

export async function requireApiTenant(): Promise<{
  user: SessionUser;
  tenant: NonNullable<ReturnType<typeof getTenantByUserId>>;
}> {
  const { user } = await requireApiUser();
  if (user.role !== "tenant") throw new ApiError("Tenant access required", 403);
  const tenant = getTenantByUserId(user.id);
  if (!tenant) throw new ApiError("Tenant profile not found", 403);
  return { user, tenant };
}
