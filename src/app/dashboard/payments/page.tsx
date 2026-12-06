import Link from "next/link";
import type { Metadata } from "next";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { listPayments, listSubmissions } from "@/lib/queries/bills";
import { monthOptionsFor } from "@/lib/dates";
import {
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  methodLabel,
  monthLabelFor,
  t,
  toLocaleDigits,
  type Locale,
} from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { PaymentReviewActions } from "@/components/payments/payment-review-actions";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.payments.title") };
}

const TABS = [
  { value: "pending", key: "ld.pendingVerification" },
  { value: "approved", key: "ld.approved" },
  { value: "rejected", key: "ld.rejected" },
  { value: "all", key: "ld.payments.allSubmissions" },
] as const;

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; month?: string; property?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  // "all" is an explicit tab; a missing status still defaults to pending.
  const activeTab = params.status ?? "pending";
  const status = activeTab === "all" ? "" : activeTab;
  const month = params.month || "";
  const propertyId = params.property || undefined;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const submissions = listSubmissions(db, landlord.id, {
    status: status || undefined,
    month: month || undefined,
    propertyId,
  });
  const pending = listSubmissions(db, landlord.id, { status: "pending", propertyId });
  const pendingAmount = pending.reduce((a, b) => a + b.amount_paisa, 0);
  const filteredAmount = submissions.reduce((a, b) => a + b.amount_paisa, 0);
  const payments = listPayments(db, landlord.id, { month: month || undefined, propertyId });

  function tabHref(value: string) {
    const q = new URLSearchParams();
    q.set("status", value);
    if (month) q.set("month", month);
    if (propertyId) q.set("property", propertyId);
    return `/dashboard/payments?${q.toString()}`;
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t(locale, "ld.payments.title")} description={t(locale, "ld.payments.description")} />

      {pending.length > 0 ? (
        <Alert
          variant="warning"
          title={t(locale, pending.length === 1 ? "ld.payments.alertTitle" : "ld.payments.alertTitleMany", {
            count: toLocaleDigits(pending.length, locale),
            amount: formatBDTFor(pendingAmount, locale),
          })}
        >
          {t(locale, "ld.payments.alertBody")}
        </Alert>
      ) : (
        <Alert variant="success" title={t(locale, "ld.payments.noPendingTitle")}>
          {t(locale, "ld.payments.noPendingBody")}
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "ld.payments.pendingApprovals")}
          value={toLocaleDigits(pending.length, locale)}
          tone={pending.length ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "ld.payments.pendingAmount")}
          value={formatBDTFor(pendingAmount, locale)}
          tone={pendingAmount ? "warning" : "default"}
        />
        <StatCard
          label={t(locale, "ld.payments.submissionsInView")}
          value={toLocaleDigits(submissions.length, locale)}
          hint={t(locale, "ld.payments.total", { amount: formatBDTFor(filteredAmount, locale) })}
        />
        <StatCard
          label={t(locale, "ld.payments.approvedEntries")}
          value={toLocaleDigits(payments.length, locale)}
          hint={month ? monthLabelFor(month, locale) : t(locale, "ld.allMonths")}
          tone="success"
        />
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-navy-100 bg-white p-1 shadow-card">
        {TABS.map((tab) => {
          const active = activeTab === tab.value;
          return (
            <Link
              key={tab.value}
              href={tabHref(tab.value)}
              className={cn(
                "rounded-lg px-3 py-2 text-xs font-medium transition",
                active
                  ? "bg-navy-900 text-white dark:bg-brand-600"
                  : "text-navy-500 hover:bg-navy-50 hover:text-navy-900",
              )}
            >
              {t(locale, tab.key)}
              {tab.value === "pending" && pending.length > 0 ? (
                <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">
                  {toLocaleDigits(pending.length, locale)}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <LandlordFilters
        basePath="/dashboard/payments"
        month={month}
        monthOptions={monthOptionsFor(18, locale)}
        allowAllMonths
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
        extra={<input type="hidden" name="status" value={activeTab} />}
        locale={locale}
      />

      <Card>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.submitted")}</Th>
              <Th>{t(locale, "ld.tenant")}</Th>
              <Th>{t(locale, "ld.bill")}</Th>
              <Th>{t(locale, "ld.amount")}</Th>
              <Th>{t(locale, "ld.methodTrx")}</Th>
              <Th>{t(locale, "ld.paymentDate")}</Th>
              <Th>{t(locale, "ld.proof")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th className="text-right">{t(locale, "ld.review")}</Th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <EmptyRow colSpan={9}>{t(locale, "ld.payments.noSubmissionsView")}</EmptyRow>
            ) : (
              submissions.map((s) => (
                <tr key={s.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTimeFor(s.created_at, locale)}</Td>
                  <Td>
                    <p className="font-medium text-navy-900">{s.tenant_name}</p>
                    <p className="text-xs text-navy-400">{s.tenant_phone}</p>
                  </Td>
                  <Td>
                    <Link href={`/dashboard/bills/${s.bill_id}`} className="font-medium hover:underline">
                      {monthLabelFor(s.bill_month, locale)}
                    </Link>
                    <p className="text-xs text-navy-400">
                      {s.property_name}
                      {s.room_name ? ` · ${s.room_name}` : ""}
                    </p>
                  </Td>
                  <Td className="whitespace-nowrap font-semibold">{formatBDTFor(s.amount_paisa, locale)}</Td>
                  <Td>
                    <p>{methodLabel(locale, s.method)}</p>
                    <p className="font-mono text-xs text-navy-500">{s.transaction_id}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateFor(s.payment_date, locale)}</Td>
                  <Td>
                    {s.screenshot_path ? (
                      <a
                        href={`/api/uploads/${s.screenshot_path}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                      >
                        {t(locale, "ld.view")} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">{t(locale, "ld.none")}</span>
                    )}
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={s.status} locale={locale} />
                    {s.rejection_reason ? <p className="mt-1 max-w-[200px] text-xs text-red-600">{s.rejection_reason}</p> : null}
                  </Td>
                  <Td>
                    <div className="flex justify-end">
                      {s.status === "pending" ? (
                        <PaymentReviewActions submissionId={s.id} />
                      ) : (
                        <span className="text-xs text-navy-400">{s.reviewed_at ? formatDateTimeFor(s.reviewed_at, locale) : "—"}</span>
                      )}
                    </div>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      <Card>
        <div className="flex items-center justify-between border-b border-navy-100 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-navy-900">{t(locale, "ld.payments.ledger")}</h3>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.payments.ledgerDesc")}</p>
          </div>
          <ShieldCheck className="h-5 w-5 text-brand-600" />
        </div>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.approved")}</Th>
              <Th>{t(locale, "ld.tenant")}</Th>
              <Th>{t(locale, "ld.bill")}</Th>
              <Th>{t(locale, "ld.amount")}</Th>
              <Th>{t(locale, "ld.method")}</Th>
              <Th>{t(locale, "ld.trxId")}</Th>
              <Th>{t(locale, "ld.paymentDate")}</Th>
              <Th>{t(locale, "ld.receipt")}</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={8}>{t(locale, "ld.payments.noApproved")}</EmptyRow>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTimeFor(p.created_at, locale)}</Td>
                  <Td className="font-medium text-navy-900">{p.tenant_name}</Td>
                  <Td>
                    <Link href={`/dashboard/bills/${p.bill_id}`} className="hover:underline">
                      {monthLabelFor(p.month, locale)}
                    </Link>
                    <p className="text-xs text-navy-400">{p.property_name}</p>
                  </Td>
                  <Td className="font-medium text-emerald-700">{formatBDTFor(p.amount_paisa, locale)}</Td>
                  <Td>{methodLabel(locale, p.method)}</Td>
                  <Td className="font-mono text-xs">{p.transaction_id}</Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateFor(p.paid_at, locale)}</Td>
                  <Td>
                    <Link href={`/receipts/${p.id}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">
                      {p.receipt_no ?? t(locale, "ld.view")}
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      {submissions.length === 0 && status === "" ? (
        <EmptyState title={t(locale, "ld.payments.emptyTitle")} description={t(locale, "ld.payments.emptyDesc")} />
      ) : null}
    </div>
  );
}
