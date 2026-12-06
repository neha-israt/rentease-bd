import { getDb } from "@/lib/db";
import {
  assertSameOrigin,
  enforceRateLimit,
  handleApiError,
  jsonOk,
  readJson,
  requestLocale,
} from "@/lib/api";
import { localeSchema } from "@/lib/validation";
import { updateLocale } from "@/lib/services/auth";
import { requireApiUser } from "@/lib/auth/api";

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiUser();
    enforceRateLimit(`locale:${user.id}`, 60, 15 * 60_000);
    const input = localeSchema.parse(await readJson(req));
    updateLocale(getDb(), user.id, input.locale);
    return jsonOk({ locale: input.locale });
  } catch (error) {
    return handleApiError(error, requestLocale(req));
  }
}
