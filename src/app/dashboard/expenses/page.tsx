import Link from "next/link";
import type { Metadata } from "next";
import { Receipt, Users } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { eligibleTenants, previousDues } from "@/lib/services/billing";
import { expensesLocked, listExpenses } from "@/lib/services/expenses";
import { calculateBills, BillingError } from "@/lib/billing/engine";
import { currentMonth, monthLabel, monthOptions } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { ExpenseManager } from "@/components/expenses/expense-manager";
import { GenerateBillsDialog } from "@/components/bills/generate-bills-dialog";
import { buttonClasses } from "@/components/ui/button-classes";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; month?: string }>;
}) {
  const { landlord } = await requireLandlord();
  const params = await searchParams;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const propertyId = params.property && properties.some((p) => p.id === params.property) ? params.property : properties[0]?.id;
  const month = params.month || currentMonth();

  if (!propertyId) {
    return (
      <div className="space-y-6">
        <PageHeader title="Expenses" description="Enter monthly utility and shared expenses per property." />
        <EmptyState
          icon={<Receipt className="h-10 w-10" />}
          title="Create a property first"
          description="Expenses are entered per property and month, then allocated to active tenants."
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              Add a property
            </Link>
          }
        />
      </div>
    );
  }

  const property = properties.find((p) => p.id === propertyId)!;
  const tenants = eligibleTenants(db, propertyId, month);
  const expenses = listExpenses(db, propertyId, month);
  const locked = expensesLocked(db, propertyId, month);
  const dues = previousDues(db, landlord.id, tenants.map((t) => t.id), month);
  let preview: ReturnType<typeof calculateBills> | null = null;
  let previewError = "";
  if (tenants.length > 0) {
    try {
      preview = calculateBills({
        month,
        tenants,
        expenses: expenses.map((e) => ({
          id: e.id,
          category: e.category,
          label: e.label || e.category,
          amountPaisa: e.amount_paisa,
          allocationMethod: e.allocation_method,
          customAllocations: e.allocations.map((a) => ({ tenantId: a.tenant_id, amountPaisa: a.amount_paisa })),
        })),
        previousDueByTenant: dues,
      });
    } catch (error) {
      previewError = error instanceof BillingError ? error.message : "Could not calculate preview";
    }
  }
  const totalExpenses = expenses.reduce((a, b) => a + b.amount_paisa, 0);
  const activeCategories = EXPENSE_CATEGORIES.filter((c) =>
    (preview?.tenants ?? []).some((t) => t.categoryTotals[c.value] > 0),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Enter shared costs for the property. Bills split them equally or by your custom allocation."
        actions={
          <GenerateBillsDialog
            properties={properties.map((p) => ({ id: p.id, name: p.name }))}
            defaultMonth={month}
            defaultPropertyId={propertyId}
            label="Generate bills"
          />
        }
      />

      <LandlordFilters
        basePath="/dashboard/expenses"
        month={month}
        monthOptions={monthOptions(15)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total expenses" value={formatBDT(totalExpenses)} hint={`${expenses.length} line item${expenses.length === 1 ? "" : "s"}`} icon={<Receipt className="h-4 w-4" />} />
        <StatCard label="Eligible tenants" value={tenants.length} hint={monthLabel(month)} icon={<Users className="h-4 w-4" />} />
        <StatCard
          label="Per-tenant utilities"
          value={tenants.length ? formatBDT(Math.round(totalExpenses / tenants.length)) : "—"}
          hint="Approximate equal share"
        />
        <StatCard label="Billing status" value={locked ? "Published" : "Open"} hint={locked ? "Expenses locked" : "Safe to edit"} tone={locked ? "warning" : "success"} />
      </div>

      {previewError ? <Alert variant="error">{previewError}</Alert> : null}

      <ExpenseManager
        propertyId={propertyId}
        month={month}
        expenses={expenses.map((e) => ({
          id: e.id,
          category: e.category,
          label: e.label,
          amount_paisa: e.amount_paisa,
          allocation_method: e.allocation_method,
          notes: e.notes,
          allocations: e.allocations,
        }))}
        tenants={tenants.map((t) => ({ id: t.id, name: t.name, roomName: t.roomName }))}
        locked={locked}
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Bill preview for {monthLabel(month)}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">
              Live preview using current expenses, rent, eligible tenants and previous outstanding balances. Actual bills are created as drafts.
            </p>
          </div>
          <Badge variant="outline">{property.name}</Badge>
        </CardHeader>
        {tenants.length === 0 ? (
          <CardContent>
            <Alert variant="info">No eligible tenants for this month. Active tenants need a room assignment and a move-in date on or before month end.</Alert>
          </CardContent>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <Th>Tenant</Th>
                <Th>Room</Th>
                <Th>Rent</Th>
                {activeCategories.map((c) => (
                  <Th key={c.value}>{c.label}</Th>
                ))}
                <Th>Previous due</Th>
                <Th className="text-right">Estimated total</Th>
              </tr>
            </thead>
            <tbody>
              {preview?.tenants.map((draft) => (
                <tr key={draft.tenant.id}>
                  <Td className="font-medium text-navy-900">{draft.tenant.name}</Td>
                  <Td className="text-xs text-navy-500">{draft.tenant.roomName ?? "—"}</Td>
                  <Td className="whitespace-nowrap">{formatBDT(draft.rentPaisa)}</Td>
                  {activeCategories.map((c) => (
                    <Td key={c.value} className="whitespace-nowrap">
                      {formatBDT(draft.categoryTotals[c.value])}
                    </Td>
                  ))}
                  <Td className="whitespace-nowrap">{draft.previousDuePaisa ? formatBDT(draft.previousDuePaisa) : "—"}</Td>
                  <Td className="whitespace-nowrap text-right font-semibold text-navy-900">{formatBDT(draft.totalPaisa)}</Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td colSpan={2} className="font-semibold text-navy-900">
                  Totals
                </Td>
                <Td>{formatBDT(preview?.snapshot.totals.rentPaisa ?? 0)}</Td>
                {activeCategories.map((c) => (
                  <Td key={c.value} className="font-medium">
                    {formatBDT(
                      preview?.tenants.reduce((a, t) => a + t.categoryTotals[c.value], 0) ?? 0,
                    )}
                  </Td>
                ))}
                <Td>{formatBDT(preview?.snapshot.totals.previousDuePaisa ?? 0)}</Td>
                <Td className="text-right font-semibold text-navy-900">{formatBDT(preview?.snapshot.totals.totalPaisa ?? 0)}</Td>
              </tr>
            </tfoot>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
