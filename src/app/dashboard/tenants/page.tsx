import Link from "next/link";
import type { Metadata } from "next";
import { Users, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties, listTenants } from "@/lib/services/properties";
import { tenantPropertyOptions } from "@/lib/queries/forms";
import { formatBDTFor, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, EmptyState } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";
import { InviteTenantButton } from "@/components/tenants/invite-tenant-button";
import { DeleteButton } from "@/components/ui/delete-button";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.tenants.title") };
}

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; status?: string; search?: string }>;
}) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const params = await searchParams;
  const db = getDb();
  const properties = listProperties(db, landlord.id);
  const propertyOptions = tenantPropertyOptions(db, landlord.id);
  const tenants = listTenants(db, landlord.id, {
    propertyId: params.property || undefined,
    status: params.status,
    search: params.search,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.tenants.title")}
        description={t(locale, "ld.tenants.description")}
        actions={<TenantFormDialog properties={propertyOptions} defaultPropertyId={params.property} />}
      />

      <LandlordFilters
        basePath="/dashboard/tenants"
        propertyId={params.property}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        status={params.status}
        statusOptions={[
          { value: "active", label: t(locale, "ld.active") },
          { value: "inactive", label: t(locale, "ld.inactive") },
        ]}
        showMonth={false}
        search={params.search ?? ""}
        searchPlaceholder={t(locale, "ld.tenants.searchPlaceholder")}
        locale={locale}
      />

      {properties.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title={t(locale, "ld.tenants.createPropertyFirst")}
          description={t(locale, "ld.tenants.createPropertyDesc")}
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              {t(locale, "ld.tenants.goToProperties")}
            </Link>
          }
        />
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title={t(locale, "ld.tenants.noTenants")}
          description={t(locale, "ld.tenants.noTenantsDesc")}
          action={<TenantFormDialog properties={propertyOptions} defaultPropertyId={params.property} />}
        />
      ) : (
        <Card>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.tenant")}</Th>
                <Th>{t(locale, "ld.tenants.propertyRoom")}</Th>
                <Th>{t(locale, "ld.rent")}</Th>
                <Th>{t(locale, "ld.tenants.status")}</Th>
                <Th>{t(locale, "ld.tenants.outstanding")}</Th>
                <Th>{t(locale, "ld.tenants.portalAccount")}</Th>
                <Th className="text-right">{t(locale, "ld.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((tenant) => {
                const editValue = {
                  id: tenant.id,
                  full_name: tenant.full_name,
                  phone: tenant.phone,
                  email: tenant.email,
                  monthly_rent_paisa: tenant.monthly_rent_paisa,
                  move_in_date: tenant.move_in_date,
                  status: tenant.status,
                  property_id: tenant.property_id,
                  room_id: tenant.room_id,
                };
                return (
                  <tr key={tenant.id}>
                    <Td>
                      <Link href={`/dashboard/tenants/${tenant.id}`} className="font-medium text-navy-900 hover:underline">
                        {tenant.full_name}
                      </Link>
                      <p className="text-xs text-navy-400">
                        {tenant.phone}
                        {tenant.email ? ` · ${tenant.email}` : ""}
                      </p>
                    </Td>
                    <Td>
                      <p>{tenant.property_name ?? "—"}</p>
                      <p className="text-xs text-navy-400">{tenant.room_name ?? t(locale, "ld.tenants.noRoom")}</p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatBDTFor(tenant.monthly_rent_paisa, locale)}</Td>
                    <Td>
                      <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
                        {tenant.status === "active" ? t(locale, "ld.active") : t(locale, "ld.inactive")}
                      </Badge>
                    </Td>
                    <Td>
                      <span className={tenant.outstanding_paisa > 0 ? "font-medium text-amber-700" : "text-navy-600"}>
                        {formatBDTFor(tenant.outstanding_paisa, locale)}
                      </span>
                      {tenant.pending_paisa > 0 ? (
                        <p className="text-[11px] text-violet-600">
                          {t(locale, "ld.pendingAmount", { amount: formatBDTFor(tenant.pending_paisa, locale) })}
                        </p>
                      ) : null}
                    </Td>
                    <Td>
                      {tenant.user_id ? (
                        <Badge variant="success">{t(locale, "ld.activated")}</Badge>
                      ) : (
                        <Badge variant="outline">{t(locale, "ld.notActivated")}</Badge>
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <TenantFormDialog properties={propertyOptions} tenant={editValue} />
                        <InviteTenantButton tenantId={tenant.id} initialEmail={tenant.email} activated={Boolean(tenant.user_id)} />
                        <DeleteButton
                          url={`/api/tenants/${tenant.id}`}
                          confirmText={t(locale, "ld.tenants.deleteConfirm", { name: tenant.full_name })}
                          label=""
                        />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        </Card>
      )}

      <div className="flex items-center gap-2 text-xs text-navy-400">
        <Wallet className="h-3.5 w-3.5" /> {t(locale, "ld.tenants.outstandingNote")}
      </div>
    </div>
  );
}
