import { createHash, createHmac, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import type { Role } from "@/lib/constants";
import type { Locale } from "@/lib/i18n";

export const SESSION_COOKIE = "rentease_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: Role;
  status: "active" | "disabled";
  is_demo: number;
  onboarding_completed_at: string | null;
  locale: Locale;
};

export type LandlordContext = {
  id: string;
  user_id: string;
  business_name: string | null;
  phone: string | null;
  is_demo: number;
};

export function hashToken(token: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    // Fail closed in production: an unkeyed hash lets anyone who reads the
    // database forge session/invite/reset tokens offline.
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET is required in production (generate with: openssl rand -hex 32)");
    }
    // Local development only.
    return createHash("sha256").update(token).digest("hex");
  }
  if (process.env.NODE_ENV === "production" && secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters in production");
  }
  return createHmac("sha256", secret).update(token).digest("hex");
}

export function createSession(userId: string): { token: string; expiresAt: Date } {
  const token = `${randomUUID()}.${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  const strongToken = `${token}.${randomUUID()}`;
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  getDb()
    .prepare(
      "INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
    )
    .run(randomUUID(), userId, hashToken(strongToken), expiresAt.toISOString());
  return { token: strongToken, expiresAt };
}

export function destroySession(token: string | undefined): void {
  if (!token) return;
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
}

export function sessionCookieOptions(expiresAt?: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(expiresAt ? { expires: expiresAt } : {}),
  };
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.email, u.name, u.phone, u.role, u.status, u.is_demo, u.onboarding_completed_at, u.locale, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(hashToken(token)) as (SessionUser & { expires_at: string }) | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    destroySession(token);
    return null;
  }
  if (row.status !== "active") return null;
  const { expires_at: _expires, ...user } = row;
  return user;
});

export const getLandlord = cache(async (): Promise<LandlordContext | null> => {
  const user = await getSessionUser();
  if (!user || user.role !== "landlord") return null;
  return getLandlordByUserId(user.id);
});

export function getLandlordByUserId(userId: string): LandlordContext | null {
  const row = getDb()
    .prepare("SELECT id, user_id, business_name, phone, is_demo FROM landlords WHERE user_id = ?")
    .get(userId) as LandlordContext | undefined;
  return row ?? null;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireLandlord(): Promise<{ user: SessionUser; landlord: LandlordContext }> {
  const user = await requireUser();
  if (user.role !== "landlord") redirect("/portal");
  const landlord = getLandlordByUserId(user.id);
  if (!landlord) redirect("/login");
  return { user, landlord };
}

export async function requireTenant(): Promise<{ user: SessionUser; tenant: TenantContext }> {
  const user = await requireUser();
  if (user.role !== "tenant") redirect("/dashboard");
  const tenant = getTenantByUserId(user.id);
  if (!tenant) redirect("/login?error=no-tenant-profile");
  return { user, tenant };
}

export type TenantContext = {
  id: string;
  landlord_id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  monthly_rent_paisa: number;
  move_in_date: string;
  status: "active" | "inactive";
  is_demo: number;
};

export function getTenantByUserId(userId: string): TenantContext | null {
  const row = getDb()
    .prepare(
      `SELECT id, landlord_id, user_id, full_name, phone, email, monthly_rent_paisa,
              move_in_date, status, is_demo
       FROM tenants WHERE user_id = ?`,
    )
    .get(userId) as TenantContext | undefined;
  return row ?? null;
}

export function roleHome(role: Role): string {
  return role === "landlord" ? "/dashboard" : "/portal";
}
