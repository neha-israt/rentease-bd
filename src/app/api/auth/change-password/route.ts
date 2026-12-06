import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  assertSameOrigin,
  handleApiError,
  jsonOk,
  readJson,
  enforceRateLimit,
  requestLocale,
} from "@/lib/api";
import { changePasswordSchema } from "@/lib/validation";
import { changePassword } from "@/lib/services/auth";
import { requireApiUser } from "@/lib/auth/api";
import { createSession, roleHome, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiUser();
    enforceRateLimit(`change-password:${user.id}`, 10, 15 * 60_000);
    const input = changePasswordSchema.parse(await readJson(req));
    const db = getDb();
    changePassword(db, user.id, input.currentPassword, input.newPassword);
    const session = createSession(user.id);
    const res = jsonOk({ redirect: roleHome(user.role) }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return res;
  } catch (error) {
    return handleApiError(error, requestLocale(req));
  }
}
