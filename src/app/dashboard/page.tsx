import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Clock,
  FileWarning,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import { requireLandlord } from "@/lib/auth/session";
import { formatBDTFor, formatDateFor, formatDateTimeFor, monthLabelFor, t, toLocaleDigits, type Locale, type MessageKey } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "lnav.overview") };
}
import { getDb } from "@/lib/db";
import { currentMonth, monthOptionsFor } from "@/lib/dates";
import {
  collectionSeries,
  dashboardStats,
  outstandingTenants,
  recentActivity,
  recentSubmissions,
  statusBreakdown,
} from "@/lib/queries/dashboard";
import { listProperties } from "@/lib/services/properties";
import { PageHeader, StatCard, SectionTitle, EmptyState, Alert } from "@/components/ui/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { methodLabel } from "@/lib/i18n";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { CollectionChart } from "@/components/charts/collection-chart";
import { StatusChart } from "@/components/charts/status-chart";

const ACTIVITY_LABEL_KEYS: Record<string, MessageKey> = {
  "landlord.registered": "ld.activity.landlord.registered",
  "property.created": "ld.activity.property.created",
  "property.updated": "ld.activity.property.updated",
  "property.deleted": "ld.activity.property.deleted",
  "room.created": "ld.activity.room.created",
  "room.updated": "ld.activity.room.updated",
  "room.deleted": "ld.activity.room.deleted",
  "tenant.created": "ld.activity.tenant.created",
  "tenant.updated": "ld.activity.tenant.updated",
  "tenant.deleted": "ld.activity.tenant.deleted",
  "tenant.invited": "ld.activity.tenant.invited",
  "tenant.invitation_accepted": "ld.activity.tenant.invitation_accepted",
  "expense.created": "ld.activity.expense.created",
  "expense.updated": "ld.activity.expense.updated",
  "expense.deleted": "ld.activity.expense.deleted",
  "bills.generated": "ld.activity.bills.generated",
  "bill.published": "ld.activity.bill.published",
  "bill.draft_deleted": "ld.activity.bill.draft_deleted",
  "payment.submitted": "ld.activity.payment.submitted",
  "payment.approved": "ld.activity.payment.approved",
  "payment.rejected": "ld.activity.payment.rejected",
  "reminder.sent": "ld.activity.reminder.sent",
  "settings.updated": "ld.activity.settings.updated",
};

