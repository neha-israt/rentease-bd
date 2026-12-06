import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { unreadNotificationCount } from "@/lib/queries/notifications";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, landlord } = await requireLandlord();
  const unread = unreadNotificationCount(getDb(), user.id);
  return (
    <DashboardShell
      user={{ name: user.name, email: user.email }}
      userId={user.id}
      locale={user.locale}
      isDemo={Boolean(user.is_demo || landlord.is_demo)}
      unread={unread}
      showTour={!user.onboarding_completed_at}
    >
      {children}
    </DashboardShell>
  );
}
