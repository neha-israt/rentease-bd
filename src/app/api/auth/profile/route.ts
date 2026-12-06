import { getDb } from "@/lib/db";
import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
  enforceRateLimit,
  requestLocale,
} from "@/lib/api";
import { profileSchema } from "@/lib/validation";
import { updateProfile } from "@/lib/services/auth";
import { requireApiUser } from "@/lib/auth/api";

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiUser();
    enforceRateLimit(`profile:${user.id}`, 30, 15 * 60_000);
    const input = profileSchema.parse(await readJson(req));
    updateProfile(getDb(), user.id, input);
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error, requestLocale(req));
  }
}
