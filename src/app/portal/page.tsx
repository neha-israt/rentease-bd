import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CalendarClock, CheckCircle2, Home, ReceiptText, Wallet } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { tenantBills, tenantProfile, tenantSummary } from "@/lib/queries/tenant";
import { tenantLatestBill } from "@/lib/queries/bills";
import { listNotifications } from "@/lib/queries/notifications";
import { currentMonth } from "@/lib/dates";
import {
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  monthLabelFor,
  t,
  toLocaleDigits,
} from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BillStatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "nav.dashboard") };
}

export default async function PortalDashboardPage() {
  const { user, tenant } = await requireTenant();
  const locale = user.locale;
  const db = getDb();
  const profile = tenantProfile(db, tenant.id);
  const summary = tenantSummary(db, tenant.id, currentMonth());
  const bills = tenantBills(db, tenant.id);
  const latest = tenantLatestBill(db, tenant.id);
  const notifications = listNotifications(db, user.id, 4, locale);
  const outstandingBills = bills.filter((b) => b.total_paisa > b.paid_paisa);
  const outstandingCount = toLocaleDigits(outstandingBills.length, locale);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "dash.greeting", { name: profile.full_name.split(" ")[0] })}
        description={
          profile.property_name
            ? `${profile.property_name}${profile.room_name ? ` · ${profile.room_name}` : ""} · ${t(
                locale,
                "dash.rentSuffix",
                { amount: formatBDTFor(profile.monthly_rent_paisa, locale) },
              )}`
            : t(locale, "dash.noAssignment")
        }
      />

      {outstandingBills.length > 0 ? (
        <Alert
          variant="warning"
          title={t(
            locale,
            outstandingBills.length === 1 ? "dash.outstandingTitleOne" : "dash.outstandingTitleMany",
            { count: outstandingCount },
          )}
        >
          {t(locale, "dash.totalOutstanding")} <strong>{formatBDTFor(summary.outstandingPaisa, locale)}</strong>.{" "}
          <Link href="/portal/bills" className="font-medium underline">
            {t(locale, "dash.viewBills")}
          </Link>
        </Alert>
      ) : (
        <Alert variant="success" title={t(locale, "dash.upToDate")}>
          {t(locale, "dash.noOutstanding")}
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "dash.currentBill")}
          value={summary.currentBillTotalPaisa ? formatBDTFor(summary.currentBillTotalPaisa, locale) : "—"}
          hint={monthLabelFor(currentMonth(), locale)}
          icon={<ReceiptText className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "dash.paidThisMonth")}
          value={formatBDTFor(summary.paidThisMonthPaisa, locale)}
          tone="success"
          hint={t(locale, "dash.approvedOnly")}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "common.pendingVerification")}
          value={formatBDTFor(summary.pendingPaisa, locale)}
          tone={summary.pendingPaisa > 0 ? "warning" : "default"}
          hint={t(locale, "dash.waitingReview")}
        />
        <StatCard
          label={t(locale, "common.outstanding")}
          value={formatBDTFor(summary.outstandingPaisa, locale)}
          tone={summary.outstandingPaisa > 0 ? "warning" : "default"}
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      {latest ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>
                {t(locale, "dash.latestBill", { month: monthLabelFor(latest.month, locale) })}
              </CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">
                {t(locale, "common.due", { date: formatDateFor(latest.due_date, locale) })} ·{" "}
                {latest.property_name}
                {latest.room_name ? ` · ${latest.room_name}` : ""}
              </p>
            </div>
            <BillStatusBadge status={latest.status} locale={locale} />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-navy-50/60 p-3">
                <p className="text-[11px] uppercase tracking-wide text-navy-400">
                  {t(locale, "common.total")}
                </p>
                <p className="mt-1 text-base font-semibold text-navy-900">
                  {formatBDTFor(latest.total_paisa, locale)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-emerald-700">
                  {t(locale, "common.paid")}
                </p>
                <p className="mt-1 text-base font-semibold text-emerald-800">
                  {formatBDTFor(latest.paid_paisa, locale)}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-[11px] uppercase tracking-wide text-amber-700">
                  {t(locale, "common.outstanding")}
                </p>
                <p className="mt-1 text-base font-semibold text-amber-800">
                  {formatBDTFor(Math.max(0, latest.total_paisa - latest.paid_paisa), locale)}
                </p>
              </div>
              <div className="rounded-xl bg-navy-50/60 p-3">
                <p className="text-[11px] uppercase tracking-wide text-navy-400">
                  {t(locale, "common.dueDate")}
                </p>
                <p className="mt-1 text-sm font-semibold text-navy-900">
                  {formatDateFor(latest.due_date, locale)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={`/portal/bills/${latest.id}`} className={buttonClasses({ size: "sm" })}>
                {t(locale, "dash.viewBillPay")} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/portal/bills" className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t(locale, "dash.allBills")}
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <EmptyState
          icon={<ReceiptText className="h-10 w-10" />}
          title={t(locale, "dash.noBillsTitle")}
          description={t(locale, "dash.noBillsDesc")}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "dash.recentBills")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "dash.publishedOnly")}</p>
            </div>
            <Link href="/portal/bills" className="text-xs font-medium text-brand-700 hover:underline">
              {t(locale, "common.viewAll")}
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {bills.length === 0 ? (
              <p className="py-4 text-center text-sm text-navy-400">{t(locale, "dash.noBillsYet")}</p>
            ) : (
              bills.slice(0, 4).map((bill) => (
                <Link
                  key={bill.id}
                  href={`/portal/bills/${bill.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-navy-100 px-3 py-2.5 hover:bg-navy-50/60"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-navy-900">{monthLabelFor(bill.month, locale)}</p>
                    <p className="text-xs text-navy-400">
                      {t(locale, "common.due", { date: formatDateFor(bill.due_date, locale) })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-semibold text-navy-900">
                      {formatBDTFor(bill.total_paisa, locale)}
                    </span>
                    <BillStatusBadge status={bill.status} locale={locale} />
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "dash.yourHome")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "dash.assignmentContact")}</p>
            </div>
            <Home className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "common.property")}</span>
              <span className="text-right font-medium text-navy-900">{profile.property_name ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "common.room")}</span>
              <span className="font-medium text-navy-900">{profile.room_name ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "dash.moveInDate")}</span>
              <span className="font-medium text-navy-900">{formatDateFor(profile.move_in_date, locale)}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "dash.landlord")}</span>
              <span className="text-right font-medium text-navy-900">{profile.landlord_name}</span>
            </div>
            {profile.landlord_phone ? (
              <div className="flex justify-between gap-3">
                <span className="text-navy-500">{t(locale, "dash.landlordPhone")}</span>
                <span className="font-medium text-navy-900">{profile.landlord_phone}</span>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "dash.recentNotifications")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "dash.notifDesc")}</p>
          </div>
          <Link href="/portal/notifications" className="text-xs font-medium text-brand-700 hover:underline">
            {t(locale, "common.viewAll")}
          </Link>
        </CardHeader>
        <CardContent className="space-y-3">
          {notifications.length === 0 ? (
            <p className="py-4 text-center text-sm text-navy-400">{t(locale, "dash.noNotifications")}</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="flex items-start gap-2 border-b border-navy-50 pb-2.5 last:border-0 last:pb-0">
                <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-navy-300" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-navy-900">{n.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-navy-500">{n.message}</p>
                </div>
                <span className="shrink-0 text-[11px] text-navy-400">
                  {formatDateTimeFor(n.created_at, locale)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
