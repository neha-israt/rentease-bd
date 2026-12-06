import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getBillDetail } from "@/lib/queries/bills";
import { formatDate, formatDateTime, monthLabel, todayDhaka } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { PageHeader, StatCard, Alert, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { PublishButton, SendReminderButton } from "@/components/bills/bill-actions";
import { PaymentReviewActions } from "@/components/payments/payment-review-actions";
import { RecordPaymentForm } from "@/components/payments/record-payment-form";
import { DeleteButton } from "@/components/ui/delete-button";
import { buttonClasses } from "@/components/ui/button-classes";

export const metadata: Metadata = { title: "Bill detail" };

const METHOD_LABELS: Record<string, string> = {
  equal: "Equal split",
  custom: "Custom allocation",
};

export default async function BillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { landlord } = await requireLandlord();
  const { id } = await params;
  let detail;
  try {
    detail = getBillDetail(getDb(), id, { landlordId: landlord.id });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const { bill, tenant, property, room, items, submissions, payments, pending_paisa } = detail;
  const outstanding = Math.max(0, bill.total_paisa - bill.paid_paisa);
  const available = Math.max(0, bill.total_paisa - bill.paid_paisa - pending_paisa);
  let snapshot: { generatedAt?: string; expenses?: unknown[] } | null = null;
  try {
    snapshot = bill.calculation_snapshot ? JSON.parse(bill.calculation_snapshot) : null;
  } catch {
    snapshot = null;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/bills" className="mb-3 inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" /> All bills
        </Link>
        <PageHeader
          title={`${monthLabel(bill.month)} · ${tenant.full_name}`}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {property.name}
              {room ? ` · ${room.name}` : ""} · Due {formatDate(bill.due_date)} ·{" "}
              <BillStatusBadge status={bill.status} />
            </span>
          }
          actions={
            <>
              {bill.status === "draft" ? (
                <>
                  <PublishButton billId={bill.id} label="Publish bill" size="md" />
                  <DeleteButton url={`/api/bills/${bill.id}`} confirmText="Delete this draft bill?" label="Delete draft" redirectTo="/dashboard/bills" />
                </>
              ) : outstanding > 0 ? (
                <SendReminderButton billId={bill.id} />
              ) : null}
              <Link href={`/dashboard/tenants/${tenant.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                Tenant profile
              </Link>
            </>
          }
        />
      </div>

      {bill.status === "draft" ? (
        <Alert variant="warning" title="Draft — not visible to the tenant">
          Review the calculation below. Publishing makes the amounts immutable, notifies the tenant and allows payment submissions.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total payable" value={formatBDT(bill.total_paisa)} />
        <StatCard label="Approved payments" value={formatBDT(bill.paid_paisa)} tone="success" />
        <StatCard label="Pending verification" value={formatBDT(pending_paisa)} tone="warning" />
        <StatCard label="Outstanding" value={formatBDT(outstanding)} tone={outstanding > 0 ? "warning" : "success"} />
      </div>

      {bill.published_at && available > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Record payment received</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">
                Cash or offline payment. This approves it immediately, updates the ledger and creates a receipt.
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <RecordPaymentForm
              billId={bill.id}
              availablePaisa={available}
              defaultAmountPaisa={available}
              today={todayDhaka()}
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Bill breakdown</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">Each line explains how the tenant&apos;s share was calculated.</p>
            </div>
            <FileText className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>Item</Th>
                <Th>Method</Th>
                <Th>Calculation</Th>
                <Th className="text-right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <Td>
                    <p className="font-medium text-navy-900">{item.label}</p>
                    <p className="text-[11px] uppercase tracking-wide text-navy-400">{item.category.replace("_", " ")}</p>
                  </Td>
                  <Td>
                    {item.allocation_method ? (
                      <Badge variant={item.allocation_method === "equal" ? "info" : "purple"}>
                        {METHOD_LABELS[item.allocation_method] ?? item.allocation_method}
                      </Badge>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </Td>
                  <Td className="max-w-[320px] text-xs leading-relaxed text-navy-500">{item.calculation_note}</Td>
                  <Td className="whitespace-nowrap text-right font-medium">{formatBDT(item.amount_paisa)}</Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td colSpan={3} className="font-semibold text-navy-900">
                  Total payable
                </Td>
                <Td className="whitespace-nowrap text-right text-base font-semibold text-navy-900">{formatBDT(bill.total_paisa)}</Td>
              </tr>
            </tfoot>
          </TableWrap>
          <CardContent className="border-t border-navy-100 text-xs text-navy-400">
            {snapshot?.generatedAt ? (
              <p>
                Calculation snapshot generated {formatDateTime(snapshot.generatedAt)} · {snapshot.expenses?.length ?? 0} shared expense
                {snapshot.expenses?.length === 1 ? "" : "s"} included. Historical bills are never recalculated.
              </p>
            ) : (
              <p>This bill was stored with its original amounts. Future rent or expense changes do not alter it.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bill information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Tenant</span>
              <Link href={`/dashboard/tenants/${tenant.id}`} className="font-medium text-navy-900 hover:underline">
                {tenant.full_name}
              </Link>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Phone</span>
              <span className="font-medium text-navy-900">{tenant.phone}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Property</span>
              <span className="text-right font-medium text-navy-900">{property.name}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Room</span>
              <span className="font-medium text-navy-900">{room?.name ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Published</span>
              <span className="font-medium text-navy-900">{bill.published_at ? formatDateTime(bill.published_at) : "Not published"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Portal account</span>
              <span className="font-medium text-navy-900">{tenant.user_id ? "Activated" : "Not activated"}</span>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> Manual verification
              </p>
              <p className="mt-1">
                A tenant submitting a TrxID does not mark this bill paid. Only your approval creates an immutable payment entry.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Payment submissions</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Verify the TrxID in bKash/Nagad before approving.</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Submitted</Th>
              <Th>Amount</Th>
              <Th>Method / TrxID</Th>
              <Th>Payment date</Th>
              <Th>Status</Th>
              <Th>Proof</Th>
              <Th className="text-right">Review</Th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <EmptyRow colSpan={7}>No payment submissions for this bill.</EmptyRow>
            ) : (
              submissions.map((submission) => (
                <tr key={submission.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTime(submission.created_at)}</Td>
                  <Td className="whitespace-nowrap font-medium">{formatBDT(submission.amount_paisa)}</Td>
                  <Td>
                    <p className="capitalize">{submission.method.replace("_", " ")}</p>
                    <p className="font-mono text-xs text-navy-500">{submission.transaction_id}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(submission.payment_date)}</Td>
                  <Td>
                    <PaymentStatusBadge status={submission.status} />
                    {submission.rejection_reason ? (
                      <p className="mt-1 max-w-[220px] text-xs text-red-600">{submission.rejection_reason}</p>
                    ) : null}
                  </Td>
                  <Td>
                    {submission.screenshot_path ? (
                      <a
                        href={`/api/uploads/${submission.screenshot_path}`}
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
                    <div className="flex justify-end">
                      {submission.status === "pending" ? (
                        <PaymentReviewActions submissionId={submission.id} />
                      ) : (
                        <span className="text-xs text-navy-400">
                          {submission.reviewed_at ? formatDateTime(submission.reviewed_at) : "—"}
                        </span>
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
        <CardHeader>
          <div>
            <CardTitle>Approved payment ledger</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Immutable entries — approvals cannot be edited or deleted.</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Approved on</Th>
              <Th>Amount</Th>
              <Th>Method</Th>
              <Th>TrxID</Th>
              <Th>Payment date</Th>
              <Th>Receipt</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={6}>No approved payments yet.</EmptyRow>
            ) : (
              payments.map((payment) => (
                <tr key={payment.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTime(payment.created_at)}</Td>
                  <Td className="font-medium text-emerald-700">{formatBDT(payment.amount_paisa)}</Td>
                  <Td className="capitalize">{payment.method.replace("_", " ")}</Td>
                  <Td className="font-mono text-xs">{payment.transaction_id}</Td>
                  <Td className="whitespace-nowrap">{formatDate(payment.paid_at)}</Td>
                  <Td>
                    <Link href={`/receipts/${payment.id}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">
                      {payment.receipt_no ?? "View"}
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      {bill.published_at ? (
        <EmptyState
          title="Need to correct a published bill?"
          description="Published amounts are intentionally immutable for audit safety. Record an adjustment as a separate expense next month, or contact the tenant directly. Rejected submissions can be resubmitted."
        />
      ) : null}
    </div>
  );
}
