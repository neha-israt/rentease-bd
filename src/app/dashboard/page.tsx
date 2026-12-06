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
import { t } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "lnav.overview") };
}
import { getDb } from "@/lib/db";
import { currentMonth, formatDate, formatDateTime, monthLabel, monthOptions } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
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
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { CollectionChart } from "@/components/charts/collection-chart";
import { StatusChart } from "@/components/charts/status-chart";

export const metadata: Metadata = { title: "Overview" };

const ACTIVITY_LABELS: Record<string, string> = {
  "landlord.registered": "Landlord account created",
  "property.created": "Property created",
  "property.updated": "Property updated",
  "property.deleted": "Property deleted",
  "room.created": "Room created",
  "room.updated": "Room updated",
  "room.deleted": "Room deleted",
  "tenant.created": "Tenant added",
  "tenant.updated": "Tenant updated",
  "tenant.deleted": "Tenant deleted",
  "tenant.invited": "Tenant invited",
  "tenant.invitation_accepted": "Tenant activated account",
  "expense.created": "Expense added",
  "expense.updated": "Expense updated",
  "expense.deleted": "Expense deleted",
  "bills.generated": "Draft bills generated",
  "bill.published": "Bill published",
  "bill.draft_deleted": "Draft bill deleted",
  "payment.submitted": "Payment submitted",
  "payment.approved": "Payment approved",
  "payment.rejected": "Payment rejected",
  "reminder.sent": "Reminder sent",
  "settings.updated": "Settings updated",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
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
        title={`Welcome back, ${user.name.split(" ")[0]}`}
        description={
          <span>
            {monthLabel(month)} overview · {formatDate(`${month}-01`)} to{" "}
            {formatDate(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10))}
          </span>
        }
        actions={
          <>
            <Link href="/dashboard/tenants" className={buttonClasses({ variant: "outline", size: "sm" })}>
              <Users className="h-4 w-4" /> Add tenant
            </Link>
            <Link href={`/dashboard/bills?month=${month}${propertyId ? `&property=${propertyId}` : ""}`} className={buttonClasses({ size: "sm" })}>
              <Receipt className="h-4 w-4" /> Generate bills
            </Link>
          </>
        }
      />

      <LandlordFilters
        basePath="/dashboard"
        month={month}
        monthOptions={monthOptions()}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
      />

      {stats.draftBills > 0 ? (
        <Alert variant="warning" title={`${stats.draftBills} draft bill${stats.draftBills === 1 ? "" : "s"} waiting for review`}>
          Review and publish them so tenants can view and pay.{" "}
          <Link
            href={`/dashboard/bills?month=${month}&status=draft${propertyId ? `&property=${propertyId}` : ""}`}
            className="font-medium underline"
          >
            Review drafts
          </Link>
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Expected monthly rent"
          value={formatBDT(stats.rentPaisa)}
          hint="Rent component of published bills"
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatCard
          label="Total collected"
          value={formatBDT(stats.collectedPaisa)}
          hint={`${stats.billedPaisa ? Math.round((stats.collectedPaisa / stats.billedPaisa) * 100) : 0}% of billed amount`}
          icon={<Wallet className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Outstanding"
          value={formatBDT(stats.outstandingPaisa)}
          hint="Published bills still unpaid"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Utility expenses"
          value={formatBDT(stats.utilityPaisa)}
          hint="Entered for this property & month"
          icon={<Receipt className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Occupied rooms" value={`${stats.occupiedRooms}/${stats.totalRooms}`} hint="Active assignments" />
        <StatCard label="Active tenants" value={stats.activeTenants} hint="With an active room assignment" />
        <StatCard
          label="Pending approvals"
          value={stats.pendingApprovals}
          hint={<Link href="/dashboard/payments?status=pending" className="hover:underline">Review payments →</Link>}
          tone={stats.pendingApprovals > 0 ? "warning" : "default"}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Overdue bills"
          value={stats.overdueBills}
          hint={<Link href="/dashboard/bills?status=overdue" className="hover:underline">View overdue →</Link>}
          tone={stats.overdueBills > 0 ? "danger" : "default"}
          icon={<FileWarning className="h-4 w-4" />}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Collections & expenses</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">Last 6 months · collected uses actual payment dates</p>
            </div>
          </CardHeader>
          <CardContent>
            <CollectionChart data={series} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Payment status breakdown</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{monthLabel(month)}</p>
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
              <CardTitle>Recent payment submissions</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">Newest first · manual verification required</p>
            </div>
            <Link href="/dashboard/payments" className="text-xs font-medium text-brand-700 hover:underline">
              View all
            </Link>
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>Tenant</Th>
                <Th>Amount</Th>
                <Th>Method</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
              </tr>
            </thead>
            <tbody>
              {submissions.length === 0 ? (
                <EmptyRow colSpan={5}>No payment submissions yet.</EmptyRow>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id}>
                    <Td>
                      <Link href={`/dashboard/bills/${s.bill_id}`} className="font-medium text-navy-900 hover:underline">
                        {s.tenant_name}
                      </Link>
                      <p className="text-xs text-navy-400">
                        {s.property_name} · {monthLabel(s.month)}
                      </p>
                    </Td>
                    <Td className="font-medium">{formatBDT(s.amount_paisa)}</Td>
                    <Td className="capitalize">{s.method.replace("_", " ")}</Td>
                    <Td>
                      <PaymentStatusBadge status={s.status as "pending" | "approved" | "rejected"} />
                    </Td>
                    <Td className="whitespace-nowrap text-xs text-navy-400">{formatDateTime(s.created_at)}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </TableWrap>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Outstanding tenant balances</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{monthLabel(month)}</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {outstanding.length === 0 ? (
              <p className="py-6 text-center text-sm text-navy-400">No outstanding balances for this month.</p>
            ) : (
              outstanding.map((o) => (
                <div key={`${o.tenant_id}-${o.property_name}`} className="flex items-center justify-between gap-3 border-b border-navy-50 pb-3 last:border-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy-900">{o.tenant_name}</p>
                    <p className="truncate text-xs text-navy-400">
                      {o.property_name}
                      {o.room_name ? ` · ${o.room_name}` : ""} · due {formatDate(o.oldest_due_date)}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-amber-700">{formatBDT(o.outstanding_paisa)}</p>
                </div>
              ))
            )}
            <Link href="/dashboard/tenants" className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-brand-700 hover:underline">
              View all tenants <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent activity</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Financial actions are recorded with an audit trail</p>
          </div>
        </CardHeader>
        <CardContent>
          {activity.length === 0 ? (
            <EmptyState title="No activity yet" description="Create a property and add tenants to get started." />
          ) : (
            <ul className="divide-y divide-navy-50">
              {activity.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm text-navy-800">{ACTIVITY_LABELS[a.action] ?? a.action}</p>
                    <p className="text-xs text-navy-400">
                      {a.actor_name ?? "System"} · {a.entity_type}
                    </p>
                  </div>
                  <p className="shrink-0 text-xs text-navy-400">{formatDateTime(a.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
