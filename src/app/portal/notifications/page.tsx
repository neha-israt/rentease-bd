import type { Metadata } from "next";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listNotifications, unreadNotificationCount } from "@/lib/queries/notifications";
import { t, toLocaleDigits } from "@/lib/i18n";
import { PageHeader } from "@/components/ui/layout";
import { NotificationList } from "@/components/notifications/notification-list";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "nav.notifications") };
}

export default async function PortalNotificationsPage() {
  const { user } = await requireTenant();
  const locale = user.locale;
  const db = getDb();
  const items = listNotifications(db, user.id, 100, locale);
  const unread = unreadNotificationCount(db, user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "notif.title")}
        description={
          unread > 0
            ? t(locale, unread === 1 ? "notif.unreadOne" : "notif.unreadMany", {
                count: toLocaleDigits(unread, locale),
              })
            : t(locale, "notif.allCaughtUp")
        }
        actions={
          <MarkAllReadButton
            disabled={unread === 0}
            label={t(locale, "notif.markAllRead")}
          />
        }
      />
      <NotificationList items={items} locale={locale} />
    </div>
  );
}
