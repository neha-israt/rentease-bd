import { getDb } from "@/lib/db";
import { assertSameOrigin, handleApiError, jsonOk, readJson, requestLocale } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/api";
import { listNotifications, markAllNotificationsRead, markNotificationRead, unreadNotificationCount } from "@/lib/queries/notifications";

export async function GET() {
  try {
    const { user } = await requireApiUser();
    const db = getDb();
    return jsonOk({
      notifications: listNotifications(db, user.id, 30, user.locale),
      unread: unreadNotificationCount(db, user.id),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const { user } = await requireApiUser();
    let body: { id?: string; all?: boolean } = {};
    try {
      body = (await readJson(req)) as { id?: string; all?: boolean };
    } catch {
      body = {};
    }
    const db = getDb();
    if (body.all) markAllNotificationsRead(db, user.id);
    else if (body.id) markNotificationRead(db, user.id, body.id);
    return jsonOk({ unread: unreadNotificationCount(db, user.id) });
  } catch (error) {
    return handleApiError(error, requestLocale(req));
  }
}
