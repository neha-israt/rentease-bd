import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson, enforceRateLimit } from "@/lib/api";
import { resetPasswordSchema } from "@/lib/validation";
import { resetPassword } from "@/lib/services/auth";
import { createSession, roleHome, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    enforceRateLimit(`reset-password:${getIp(req)}`, 10, 15 * 60_000);
    const input = resetPasswordSchema.parse(await readJson(req));
    const db = getDb();
    const { userId } = resetPassword(db, input.token, input.password);
    const user = db.prepare("SELECT role FROM users WHERE id = ?").get(userId) as { role: "landlord" | "tenant" };
    const session = createSession(userId);
    const res = jsonOk({ redirect: roleHome(user.role) }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
