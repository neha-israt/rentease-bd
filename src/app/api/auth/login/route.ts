import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ApiError, assertSameOrigin, getIp, handleApiError, jsonOk, rateLimit, readJson } from "@/lib/api";
import { loginSchema } from "@/lib/validation";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, roleHome, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";
import { logActivity } from "@/lib/services/activity";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const ip = getIp(req);
    const input = loginSchema.parse(await readJson(req));
    if (!rateLimit(`login:${ip}:${input.email}`, 10, 15 * 60_000)) {
      throw new ApiError("Too many login attempts. Please wait 15 minutes and try again.", 429);
    }
    const db = getDb();
    const user = db
      .prepare("SELECT id, email, password_hash, role, status FROM users WHERE email = ?")
      .get(input.email) as
      | { id: string; email: string; password_hash: string; role: "landlord" | "tenant"; status: string }
      | undefined;
    if (!user || !verifyPassword(input.password, user.password_hash)) {
      throw new ApiError("Invalid email or password", 401);
    }
    if (user.status !== "active") throw new ApiError("This account is disabled", 403);
    const session = createSession(user.id);
    logActivity(db, {
      actorUserId: user.id,
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      ip,
    });
    const res = jsonOk({ redirect: roleHome(user.role), role: user.role }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
