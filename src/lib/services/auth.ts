import { randomUUID } from "node:crypto";
import type { Db } from "@/lib/db";
import { hashPassword, randomToken, verifyPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/session";
import { ApiError } from "@/lib/api";
import { logActivity } from "@/lib/services/activity";
import { sendEmail } from "@/lib/notifications/channels";
import { formatDate, monthLabel } from "@/lib/dates";

const INVITE_DAYS = 7;
const RESET_MINUTES = 60;

function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function registerLandlord(
  db: Db,
  input: { name: string; email: string; password: string; phone: string | null; businessName: string | null },
  ip?: string | null,
): { userId: string; landlordId: string } {
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(input.email);
  if (existing) throw new ApiError("An account with this email already exists", 409);
  const userId = randomUUID();
  const landlordId = randomUUID();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, name, phone, role) VALUES (?, ?, ?, ?, ?, 'landlord')`,
    ).run(userId, input.email, hashPassword(input.password), input.name, input.phone);
    db.prepare(
      `INSERT INTO landlords (id, user_id, business_name, phone) VALUES (?, ?, ?, ?)`,
    ).run(landlordId, userId, input.businessName, input.phone);
    db.prepare("INSERT INTO landlord_settings (landlord_id) VALUES (?)").run(landlordId);
    logActivity(db, {
      actorUserId: userId,
      landlordId,
      action: "landlord.registered",
      entityType: "user",
      entityId: userId,
      metadata: { email: input.email },
      ip,
    });
  });
  tx();
  return { userId, landlordId };
}

export type InvitationInfo = {
  id: string;
  tenant_id: string;
  tenant_name: string;
  email: string;
  expires_at: string;
  landlord_name: string;
  property_name: string;
  room_name: string | null;
  tenant_user_id: string | null;
};

export function getInvitationByToken(db: Db, token: string): InvitationInfo {
  const row = db
    .prepare(
      `SELECT i.id, i.tenant_id, i.email, i.expires_at, t.full_name AS tenant_name, t.user_id AS tenant_user_id,
              u.name AS landlord_name, p.name AS property_name, r.name AS room_name
       FROM invitations i
       JOIN tenants t ON t.id = i.tenant_id
       JOIN landlords l ON l.id = i.landlord_id
       JOIN users u ON u.id = l.user_id
       JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       JOIN rooms r ON r.id = a.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE i.token_hash = ? AND i.accepted_at IS NULL`,
    )
    .get(hashToken(token)) as InvitationInfo | undefined;
  if (!row) throw new ApiError("This invitation link is invalid or has already been used", 404);
  if (new Date(row.expires_at).getTime() < Date.now()) {
    throw new ApiError("This invitation has expired. Ask your landlord to send a new one.", 410);
  }
  if (row.tenant_user_id) throw new ApiError("This tenant account is already activated", 409);
  return row;
}

export async function createTenantInvitation(
  db: Db,
  input: {
    landlordId: string;
    actorUserId: string;
    tenantId: string;
    emailOverride?: string | null;
    ip?: string | null;
  },
): Promise<{
  inviteUrl: string;
  email: string;
  emailStatus: "sent" | "not_configured" | "failed";
  emailError?: string;
  expiresAt: string;
}> {
  const tenant = db
    .prepare(
      `SELECT t.id, t.full_name, t.email, t.user_id, t.phone,
              p.name AS property_name, r.name AS room_name
       FROM tenants t
       JOIN tenant_assignments a ON a.tenant_id = t.id AND a.is_active = 1
       JOIN rooms r ON r.id = a.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE t.id = ? AND t.landlord_id = ?`,
    )
    .get(input.tenantId, input.landlordId) as
    | {
        id: string;
        full_name: string;
        email: string | null;
        user_id: string | null;
        phone: string;
        property_name: string;
        room_name: string;
      }
    | undefined;
  if (!tenant) throw new ApiError("Tenant not found", 404);
  if (tenant.user_id) throw new ApiError("This tenant already has an activated account", 409);
  const email = (input.emailOverride || tenant.email || "").trim().toLowerCase();
  if (!email) {
    throw new ApiError("Add an email address to this tenant before sending an invitation", 400);
  }

  const token = randomToken(32);
  const invitationId = randomUUID();
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();
  db.transaction(() => {
    // Invalidate older unused invitations for this tenant.
    db.prepare("DELETE FROM invitations WHERE tenant_id = ? AND accepted_at IS NULL").run(tenant.id);
    db.prepare(
      `INSERT INTO invitations (id, landlord_id, tenant_id, email, token_hash, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(invitationId, input.landlordId, tenant.id, email, hashToken(token), expiresAt);
    if (!tenant.email) {
      db.prepare("UPDATE tenants SET email = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(
        email,
        tenant.id,
      );
    }
    logActivity(db, {
      actorUserId: input.actorUserId,
      landlordId: input.landlordId,
      action: "tenant.invited",
      entityType: "tenant",
      entityId: tenant.id,
      metadata: { email, invitationId },
      ip: input.ip,
    });
  })();

  const inviteUrl = `${appUrl()}/invite/${token}`;
  const emailResult = await sendEmail({
    to: email,
    subject: "Activate your RentEase BD tenant account",
    text: `Hi ${tenant.full_name},\n\nYour landlord invited you to RentEase BD. Activate your account here:\n${inviteUrl}\n\nThis link expires on ${formatDate(expiresAt.slice(0, 10))}.\n\nRentEase BD`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#0b1b33">
      <h2>Activate your RentEase BD account</h2>
      <p>Hi ${tenant.full_name},</p>
      <p>Your landlord invited you to view rent and utility bills for <strong>${tenant.property_name}${tenant.room_name ? ` · ${tenant.room_name}` : ""}</strong>.</p>
      <p><a href="${inviteUrl}" style="display:inline-block;background:#0e9f6e;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Activate account</a></p>
      <p>This link expires on ${formatDate(expiresAt.slice(0, 10))}. If it expires, ask your landlord to send a new invitation.</p>
    </div>`,
  });

  return {
    inviteUrl,
    email,
    emailStatus: emailResult.status,
    emailError: emailResult.error,
    expiresAt,
  };
}

export async function acceptInvitation(
  db: Db,
  input: { token: string; password: string; name?: string },
  ip?: string | null,
): Promise<{ userId: string; tenantId: string; email: string }> {
  const invitation = getInvitationByToken(db, input.token);
  const existing = db.prepare("SELECT id, role FROM users WHERE email = ?").get(invitation.email) as
    | { id: string; role: string }
    | undefined;
  if (existing) {
    throw new ApiError("An account already exists with this email. Please log in instead.", 409);
  }
  const userId = randomUUID();
  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO users (id, email, password_hash, name, phone, role) VALUES (?, ?, ?, ?, ?, 'tenant')`,
    ).run(
      userId,
      invitation.email,
      hashPassword(input.password),
      input.name?.trim() || invitation.tenant_name,
      null,
    );
    db.prepare(
      "UPDATE tenants SET user_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
    ).run(userId, invitation.tenant_id);
    db.prepare(
      "UPDATE invitations SET accepted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
    ).run(invitation.id);
    db.prepare("DELETE FROM invitations WHERE tenant_id = ? AND accepted_at IS NULL").run(invitation.tenant_id);
    const tenant = db.prepare("SELECT landlord_id FROM tenants WHERE id = ?").get(invitation.tenant_id) as {
      landlord_id: string;
    };
    logActivity(db, {
      actorUserId: userId,
      landlordId: tenant.landlord_id,
      action: "tenant.invitation_accepted",
      entityType: "tenant",
      entityId: invitation.tenant_id,
      metadata: { email: invitation.email },
      ip,
    });
  });
  tx();
  return { userId, tenantId: invitation.tenant_id, email: invitation.email };
}

