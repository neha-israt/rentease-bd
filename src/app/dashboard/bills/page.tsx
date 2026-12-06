import Link from "next/link";
import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { listBills } from "@/lib/queries/bills";
import { currentMonth, monthOptionsFor } from "@/lib/dates";
import { BILL_STATUSES } from "@/lib/constants";
import { billStatusLabel, formatBDTFor, formatDateFor, monthLabelFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { BillStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { GenerateBillsDialog } from "@/components/bills/generate-bills-dialog";
import { PublishButton, SendReminderButton } from "@/components/bills/bill-actions";
import { DeleteButton } from "@/components/ui/delete-button";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "lnav.bills") };
}

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string; status?: string; search?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  const month = params.month || currentMonth();
  const propertyId = params.property || undefined;
  const status = params.status || undefined;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const bills = listBills(db, landlord.id, { month, propertyId, status, search: params.search });

  const totals = bills.reduce(
    (acc, b) => ({
      billed: acc.billed + (b.status === "draft" ? 0 : b.total_paisa),
      collected: acc.collected + (b.status === "draft" ? 0 : b.paid_paisa),
      outstanding: acc.outstanding + (b.status === "draft" ? 0 : Math.max(0, b.total_paisa - b.paid_paisa)),
      pending: acc.pending + b.pending_paisa,
    }),
    { billed: 0, collected: 0, outstanding: 0, pending: 0 },
  );
  const draftCount = bills.filter((b) => b.status === "draft").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.bills.title")}
        description={t(locale, "ld.bills.description")}
        actions={
          <>
            {propertyId && draftCount > 0 ? (
              <PublishButton
                propertyId={propertyId}
                month={month}
                label={t(locale, draftCount === 1 ? "ld.bills.publishDrafts" : "ld.bills.publishDraftsMany", {
                  count: toLocaleDigits(draftCount, locale),
                })}
                size="md"
              />
            ) : null}
            <GenerateBillsDialog
              properties={properties.map((p) => ({ id: p.id, name: p.name }))}
              defaultMonth={month}
              defaultPropertyId={propertyId}
            />
          </>
        }
      />

      <LandlordFilters
        basePath="/dashboard/bills"
        month={month}
        monthOptions={monthOptionsFor(18, locale)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        status={status}
        statusOptions={BILL_STATUSES.map((s) => ({ value: s.value, label: billStatusLabel(locale, s.value) }))}
        search={params.search ?? ""}
        searchPlaceholder={t(locale, "ld.bills.searchPlaceholder")}
        locale={locale}
      />

      {draftCount > 0 && !propertyId ? (
        <Alert variant="warning">
          {t(locale, draftCount === 1 ? "ld.bills.draftAlert" : "ld.bills.draftAlertMany", {
            count: toLocaleDigits(draftCount, locale),
          })}
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "ld.bills.billed")}
          value={formatBDTFor(totals.billed, locale)}
          hint={t(locale, "ld.bills.billedHint", { month: monthLabelFor(month, locale) })}
        />
        <StatCard
          label={t(locale, "ld.bills.collected")}
          value={formatBDTFor(totals.collected, locale)}
          tone="success"
          hint={t(locale, "ld.bills.collectedHint")}
        />
        <StatCard
          label={t(locale, "ld.outstanding")}
          value={formatBDTFor(totals.outstanding, locale)}
          tone="warning"
          hint={t(locale, "ld.bills.outstandingHint")}
        />
        <StatCard
          label={t(locale, "ld.pendingVerification")}
          value={formatBDTFor(totals.pending, locale)}
          tone="warning"
          hint={t(locale, "ld.bills.pendingHint")}
        />
      </div>

      {bills.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-10 w-10" />}
          title={t(locale, "ld.bills.emptyTitle")}
          description={t(locale, "ld.bills.emptyDesc")}
          action={
            <GenerateBillsDialog
              properties={properties.map((p) => ({ id: p.id, name: p.name }))}
              defaultMonth={month}
              defaultPropertyId={propertyId}
            />
          }
        />
      ) : (
        <Card>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.tenant")}</Th>
                <Th>{t(locale, "ld.bills.propertyRoom")}</Th>
                <Th>{t(locale, "ld.month")}</Th>
                <Th>{t(locale, "ld.total")}</Th>
                <Th>{t(locale, "ld.paid")}</Th>
                <Th>{t(locale, "ld.outstanding")}</Th>
                <Th>{t(locale, "ld.status")}</Th>
                <Th>{t(locale, "ld.due")}</Th>
                <Th className="text-right">{t(locale, "ld.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <Td>
                    <Link href={`/dashboard/bills/${bill.id}`} className="font-medium text-navy-900 hover:underline">
                      {bill.tenant_name}
                    </Link>
                    {bill.pending_paisa > 0 ? (
                      <p className="text-[11px] text-violet-600">
                        {t(locale, "ld.pendingAmount", { amount: formatBDTFor(bill.pending_paisa, locale) })}
                      </p>
                    ) : null}
                  </Td>
                  <Td>
                    <p>{bill.property_name}</p>
                    <p className="text-xs text-navy-400">{bill.room_name ?? "—"}</p>
                  </Td>
                  <Td className="whitespace-nowrap">{monthLabelFor(bill.month, locale)}</Td>
                  <Td className="whitespace-nowrap font-medium">{formatBDTFor(bill.total_paisa, locale)}</Td>
                  <Td className="whitespace-nowrap">{formatBDTFor(bill.paid_paisa, locale)}</Td>
                  <Td className={`whitespace-nowrap ${bill.total_paisa - bill.paid_paisa > 0 ? "font-medium text-amber-700" : ""}`}>
                    {formatBDTFor(Math.max(0, bill.total_paisa - bill.paid_paisa), locale)}
                  </Td>
                  <Td><BillStatusBadge status={bill.status} locale={locale} /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateFor(bill.due_date, locale)}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <Link href={`/dashboard/bills/${bill.id}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                        {t(locale, "ld.view")}
                      </Link>
                      {bill.status === "draft" ? (
                        <>
                          <PublishButton billId={bill.id} label={t(locale, "ld.bills.publish")} />
                          <DeleteButton
                            url={`/api/bills/${bill.id}`}
                            confirmText={t(locale, "ld.bills.deleteConfirm")}
                            label=""
                          />
                        </>
                      ) : bill.total_paisa - bill.paid_paisa > 0 ? (
                        <SendReminderButton billId={bill.id} />
                      ) : null}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>
      )}
    </div>
  );
}
