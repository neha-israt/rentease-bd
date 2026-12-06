import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { assertSameOrigin, handleApiError, jsonOk } from "@/lib/api";
import { destroySession, SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const store = await cookies();
    destroySession(store.get(SESSION_COOKIE)?.value);
    const res = jsonOk({ redirect: "/login" }) as NextResponse;
    res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0, sameSite: "lax" });
    return res;
  } catch (error) {
    return handleApiError(error);
  }
}
