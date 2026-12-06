import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, rateLimit, readJson } from "@/lib/api";
import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "@/lib/services/auth";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = getIp(req);
    const input = forgotPasswordSchema.parse(await readJson(req));
    if (!rateLimit(`forgot:${ip}`, 5, 15 * 60_000)) {
      return jsonOk({
        message: "If an account exists for that email, a reset link has been sent.",
        devResetUrl: null,
      });
    }
    const result = await requestPasswordReset(getDb(), input.email);
    return jsonOk({
      message: "If an account exists for that email, a reset link has been sent.",
      devResetUrl: result.devResetUrl,
      emailStatus: result.emailStatus,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
