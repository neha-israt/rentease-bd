import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson, enforceRateLimit } from "@/lib/api";
import { registerSchema } from "@/lib/validation";
import { registerLandlord } from "@/lib/services/auth";
import { createSession, roleHome, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    enforceRateLimit(`register:${getIp(req)}`, 5, 60 * 60_000, "Too many registration attempts. Please try again later.");
    const input = registerSchema.parse(await readJson(req));
    const db = getDb();
    const { userId } = registerLandlord(db, input);
    const session = createSession(userId);
    const res = jsonOk({ redirect: roleHome("landlord") }, 201) as NextResponse;
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
