import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getDb } from "@/lib/db";
import { rateLimitWithDb } from "@/lib/rate-limit";
import { normalizeLocale, translateMessage, type Locale } from "@/lib/i18n";

export { rateLimitWithDb };

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status = 400, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(message: string, status = 400, details?: unknown): NextResponse {
  return NextResponse.json({ ok: false, error: message, details }, { status });
}

export function assertSameOrigin(req: Request): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("host");
    try {
      if (new URL(origin).host !== host) throw new ApiError("Cross-origin request blocked", 403);
    } catch {
      throw new ApiError("Invalid origin", 403);
    }
  }
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") throw new ApiError("Cross-site request blocked", 403);
}

/** Read the requested interface language from a mutating API request. */
export function requestLocale(req?: Request): Locale {
  return normalizeLocale(req?.headers.get("x-locale"));
}

function localizeZodDetails(
  details: ReturnType<ZodError["flatten"]>,
  locale: Locale,
): ReturnType<ZodError["flatten"]> {
  if (locale === "en") return details;
  const formErrors = (details.formErrors as string[]).map((message) => translateMessage(locale, message));
  const fieldErrors: Record<string, string[] | undefined> = {};
  for (const [field, messages] of Object.entries(details.fieldErrors)) {
    fieldErrors[field] = (messages as string[] | undefined)?.map((message: string) =>
      translateMessage(locale, message),
    );
  }
  return { formErrors, fieldErrors };
}

export function handleApiError(error: unknown, locale: Locale = "en"): NextResponse {
  if (error instanceof ApiError) {
    return jsonError(translateMessage(locale, error.message), error.status, error.details);
  }
  if (error instanceof ZodError) {
    return jsonError(
      translateMessage(locale, "Please check the highlighted fields"),
      422,
      localizeZodDetails(error.flatten(), locale),
    );
  }
  const message = error instanceof Error ? error.message : "Unexpected server error";
  if (
    message.includes("UNIQUE constraint failed") ||
    message.includes("Approved payments are immutable")
  ) {
    return jsonError(
      translateMessage(locale, "This record conflicts with existing data. Please refresh and try again."),
      409,
    );
  }
  if (message.includes("FOREIGN KEY constraint failed")) {
    return jsonError(translateMessage(locale, "This record is still referenced by other data."), 409);
  }
  console.error("[api]", error);
  return jsonError(translateMessage(locale, "Something went wrong. Please try again."), 500);
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError("Invalid JSON body", 400);
  }
}

/**
 * Client IP for rate limiting and audit logs.
 *
 * These headers are only trustworthy when the app is behind a proxy that
 * overwrites them. Do not expose the Node server directly to the internet; put
 * it behind nginx/Caddy/a platform load balancer and strip client-supplied
 * `X-Forwarded-For` / `X-Real-IP` values there.
 */
export function getIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Rate limit against the application database. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  return rateLimitWithDb(getDb(), key, limit, windowMs);
}

/** Throws a 429 ApiError when the bucket is exhausted. */
export function enforceRateLimit(key: string, limit: number, windowMs: number, message?: string): void {
  if (!rateLimit(key, limit, windowMs)) {
    throw new ApiError(message ?? "Too many requests. Please wait and try again.", 429);
  }
}
