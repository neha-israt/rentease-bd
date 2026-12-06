import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { assertSameOrigin, getIp, handleApiError, jsonOk, readJson, enforceRateLimit } from "@/lib/api";
import { acceptInviteSchema } from "@/lib/validation";
import { acceptInvitation } from "@/lib/services/auth";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    enforceRateLimit(`accept-invite:${getIp(req)}`, 10, 15 * 60_000);
    const input = acceptInviteSchema.parse(await readJson(req));
    const { userId } = await acceptInvitation(getDb(), input);
    const session = createSession(userId);
    const res = jsonOk({ redirect: "/portal" }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, session.token, sessionCookieOptions(session.expiresAt));
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
