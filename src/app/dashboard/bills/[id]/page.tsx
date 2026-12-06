import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getBillDetail } from "@/lib/queries/bills";
import { todayDhaka } from "@/lib/dates";
import { billItemLabel, billItemNote, parseBillSnapshot } from "@/lib/bill-text";
import {
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  categoryLabel,
  monthLabelFor,
  methodLabel,
  t,
  toLocaleDigits,
  type Locale,
} from "@/lib/i18n";
import { PageHeader, StatCard, Alert, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, PaymentStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { PublishButton, SendReminderButton } from "@/components/bills/bill-actions";
import { PaymentReviewActions } from "@/components/payments/payment-review-actions";
import { RecordPaymentForm } from "@/components/payments/record-payment-form";
import { DeleteButton } from "@/components/ui/delete-button";
import { buttonClasses } from "@/components/ui/button-classes";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.bill") };
}

export default async function BillDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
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
  const snapshot = parseBillSnapshot(bill.calculation_snapshot);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/bills" className="mb-3 inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" /> {t(locale, "ld.bill.all")}
        </Link>
        <PageHeader
          title={`${monthLabelFor(bill.month, locale)} · ${tenant.full_name}`}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {property.name}
              {room ? ` · ${room.name}` : ""} · {t(locale, "ld.bill.due", { date: formatDateFor(bill.due_date, locale) })} ·{" "}
              <BillStatusBadge status={bill.status} locale={locale} />
            </span>
          }
          actions={
            <>
              {bill.status === "draft" ? (
                <>
                  <PublishButton billId={bill.id} label={t(locale, "ld.bill.publish")} size="md" />
                  <DeleteButton
                    url={`/api/bills/${bill.id}`}
                    confirmText={t(locale, "ld.bill.deleteConfirm")}
                    label={t(locale, "ld.bill.deleteDraft")}
                    redirectTo="/dashboard/bills"
                  />
                </>
              ) : outstanding > 0 ? (
                <SendReminderButton billId={bill.id} />
              ) : null}
              <Link href={`/dashboard/tenants/${tenant.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
                {t(locale, "ld.bill.tenantProfile")}
              </Link>
            </>
          }
        />
      </div>

      {bill.status === "draft" ? (
        <Alert variant="warning" title={t(locale, "ld.bill.draftTitle")}>
          {t(locale, "ld.bill.draftBody")}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t(locale, "ld.bill.totalPayable")} value={formatBDTFor(bill.total_paisa, locale)} />
        <StatCard label={t(locale, "ld.tenant.approvedPayments")} value={formatBDTFor(bill.paid_paisa, locale)} tone="success" />
        <StatCard label={t(locale, "ld.pendingVerification")} value={formatBDTFor(pending_paisa, locale)} tone="warning" />
        <StatCard label={t(locale, "ld.outstanding")} value={formatBDTFor(outstanding, locale)} tone={outstanding > 0 ? "warning" : "success"} />
      </div>

      {bill.published_at && available > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.bill.recordPayment")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.bill.recordPaymentDesc")}</p>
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
              <CardTitle>{t(locale, "ld.bill.breakdown")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.bill.breakdownDesc")}</p>
            </div>
            <FileText className="h-4 w-4 text-navy-400" />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.expense.label")}</Th>
                <Th>{t(locale, "ld.method")}</Th>
                <Th>{t(locale, "ld.bill.calculation")}</Th>
                <Th className="text-right">{t(locale, "ld.amount")}</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <Td>
                    <p className="font-medium text-navy-900">{billItemLabel(locale, item)}</p>
                    <p className="text-[11px] uppercase tracking-wide text-navy-400">{categoryLabel(locale, item.category)}</p>
                  </Td>
                  <Td>
                    {item.allocation_method ? (
                      <Badge variant={item.allocation_method === "equal" ? "info" : "purple"}>
                        {item.allocation_method === "equal" ? t(locale, "ld.bill.equalSplit") : t(locale, "ld.bill.customAllocation")}
                      </Badge>
                    ) : (
                      <span className="text-xs text-navy-400">—</span>
                    )}
                  </Td>
                  <Td className="max-w-[320px] text-xs leading-relaxed text-navy-500">
                    {billItemNote(locale, item, {
                      snapshot,
                      tenantName: tenant.full_name,
                      roomName: room?.name ?? null,
                    })}
                  </Td>
                  <Td className="whitespace-nowrap text-right font-medium">{formatBDTFor(item.amount_paisa, locale)}</Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td colSpan={3} className="font-semibold text-navy-900">
                  {t(locale, "ld.bill.totalPayable")}
                </Td>
                <Td className="whitespace-nowrap text-right text-base font-semibold text-navy-900">
                  {formatBDTFor(bill.total_paisa, locale)}
                </Td>
              </tr>
            </tfoot>
          </TableWrap>
          <CardContent className="border-t border-navy-100 text-xs text-navy-400">
            {snapshot?.generatedAt ? (
              <p>
                {t(locale, (snapshot.expenses?.length ?? 0) === 1 ? "ld.bill.snapshot" : "ld.bill.snapshotMany", {
                  datetime: formatDateTimeFor(snapshot.generatedAt, locale),
                  count: toLocaleDigits(snapshot.expenses?.length ?? 0, locale),
                })}
              </p>
            ) : (
              <p>{t(locale, "ld.bill.storedOriginal")}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "ld.bill.information")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.tenant")}</span>
              <Link href={`/dashboard/tenants/${tenant.id}`} className="font-medium text-navy-900 hover:underline">
                {tenant.full_name}
              </Link>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.phone")}</span>
              <span className="font-medium text-navy-900">{tenant.phone}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.property")}</span>
              <span className="text-right font-medium text-navy-900">{property.name}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.room")}</span>
              <span className="font-medium text-navy-900">{room?.name ?? "—"}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.bill.published")}</span>
              <span className="font-medium text-navy-900">
                {bill.published_at ? formatDateTimeFor(bill.published_at, locale) : t(locale, "ld.bill.notPublished")}
              </span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.bill.portalAccount")}</span>
              <span className="font-medium text-navy-900">
                {tenant.user_id ? t(locale, "ld.activated") : t(locale, "ld.notActivated")}
              </span>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> {t(locale, "ld.bill.manualVerification")}
              </p>
              <p className="mt-1">{t(locale, "ld.bill.manualVerificationBody")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "ld.bill.submissions")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.bill.submissionsDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.submitted")}</Th>
              <Th>{t(locale, "ld.amount")}</Th>
              <Th>{t(locale, "ld.methodTrx")}</Th>
              <Th>{t(locale, "ld.paymentDate")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th>{t(locale, "ld.proof")}</Th>
              <Th className="text-right">{t(locale, "ld.review")}</Th>
            </tr>
          </thead>
          <tbody>
            {submissions.length === 0 ? (
              <EmptyRow colSpan={7}>{t(locale, "ld.bill.noSubmissions")}</EmptyRow>
            ) : (
              submissions.map((submission) => (
                <tr key={submission.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTimeFor(submission.created_at, locale)}</Td>
                  <Td className="whitespace-nowrap font-medium">{formatBDTFor(submission.amount_paisa, locale)}</Td>
                  <Td>
                    <p>{methodLabel(locale, submission.method)}</p>
                    <p className="font-mono text-xs text-navy-500">{submission.transaction_id}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateFor(submission.payment_date, locale)}</Td>
                  <Td>
                    <PaymentStatusBadge status={submission.status} locale={locale} />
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
                        {t(locale, "ld.view")} <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-xs text-navy-400">{t(locale, "ld.none")}</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex justify-end">
                      {submission.status === "pending" ? (
                        <PaymentReviewActions submissionId={submission.id} />
                      ) : (
                        <span className="text-xs text-navy-400">
                          {submission.reviewed_at ? formatDateTimeFor(submission.reviewed_at, locale) : "—"}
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
            <CardTitle>{t(locale, "ld.payments.ledger")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.payments.ledgerDesc")}</p>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.bill.approvedOn")}</Th>
              <Th>{t(locale, "ld.amount")}</Th>
              <Th>{t(locale, "ld.method")}</Th>
              <Th>{t(locale, "ld.trxId")}</Th>
              <Th>{t(locale, "ld.paymentDate")}</Th>
              <Th>{t(locale, "ld.receipt")}</Th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <EmptyRow colSpan={6}>{t(locale, "ld.bill.noApproved")}</EmptyRow>
            ) : (
              payments.map((payment) => (
                <tr key={payment.id}>
                  <Td className="whitespace-nowrap text-xs text-navy-500">{formatDateTimeFor(payment.created_at, locale)}</Td>
                  <Td className="font-medium text-emerald-700">{formatBDTFor(payment.amount_paisa, locale)}</Td>
                  <Td>{methodLabel(locale, payment.method)}</Td>
                  <Td className="font-mono text-xs">{payment.transaction_id}</Td>
                  <Td className="whitespace-nowrap">{formatDateFor(payment.paid_at, locale)}</Td>
                  <Td>
                    <Link href={`/receipts/${payment.id}`} className="font-mono text-xs font-semibold text-brand-700 hover:underline">
                      {payment.receipt_no ?? t(locale, "ld.view")}
                    </Link>
                  </Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      {bill.published_at ? (
        <EmptyState title={t(locale, "ld.bill.correctTitle")} description={t(locale, "ld.bill.correctBody")} />
      ) : null}
    </div>
  );
}
