import Link from "next/link";
import type { Metadata } from "next";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { listPayments, listSubmissions } from "@/lib/queries/bills";
import { currentMonth, formatDate, formatDateTime, monthLabel, monthOptions } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { PaymentReviewActions } from "@/components/payments/payment-review-actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments" };

const TABS = [
  { value: "pending", label: "Pending verification" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All submissions" },
];

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; month?: string; property?: string }>;
}) {
  const { landlord } = await requireLandlord();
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
      <PageHeader
        title="Payments"
        description="Verify bKash/Nagad TrxIDs and approve or reject tenant submissions. Only approvals update the ledger."
      />

      {pending.length > 0 ? (
        <Alert variant="warning" title={`${pending.length} submission${pending.length === 1 ? "" : "s"} awaiting verification · ${formatBDT(pendingAmount)}`}>
          Check the transaction in your bKash/Nagad statement before approving. A submitted TrxID is not proof of payment.
        </Alert>
      ) : (
        <Alert variant="success" title="No pending payment approvals">
          All submitted payments have been reviewed.
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pending approvals" value={pending.length} tone={pending.length ? "warning" : "default"} />
        <StatCard label="Pending amount" value={formatBDT(pendingAmount)} tone={pendingAmount ? "warning" : "default"} />
        <StatCard label="Submissions in view" value={submissions.length} hint={`${formatBDT(filteredAmount)} total`} />
        <StatCard label="Approved ledger entries" value={payments.length} hint={month ? monthLabel(month) : "All months"} tone="success" />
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
              {tab.label}
              {tab.value === "pending" && pending.length > 0 ? (
                <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">
                  {pending.length}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>

      <LandlordFilters
        basePath="/dashboard/payments"
        month={month}
        monthOptions={monthOptions(18)}
        allowAllMonths
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
        extra={<input type="hidden" name="status" value={activeTab} />}
      />

      <Card>
        <TableWrap>
          <thead>
            <tr>
              <Th>Submitted</Th>
              <Th>Tenant</Th>
              <Th>Bill</Th>
              <Th>Amount</Th>
              <Th>Method / TrxID</Th>
              <Th>Payment date</Th>
              <Th>Proof</Th>
              <Th>Status</Th>
              <Th className="text-right">Review</Th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <EmptyRow colSpan={9}>No payment submissions in this view.</EmptyRow>
            ) : (
              submissions.map((s) => (
                <tr key={s.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTime(s.created_at)}</Td>
                  <Td>
                    <p className="font-medium text-navy-900">{s.tenant_name}</p>
                    <p className="text-xs text-navy-400">{s.tenant_phone}</p>
                  </Td>
                  <Td>
                    <Link href={`/dashboard/bills/${s.bill_id}`} className="font-medium hover:underline">
                      {monthLabel(s.bill_month)}
                    </Link>
                    <p className="text-xs text-navy-400">
                      {s.property_name}
                      {s.room_name ? ` · ${s.room_name}` : ""}
                    </p>
                  </Td>
                  <Td className="whitespace-nowrap font-semibold">{formatBDT(s.amount_paisa)}</Td>
                  <Td>
                    <p className="capitalize">{s.method.replace("_", " ")}</p>
                    <p className="font-mono text-xs text-navy-500">{s.transaction_id}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(s.payment_date)}</Td>
                  <Td>
                    {s.screenshot_path ? (
                      <a
                        href={`/api/uploads/${s.screenshot_path}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
                      >
                        View <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">None</span>
                    )}
                  </Td>
                  <Td>
                    <PaymentStatusBadge status={s.status} />
                    {s.rejection_reason ? <p className="mt-1 max-w-[200px] text-xs text-red-600">{s.rejection_reason}</p> : null}
                  </Td>
                  <Td>
                    <div className="flex justify-end">
                      {s.status === "pending" ? (
                        <PaymentReviewActions submissionId={s.id} />
                      ) : (
                        <span className="text-xs text-navy-400">{s.reviewed_at ? formatDateTime(s.reviewed_at) : "—"}</span>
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
            <h3 className="text-base font-semibold text-navy-900">Approved payment ledger</h3>
            <p className="mt-0.5 text-sm text-navy-500">Immutable entries created only when you approve a submission.</p>
          </div>
          <ShieldCheck className="h-5 w-5 text-brand-600" />
        </div>
        <TableWrap>
          <thead>
            <tr>
              <Th>Approved</Th>
              <Th>Tenant</Th>
              <Th>Bill</Th>
              <Th>Amount</Th>
              <Th>Method</Th>
              <Th>TrxID</Th>
              <Th>Payment date</Th>
              <Th>Receipt</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={8}>No approved payments for this filter.</EmptyRow>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTime(p.created_at)}</Td>
                  <Td className="font-medium text-navy-900">{p.tenant_name}</Td>
                  <Td>
                    <Link href={`/dashboard/bills/${p.bill_id}`} className="hover:underline">
                      {monthLabel(p.month)}
                    </Link>
                    <p className="text-xs text-navy-400">{p.property_name}</p>
                  </Td>
                  <Td className="font-medium text-emerald-700">{formatBDT(p.amount_paisa)}</Td>
                  <Td className="capitalize">{p.method.replace("_", " ")}</Td>
                  <Td className="font-mono text-xs">{p.transaction_id}</Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(p.paid_at)}</Td>
                  <Td>
                    <Link href={`/receipts/${p.id}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">
                      {p.receipt_no ?? "View"}
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      {submissions.length === 0 && status === "" ? (
        <EmptyState title="No submissions" description="Tenants can submit bKash/Nagad TrxIDs from their bill page after activation." />
      ) : null}
    </div>
  );
}