export async function requestPasswordReset(
  db: Db,
  email: string,
): Promise<{ devResetUrl: string | null; emailStatus: "sent" | "not_configured" | "failed" }> {
  const user = db.prepare("SELECT id, name, email FROM users WHERE email = ?").get(email) as
    | { id: string; name: string; email: string }
    | undefined;
  if (!user) return { devResetUrl: null, emailStatus: "sent" };

  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + RESET_MINUTES * 60_000).toISOString();
  db.prepare(
    `INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
  ).run(randomUUID(), user.id, hashToken(token), expiresAt);
  logActivity(db, {
    actorUserId: user.id,
    action: "password.reset_requested",
    entityType: "user",
    entityId: user.id,
  });

  const resetUrl = `${appUrl()}/reset-password/${token}`;
  const result = await sendEmail({
    to: user.email,
    subject: "Reset your RentEase BD password",
    text: `Hi ${user.name},\n\nReset your password here (valid for ${RESET_MINUTES} minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
  });
  return {
    devResetUrl: process.env.NODE_ENV !== "production" && result.status !== "sent" ? resetUrl : null,
    emailStatus: result.status,
  };
}

export function resetPassword(db: Db, token: string, password: string): { userId: string } {
  const row = db
    .prepare(
      `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at FROM password_resets pr WHERE pr.token_hash = ?`,
    )
    .get(hashToken(token)) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;
  if (!row || row.used_at) throw new ApiError("This reset link is invalid or has already been used", 400);
  if (new Date(row.expires_at).getTime() < Date.now()) throw new ApiError("This reset link has expired", 410);
  db.transaction(() => {
    db.prepare(
      "UPDATE users SET password_hash = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
    ).run(hashPassword(password), row.user_id);
    db.prepare("UPDATE password_resets SET used_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(row.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(row.user_id);
    logActivity(db, {
      actorUserId: row.user_id,
      action: "password.reset",
      entityType: "user",
      entityId: row.user_id,
    });
  })();
  return { userId: row.user_id };
}

export function changePassword(
  db: Db,
  userId: string,
  currentPassword: string,
  newPassword: string,
): void {
  const user = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(userId) as
    | { password_hash: string }
    | undefined;
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    throw new ApiError("Current password is incorrect", 400);
  }
  db.prepare(
    "UPDATE users SET password_hash = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(hashPassword(newPassword), userId);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
  logActivity(db, {
    actorUserId: userId,
    action: "password.changed",
    entityType: "user",
    entityId: userId,
  });
}

export function updateProfile(
  db: Db,
  userId: string,
  input: { name: string; phone: string | null },
): void {
  db.prepare(
    "UPDATE users SET name = ?, phone = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(input.name, input.phone, userId);
  const tenant = db.prepare("SELECT id FROM tenants WHERE user_id = ?").get(userId) as { id: string } | undefined;
  if (tenant) {
    db.prepare(
      "UPDATE tenants SET full_name = ?, phone = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
    ).run(input.name, input.phone ?? "", tenant.id);
  }
}

export function updateLocale(db: Db, userId: string, locale: "en" | "bn"): void {
  db.prepare(
    "UPDATE users SET locale = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(locale, userId);
}

export function completeOnboarding(db: Db, userId: string): void {
  db.prepare(
    `UPDATE users
     SET onboarding_completed_at = COALESCE(onboarding_completed_at, strftime('%Y-%m-%dT%H:%M:%fZ','now')),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ?`,
  ).run(userId);
}

export function userCounts(db: Db) {
  return {
    landlords: (db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='landlord'").get() as { n: number }).n,
    tenants: (db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='tenant'").get() as { n: number }).n,
    properties: (db.prepare("SELECT COUNT(*) AS n FROM properties WHERE archived=0").get() as { n: number }).n,
  };
}

export { monthLabel };
