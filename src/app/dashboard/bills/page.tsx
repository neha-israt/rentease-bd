import Link from "next/link";
import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { listBills } from "@/lib/queries/bills";
import { currentMonth, formatDate, monthLabel, monthOptions } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { BILL_STATUSES } from "@/lib/constants";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { BillStatusBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { GenerateBillsDialog } from "@/components/bills/generate-bills-dialog";
import { PublishButton, SendReminderButton } from "@/components/bills/bill-actions";
import { DeleteButton } from "@/components/ui/delete-button";
import { t } from "@/lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "lnav.bills") };
}

export default async function BillsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; property?: string; status?: string; search?: string }>;
}) {
  const { landlord } = await requireLandlord();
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
        title="Monthly Bills"
        description="Generate draft bills, review calculations, then publish. Published bills are immutable."
        actions={
          <>
            {propertyId && draftCount > 0 ? (
              <PublishButton propertyId={propertyId} month={month} label={`Publish ${draftCount} draft${draftCount === 1 ? "" : "s"}`} size="md" />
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
        monthOptions={monthOptions(18)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        status={status}
        statusOptions={BILL_STATUSES.map((s) => ({ value: s.value, label: s.label }))}
        search={params.search ?? ""}
        searchPlaceholder="Tenant or property"
      />

      {draftCount > 0 && !propertyId ? (
        <Alert variant="warning">
          {draftCount} draft bill{draftCount === 1 ? "" : "s"} in this view. Select a property to publish all drafts at once, or publish them individually.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Billed" value={formatBDT(totals.billed)} hint={`${monthLabel(month)} · published bills`} />
        <StatCard label="Collected" value={formatBDT(totals.collected)} tone="success" hint="Approved payments only" />
        <StatCard label="Outstanding" value={formatBDT(totals.outstanding)} tone="warning" hint="Pending proofs still count until approved" />
        <StatCard label="Pending verification" value={formatBDT(totals.pending)} tone="warning" hint="Reserved until reviewed" />
      </div>

      {bills.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="h-10 w-10" />}
          title="No bills for this view"
          description="Generate draft bills for a property and month. Expenses must be entered first if you want utilities included."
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
                <Th>Tenant</Th>
                <Th>Property / room</Th>
                <Th>Month</Th>
                <Th>Total</Th>
                <Th>Paid</Th>
                <Th>Outstanding</Th>
                <Th>Status</Th>
                <Th>Due</Th>
                <Th className="text-right">Actions</Th>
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
                      <p className="text-[11px] text-violet-600">{formatBDT(bill.pending_paisa)} pending</p>
                    ) : null}
                  </Td>
                  <Td>
                    <p>{bill.property_name}</p>
                    <p className="text-xs text-navy-400">{bill.room_name ?? "—"}</p>
                  </Td>
                  <Td className="whitespace-nowrap">{monthLabel(bill.month)}</Td>
                  <Td className="whitespace-nowrap font-medium">{formatBDT(bill.total_paisa)}</Td>
                  <Td className="whitespace-nowrap">{formatBDT(bill.paid_paisa)}</Td>
                  <Td className={`whitespace-nowrap ${bill.total_paisa - bill.paid_paisa > 0 ? "font-medium text-amber-700" : ""}`}>
                    {formatBDT(Math.max(0, bill.total_paisa - bill.paid_paisa))}
                  </Td>
                  <Td><BillStatusBadge status={bill.status} /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatDate(bill.due_date)}</Td>
                  <Td>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <Link href={`/dashboard/bills/${bill.id}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                        View
                      </Link>
                      {bill.status === "draft" ? (
                        <>
                          <PublishButton billId={bill.id} label="Publish" />
                          <DeleteButton
                            url={`/api/bills/${bill.id}`}
                            confirmText="Delete this draft bill? It can be regenerated."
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
