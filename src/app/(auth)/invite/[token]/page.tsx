import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getInvitationByToken } from "@/lib/services/auth";
import { InviteAcceptForm } from "@/components/auth/invite-accept-form";
import { Alert } from "@/components/ui/layout";
import { formatDate } from "@/lib/dates";
import { buttonClasses } from "@/components/ui/button-classes";

export const metadata: Metadata = { title: "Activate tenant account" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let invitation;
  try {
    invitation = getInvitationByToken(getDb(), token);
  } catch (error) {
    return (
      <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
        <h1 className="text-xl font-semibold text-navy-900">Invitation unavailable</h1>
        <div className="mt-4">
          <Alert variant="error">
            {error instanceof Error ? error.message : "This invitation link is invalid."}
          </Alert>
        </div>
        <p className="mt-4 text-sm text-navy-500">
          Ask your landlord to send a new invitation from the tenant page, or{" "}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            log in
          </Link>{" "}
          if your account is already active.
        </p>
        <Link href="/" className={buttonClasses({ variant: "outline", className: "mt-5 w-full" })}>
          Back to home
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <p className="text-xs font-medium uppercase tracking-wide text-brand-700">Tenant invitation</p>
      <h1 className="mt-1 text-xl font-semibold text-navy-900">Activate your RentEase BD account</h1>
      <p className="mt-1 text-sm text-navy-500">
        {invitation.landlord_name} invited you to view bills for {invitation.property_name}
        {invitation.room_name ? ` · ${invitation.room_name}` : ""}. Link expires{" "}
        {formatDate(invitation.expires_at.slice(0, 10))}.
      </p>
      <div className="mt-5">
        <InviteAcceptForm token={token} email={invitation.email} tenantName={invitation.tenant_name} />
      </div>
    </div>
  );
}
