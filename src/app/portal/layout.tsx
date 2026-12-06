import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { unreadNotificationCount } from "@/lib/queries/notifications";
import { PortalShell } from "@/components/layout/portal-shell";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { user, tenant } = await requireTenant();
  const unread = unreadNotificationCount(getDb(), user.id);
  return (
    <PortalShell
      user={{ name: user.name, email: user.email }}
      userId={user.id}
      locale={user.locale}
      isDemo={Boolean(user.is_demo || tenant.is_demo)}
      unread={unread}
      showTour={!user.onboarding_completed_at}
    >
      {children}
    </PortalShell>
  );
}
