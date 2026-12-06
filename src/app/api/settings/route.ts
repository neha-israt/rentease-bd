import { getDb } from "@/lib/db";
import { assertSameOrigin, handleApiError, jsonOk, readJson } from "@/lib/api";
import { settingsSchema } from "@/lib/validation";
import { requireApiLandlord } from "@/lib/auth/api";
import { DEFAULT_TEMPLATES, type TemplateKey } from "@/lib/constants";
import { getSettings } from "@/lib/services/billing";
import { logActivity } from "@/lib/services/activity";

export async function PATCH(req: Request) {
  try {
    assertSameOrigin(req);
    const { user, landlord } = await requireApiLandlord();
    const input = settingsSchema.parse(await readJson(req));
    const db = getDb();
    getSettings(db, landlord.id);

    const templates: Record<string, string> = {};
    for (const key of Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]) {
      const value = input.templates[key]?.trim();
      if (value) templates[key] = value;
    }

    db.prepare(
      `UPDATE landlord_settings SET due_day = ?, reminder_days_before = ?, auto_generate_bills = ?,
        auto_publish_bills = ?, email_enabled = ?, sms_enabled = ?, whatsapp_enabled = ?, templates_json = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE landlord_id = ?`,
    ).run(
      input.dueDay,
      input.reminderDaysBefore,
      input.autoGenerateBills ? 1 : 0,
      input.autoPublishBills ? 1 : 0,
      input.emailEnabled ? 1 : 0,
      input.smsEnabled ? 1 : 0,
      input.whatsappEnabled ? 1 : 0,
      JSON.stringify(templates),
      landlord.id,
    );
    logActivity(db, {
      actorUserId: user.id,
      landlordId: landlord.id,
      action: "settings.updated",
      entityType: "landlord_settings",
      entityId: landlord.id,
    });
    return jsonOk({ updated: true });
  } catch (error) {
    return handleApiError(error);
  }
}
