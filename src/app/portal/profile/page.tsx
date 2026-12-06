import type { Metadata } from "next";
import { Languages, Palette } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { tenantProfile } from "@/lib/queries/tenant";
import { formatBDTFor, formatDateFor, t } from "@/lib/i18n";
import { PageHeader } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ProfileForm, ChangePasswordForm } from "@/components/account/account-forms";
import { ThemePicker } from "@/components/theme/theme-toggle";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "nav.profile") };
}

export default async function PortalProfilePage() {
  const { user, tenant } = await requireTenant();
  const locale = user.locale;
  const profile = tenantProfile(getDb(), tenant.id);

  return (
    <div className="space-y-6">
      <PageHeader title={t(locale, "profile.title")} description={t(locale, "profile.description")} />

      <Card>
        <CardHeader>
          <CardTitle>{t(locale, "profile.tenancy")}</CardTitle>
          <Badge variant={profile.status === "active" ? "success" : "neutral"}>
            {profile.status === "active" ? t(locale, "profile.active") : t(locale, "profile.inactive")}
          </Badge>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
            <span className="text-navy-500">{t(locale, "common.property")}</span>
            <span className="text-right font-medium text-navy-900">{profile.property_name ?? "—"}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
            <span className="text-navy-500">{t(locale, "common.room")}</span>
            <span className="font-medium text-navy-900">{profile.room_name ?? "—"}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
            <span className="text-navy-500">{t(locale, "profile.monthlyRent")}</span>
            <span className="font-medium text-navy-900">
              {formatBDTFor(profile.monthly_rent_paisa, locale)}
            </span>
          </div>
          <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
            <span className="text-navy-500">{t(locale, "dash.moveInDate")}</span>
            <span className="font-medium text-navy-900">
              {formatDateFor(profile.move_in_date, locale)}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-navy-500">{t(locale, "dash.landlord")}</span>
            <span className="text-right font-medium text-navy-900">{profile.landlord_name}</span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-navy-500">{t(locale, "dash.landlordPhone")}</span>
            <span className="font-medium text-navy-900">{profile.landlord_phone ?? "—"}</span>
          </div>
          <p className="text-xs text-navy-400 sm:col-span-2">{t(locale, "profile.note")}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "profile.language")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "profile.languageDesc")}</p>
          </div>
          <Languages className="h-4 w-4 text-navy-400" />
        </CardHeader>
        <CardContent>
          <LocaleSwitcher locale={locale} variant="full" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "profile.appearance")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "profile.appearanceDesc")}</p>
          </div>
          <Palette className="h-4 w-4 text-navy-400" />
        </CardHeader>
        <CardContent>
          <ThemePicker locale={locale} />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "profile.contact")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "profile.contactDesc")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <ProfileForm
              initialName={user.name}
              initialPhone={user.phone ?? ""}
              email={user.email}
              locale={locale}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "profile.password")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "profile.passwordDesc")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm locale={locale} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