const ENTITY_LABEL_KEYS: Record<string, MessageKey> = {
  landlord: "ld.entity.landlord",
  property: "ld.entity.property",
  room: "ld.entity.room",
  tenant: "ld.entity.tenant",
  expense: "ld.entity.expense",
  bill: "ld.entity.bill",
  payment: "ld.entity.payment",
  settings: "ld.entity.settings",
  reminder: "ld.entity.reminder",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : currentMonth();
  const propertyId = params.property || undefined;
  const db = getDb();

  const properties = listProperties(db, landlord.id);
  const stats = dashboardStats(db, landlord.id, month, propertyId);
  const series = collectionSeries(db, landlord.id, month, propertyId);
  const statuses = statusBreakdown(db, landlord.id, month, propertyId);
  const submissions = recentSubmissions(db, landlord.id, { limit: 6, propertyId });
  const outstanding = outstandingTenants(db, landlord.id, month, propertyId);
  const activity = recentActivity(db, landlord.id, 8);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.overview.welcome", { name: user.name.split(" ")[0] })}
        description={
          <span>
            {t(locale, "ld.overview.period", {
              month: monthLabelFor(month, locale),
              from: formatDateFor(`${month}-01`, locale),
              to: formatDateFor(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10), locale),
            })}
          </span>
        }
        actions={
          <>
            <Link href="/dashboard/tenants" className={buttonClasses({ variant: "outline", size: "sm" })}>
              <Users className="h-4 w-4" /> {t(locale, "ld.overview.addTenant")}
            </Link>
            <Link href={`/dashboard/bills?month=${month}${propertyId ? `&property=${propertyId}` : ""}`} className={buttonClasses({ size: "sm" })}>
              <Receipt className="h-4 w-4" /> {t(locale, "ld.overview.generateBills")}
            </Link>
          </>
        }
      />

      <LandlordFilters
        basePath="/dashboard"
        month={month}
        monthOptions={monthOptionsFor(15, locale)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
        locale={locale}
      />

      {stats.draftBills > 0 ? (
        <Alert variant="warning" title={t(locale, stats.draftBills === 1 ? "ld.overview.draftsWaiting" : "ld.overview.draftsWaitingMany", { count: toLocaleDigits(stats.draftBills, locale) })}>
          {t(locale, "ld.overview.draftsHint")}{" "}
          <Link
            href={`/dashboard/bills?month=${month}&status=draft${propertyId ? `&property=${propertyId}` : ""}`}
            className="font-medium underline"
          >
            {t(locale, "ld.overview.reviewDrafts")}
          </Link>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "ld.overview.expectedRent")}
          value={formatBDTFor(stats.rentPaisa, locale)}
          hint={t(locale, "ld.overview.expectedRentHint")}
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.overview.collected")}
          value={formatBDTFor(stats.collectedPaisa, locale)}
          hint={t(locale, "ld.overview.collectedHint", { percent: toLocaleDigits(stats.billedPaisa ? Math.round((stats.collectedPaisa / stats.billedPaisa) * 100) : 0, locale) })}
          icon={<Wallet className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label={t(locale, "ld.outstanding")}
          value={formatBDTFor(stats.outstandingPaisa, locale)}
          hint={t(locale, "ld.overview.outstandingHint")}
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label={t(locale, "ld.overview.utility")}
          value={formatBDTFor(stats.utilityPaisa, locale)}
          hint={t(locale, "ld.overview.utilityHint")}
          icon={<Receipt className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t(locale, "ld.overview.occupiedRooms")} value={`${toLocaleDigits(stats.occupiedRooms, locale)}/${toLocaleDigits(stats.totalRooms, locale)}`} hint={t(locale, "ld.overview.occupiedHint")} />
        <StatCard label={t(locale, "ld.overview.activeTenants")} value={toLocaleDigits(stats.activeTenants, locale)} hint={t(locale, "ld.overview.activeTenantsHint")} />
        <StatCard
          label={t(locale, "ld.overview.pendingApprovals")}
          value={toLocaleDigits(stats.pendingApprovals, locale)}
          hint={<Link href="/dashboard/payments?status=pending" className="hover:underline">{t(locale, "ld.overview.reviewPayments")}</Link>}
          tone={stats.pendingApprovals > 0 ? "warning" : "default"}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.overview.overdueBills")}
          value={toLocaleDigits(stats.overdueBills, locale)}
          hint={<Link href="/dashboard/bills?status=overdue" className="hover:underline">{t(locale, "ld.overview.viewOverdue")}</Link>}
          tone={stats.overdueBills > 0 ? "danger" : "default"}
          icon={<FileWarning className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.overview.collectionsExpenses")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.overview.collectionsHint")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <CollectionChart data={series} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.overview.paymentStatus")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{monthLabelFor(month, locale)}</p>
            </div>
          </CardHeader>
          <CardContent>
            <StatusChart data={statuses} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.overview.recentSubmissions")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.overview.recentSubmissionsHint")}</p>
            </div>
            <Link href="/dashboard/payments" className="text-xs font-medium text-brand-700 hover:underline">
              {t(locale, "ld.viewAll")}
            </Link>
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.tenant")}</Th>
                <Th>{t(locale, "ld.amount")}</Th>
                <Th>{t(locale, "ld.method")}</Th>
                <Th>{t(locale, "ld.status")}</Th>
                <Th>{t(locale, "ld.submitted")}</Th>
              </tr>
            </thead>
            <tbody>
              {submissions.length === 0 ? (
                <EmptyRow colSpan={5}>{t(locale, "ld.overview.noSubmissions")}</EmptyRow>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id}>
                    <Td>
                      <Link href={`/dashboard/bills/${s.bill_id}`} className="font-medium text-navy-900 hover:underline">
                        {s.tenant_name}
                      </Link>
                      <p className="text-xs text-navy-400">
                        {s.property_name} · {monthLabelFor(s.month, locale)}
                      </p>
                    </Td>
                    <Td className="font-medium">{formatBDTFor(s.amount_paisa, locale)}</Td>
                    <Td>{methodLabel(locale, s.method)}</Td>
                    <Td>
                      <PaymentStatusBadge status={s.status as "pending" | "approved" | "rejected"} locale={locale} />
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-navy-400">{formatDateTimeFor(s.created_at, locale)}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.overview.outstandingBalances")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{monthLabelFor(month, locale)}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {outstanding.length === 0 ? (
              <p className="py-6 text-center text-sm text-navy-400">{t(locale, "ld.overview.noOutstanding")}</p>
            ) : (
              outstanding.map((o) => (
                <div key={`${o.tenant_id}-${o.property_name}`} className="flex items-center justify-between gap-3 border-b border-navy-50 pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900">{o.tenant_name}</p>
                    <p className="truncate text-xs text-navy-400">
                      {o.property_name}
                      {o.room_name ? ` · ${o.room_name}` : ""} · {t(locale, "ld.overview.dueOn", { date: formatDateFor(o.oldest_due_date, locale) })}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-amber-700">{formatBDTFor(o.outstanding_paisa, locale)}</p>
                </div>
              ))
            )}
            <Link href="/dashboard/tenants" className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-brand-700 hover:underline">
              {t(locale, "ld.overview.viewAllTenants")} <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "ld.overview.recentActivity")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.overview.recentActivityHint")}</p>
          </div>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <EmptyState title={t(locale, "ld.overview.noActivity")} description={t(locale, "ld.overview.noActivityDesc")} />
          ) : (
            <ul className="divide-y divide-navy-50">
              {activity.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm text-navy-800">{ACTIVITY_LABEL_KEYS[a.action] ? t(locale, ACTIVITY_LABEL_KEYS[a.action]!) : a.action}</p>
                    <p className="text-xs text-navy-400">
                      {a.actor_name ?? t(locale, "ld.overview.system")} · {ENTITY_LABEL_KEYS[a.entity_type] ? t(locale, ENTITY_LABEL_KEYS[a.entity_type]!) : a.entity_type}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-navy-400">{formatDateTimeFor(a.created_at, locale)}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
