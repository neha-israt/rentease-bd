import Link from "next/link";
import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { requireTenant } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { tenantBills, tenantSummary } from "@/lib/queries/tenant";
import { currentMonth } from "@/lib/dates";
import { formatBDTFor, formatDateFor, monthLabelFor, t, toLocaleDigits } from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { BillStatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireTenant();
  return { title: t(user.locale, "nav.bills") };
}

export default async function PortalBillsPage() {
  const { user, tenant } = await requireTenant();
  const locale = user.locale;
  const db = getDb();
  const bills = tenantBills(db, tenant.id);
  const summary = tenantSummary(db, tenant.id, currentMonth());
  const paidTotal = bills.reduce((acc, b) => acc + b.paid_paisa, 0);
  const pendingTotal = bills.reduce((acc, b) => acc + b.pending_paisa, 0);

  return (
    <div className="space-y-6">
      <PageHeader title={t(locale, "bills.title")} description={t(locale, "bills.description")} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "common.outstanding")}
          value={formatBDTFor(summary.outstandingPaisa, locale)}
          tone={summary.outstandingPaisa ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "bills.paidToDate")}
          value={formatBDTFor(paidTotal, locale)}
          tone="success"
        />
        <StatCard
          label={t(locale, "common.pendingVerification")}
          value={formatBDTFor(pendingTotal, locale)}
          tone={pendingTotal ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "bills.count")}
          value={toLocaleDigits(bills.length, locale)}
          hint={t(locale, "bills.publishedHint")}
        />
      </div>

      {bills.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-10 w-10" />}
          title={t(locale, "bills.emptyTitle")}
          description={t(locale, "bills.emptyDesc")}
        />
      ) : (
        <div className="space-y-3">
          {bills.map((bill) => {
            const outstanding = Math.max(0, bill.total_paisa - bill.paid_paisa);
            return (
              <Card key={bill.id}>
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-semibold text-navy-900">
                        {monthLabelFor(bill.month, locale)}
                      </p>
                      <BillStatusBadge status={bill.status} locale={locale} />
                    </div>
                    <p className="mt-1 text-sm text-navy-500">
                      {bill.property_name}
                      {bill.room_name ? ` · ${bill.room_name}` : ""} ·{" "}
                      {t(locale, "common.due", { date: formatDateFor(bill.due_date, locale) })}
                    </p>
                    {bill.pending_paisa > 0 ? (
                      <p className="mt-1 text-xs text-violet-600">
                        {t(locale, "bills.pendingAmount", {
                          amount: formatBDTFor(bill.pending_paisa, locale),
                        })}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="text-right">
                      <p className="text-xs text-navy-400">{t(locale, "common.total")}</p>
                      <p className="text-lg font-semibold text-navy-900">
                        {formatBDTFor(bill.total_paisa, locale)}
                      </p>
                      {outstanding > 0 ? (
                        <p className="text-xs font-medium text-amber-700">
                          {t(locale, "bills.outstandingAmount", {
                            amount: formatBDTFor(outstanding, locale),
                          })}
                        </p>
                      ) : (
                        <p className="text-xs font-medium text-emerald-700">
                          {t(locale, "bills.fullyPaid")}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/portal/bills/${bill.id}`}
                      className={buttonClasses({ variant: "outline", size: "sm" })}
                    >
                      {t(locale, "bills.viewBill")}
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
