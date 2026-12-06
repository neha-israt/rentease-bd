import type { Metadata } from "next";
import { CheckCircle2, Clock, Mail, MessageCircle, Palette, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/services/billing";
import { parseTemplates } from "@/lib/constants";
import { channelConfiguration } from "@/lib/notifications/channels";
import { PageHeader, Alert } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { SettingsForm } from "@/components/settings/settings-form";
import { ProfileForm, ChangePasswordForm } from "@/components/account/account-forms";
import { Badge } from "@/components/ui/badge";
import { ThemePicker } from "@/components/theme/theme-toggle";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { t, type Locale } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "settings.title") };
}

export default async function SettingsPage() {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const db = getDb();
  const settings = getSettings(db, landlord.id);
  const channels = channelConfiguration();
  const templates = parseTemplates(settings.templates_json);

  const channelRows = [
    {
      key: "email" as const,
      label: t(locale, "settings.channel.email"),
      icon: Mail,
      configured: channels.email,
      detail: t(locale, "settings.channel.emailDetail"),
    },
    {
      key: "sms" as const,
      label: t(locale, "settings.channel.sms"),
      icon: Smartphone,
      configured: channels.sms,
      detail: t(locale, "settings.channel.smsDetail"),
    },
    {
      key: "whatsapp" as const,
      label: t(locale, "settings.channel.whatsapp"),
      icon: MessageCircle,
      configured: channels.whatsapp,
      detail: t(locale, "settings.channel.whatsappDetail"),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t(locale, "settings.title")} description={t(locale, "settings.description")} />

      <Alert
        variant="info"
        title={t(locale, "settings.inAppTitle")}
      >
        <>
          {t(locale, "settings.inAppBody")}
          <code className="font-mono text-xs"> not_configured </code>
          {t(locale, "settings.inAppBodyAfter")}
        </>
      </Alert>

      <div className="grid gap-4 sm:grid-cols-3">
        {channelRows.map((row) => (
          <Card key={row.key}>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium text-navy-900">
                  <row.icon className="h-4 w-4 text-navy-400" /> {row.label}
                </span>
                {row.configured ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" /> {t(locale, "settings.configured")}
                  </Badge>
                ) : (
                  <Badge variant="outline">
                    <XCircle className="h-3 w-3" /> {t(locale, "settings.notConfigured")}
                  </Badge>
                )}
              </div>
              <p className="text-xs leading-relaxed text-navy-500">{row.detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "settings.appearance")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "settings.appearanceDesc")}</p>
          </div>
          <Palette className="h-4 w-4 text-navy-400" />
        </CardHeader>
        <CardContent>
          <ThemePicker locale={locale} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "settings.language")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "settings.languageDesc")}</p>
          </div>
        </CardHeader>
        <CardContent>
          <LocaleSwitcher locale={locale} variant="full" />
        </CardContent>
      </Card>

      <SettingsForm
        initial={{
          dueDay: settings.due_day,
          reminderDaysBefore: settings.reminder_days_before,
          autoGenerateBills: Boolean(settings.auto_generate_bills),
          autoPublishBills: Boolean(settings.auto_publish_bills),
          emailEnabled: Boolean(settings.email_enabled),
          smsEnabled: Boolean(settings.sms_enabled),
          whatsappEnabled: Boolean(settings.whatsapp_enabled),
          templates,
        }}
        locale={locale}
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "settings.jobs")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "settings.jobsDesc")}</p>
          </div>
          <Clock className="h-4 w-4 text-navy-400" />
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-navy-600">
          <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
            <p className="font-medium text-navy-800">{t(locale, "settings.monthlyJob")}</p>
            <p className="mt-1 font-mono text-xs text-navy-500">GET /api/cron/monthly-bills</p>
            <p className="mt-1 text-xs text-navy-500">{t(locale, "settings.monthlyJobDesc")}</p>
          </div>
          <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
            <p className="font-medium text-navy-800">{t(locale, "settings.reminderJob")}</p>
            <p className="mt-1 font-mono text-xs text-navy-500">GET /api/cron/reminders</p>
            <p className="mt-1 text-xs text-navy-500">{t(locale, "settings.reminderJobDesc")}</p>
          </div>
          <p className="text-xs text-navy-400">
            {t(locale, "settings.jobsNote")}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "settings.profile")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "settings.profileDesc")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <ProfileForm initialName={user.name} initialPhone={user.phone ?? ""} email={user.email} locale={locale} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "settings.password")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "settings.passwordDesc")}</p>
            </div>
            <ShieldCheck className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <CardContent>
            <ChangePasswordForm locale={locale} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
