import Link from "next/link";
import type { Metadata } from "next";
import { Receipt, Users } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { eligibleTenants, previousDues } from "@/lib/services/billing";
import { expensesLocked, listExpenses } from "@/lib/services/expenses";
import { calculateBills, BillingError } from "@/lib/billing/engine";
import { currentMonth, monthOptionsFor } from "@/lib/dates";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { categoryLabel, formatBDTFor, monthLabelFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState, Alert } from "@/components/ui/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableWrap, Th, Td } from "@/components/ui/table";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { ExpenseManager } from "@/components/expenses/expense-manager";
import { GenerateBillsDialog } from "@/components/bills/generate-bills-dialog";
import { buttonClasses } from "@/components/ui/button-classes";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.expenses.title") };
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; month?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const propertyId = params.property && properties.some((p) => p.id === params.property) ? params.property : properties[0]?.id;
  const month = params.month || currentMonth();

  if (!propertyId) {
    return (
      <div className="space-y-6">
        <PageHeader title={t(locale, "ld.expenses.title")} description={t(locale, "ld.expenses.description")} />
        <EmptyState
          icon={<Receipt className="h-10 w-10" />}
          title={t(locale, "ld.expenses.createPropertyFirst")}
          description={t(locale, "ld.expenses.createPropertyDesc")}
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              {t(locale, "ld.expenses.addProperty")}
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
      previewError = error instanceof BillingError ? t(locale, "ld.expenses.previewError") : t(locale, "ld.expenses.previewError");
    }
  }
  const totalExpenses = expenses.reduce((a, b) => a + b.amount_paisa, 0);
  const activeCategories = EXPENSE_CATEGORIES.filter((c) =>
    (preview?.tenants ?? []).some((t) => t.categoryTotals[c.value] > 0),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.expenses.title")}
        description={t(locale, "ld.expenses.description2")}
        actions={
          <GenerateBillsDialog
            properties={properties.map((p) => ({ id: p.id, name: p.name }))}
            defaultMonth={month}
            defaultPropertyId={propertyId}
            label={t(locale, "ld.expenses.generateBills")}
          />
        }
      />

      <LandlordFilters
        basePath="/dashboard/expenses"
        month={month}
        monthOptions={monthOptionsFor(15, locale)}
        propertyId={propertyId}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        showStatus={false}
        locale={locale}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={t(locale, "ld.expenses.total")}
          value={formatBDTFor(totalExpenses, locale)}
          hint={t(locale, expenses.length === 1 ? "ld.expenses.lineOne" : "ld.expenses.lineMany", {
            count: toLocaleDigits(expenses.length, locale),
          })}
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.expenses.eligibleTenants")}
          value={toLocaleDigits(tenants.length, locale)}
          hint={monthLabelFor(month, locale)}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.expenses.perTenant")}
          value={tenants.length ? formatBDTFor(Math.round(totalExpenses / tenants.length), locale) : "—"}
          hint={t(locale, "ld.expenses.approx")}
        />
        <StatCard
          label={t(locale, "ld.expenses.billingStatus")}
          value={locked ? t(locale, "ld.expenses.published") : t(locale, "ld.expenses.open")}
          hint={locked ? t(locale, "ld.expenses.lockedHint") : t(locale, "ld.expenses.safe")}
          tone={locked ? "warning" : "success"}
        />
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
            <CardTitle>{t(locale, "ld.expenses.previewTitle", { month: monthLabelFor(month, locale) })}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.expenses.previewDesc")}</p>
          </div>
          <Badge variant="outline">{property.name}</Badge>
        </CardHeader>
        {tenants.length === 0 ? (
          <CardContent>
            <Alert variant="info">{t(locale, "ld.expenses.noEligible")}</Alert>
          </CardContent>
        ) : (
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.tenant")}</Th>
                <Th>{t(locale, "ld.room")}</Th>
                <Th>{t(locale, "ld.rent")}</Th>
                {activeCategories.map((c) => (
                  <Th key={c.value}>{categoryLabel(locale, c.value)}</Th>
                ))}
                <Th>{t(locale, "ld.expenses.previousDue")}</Th>
                <Th className="text-right">{t(locale, "ld.expenses.estimatedTotal")}</Th>
              </tr>
            </thead>
            <tbody>
              {preview?.tenants.map((draft) => (
                <tr key={draft.tenant.id}>
                  <Td className="font-medium text-navy-900">{draft.tenant.name}</Td>
                  <Td className="text-xs text-navy-500">{draft.tenant.roomName ?? "—"}</Td>
                  <Td className="whitespace-nowrap">{formatBDTFor(draft.rentPaisa, locale)}</Td>
                  {activeCategories.map((c) => (
                    <Td key={c.value} className="whitespace-nowrap">
                      {formatBDTFor(draft.categoryTotals[c.value], locale)}
                    </Td>
                  ))}
                  <Td className="whitespace-nowrap">
                    {draft.previousDuePaisa ? formatBDTFor(draft.previousDuePaisa, locale) : "—"}
                  </Td>
                  <Td className="whitespace-nowrap text-right font-semibold text-navy-900">
                    {formatBDTFor(draft.totalPaisa, locale)}
                  </Td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-navy-50/60">
                <Td colSpan={2} className="font-semibold text-navy-900">
                  {t(locale, "ld.expenses.totals")}
                </Td>
                <Td>{formatBDTFor(preview?.snapshot.totals.rentPaisa ?? 0, locale)}</Td>
                {activeCategories.map((c) => (
                  <Td key={c.value} className="font-medium">
                    {formatBDTFor(
                      preview?.tenants.reduce((a, t) => a + t.categoryTotals[c.value], 0) ?? 0,
                      locale,
                    )}
                  </Td>
                ))}
                <Td>{formatBDTFor(preview?.snapshot.totals.previousDuePaisa ?? 0, locale)}</Td>
                <Td className="text-right font-semibold text-navy-900">
                  {formatBDTFor(preview?.snapshot.totals.totalPaisa ?? 0, locale)}
                </Td>
              </tr>
            </tfoot>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
