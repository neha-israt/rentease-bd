import Link from "next/link";
import type { Metadata } from "next";
import { Users, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties, listTenants } from "@/lib/services/properties";
import { tenantPropertyOptions } from "@/lib/queries/forms";
import { formatBDT } from "@/lib/money";
import { PageHeader, EmptyState } from "@/components/ui/layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { LandlordFilters } from "@/components/filters/landlord-filters";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";
import { InviteTenantButton } from "@/components/tenants/invite-tenant-button";
import { DeleteButton } from "@/components/ui/delete-button";

export const metadata: Metadata = { title: "Tenants" };

export default async function TenantsPage({
  searchParams,
}: {
  searchParams: Promise<{ property?: string; status?: string; search?: string }>;
}) {
  const { landlord } = await requireLandlord();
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
        title="Tenants"
        description="Assign tenants to rooms, set individual rent and invite them to the mobile portal."
        actions={<TenantFormDialog properties={propertyOptions} defaultPropertyId={params.property} />}
      />

      <LandlordFilters
        basePath="/dashboard/tenants"
        propertyId={params.property}
        propertyOptions={properties.map((p) => ({ value: p.id, label: p.name }))}
        status={params.status}
        statusOptions={[
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ]}
        showMonth={false}
        search={params.search ?? ""}
        searchPlaceholder="Name, phone or email"
      />

      {properties.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="Create a property first"
          description="Tenants are assigned to rooms inside a property."
          action={
            <Link href="/dashboard/properties" className={buttonClasses({ size: "sm" })}>
              Go to properties
            </Link>
          }
        />
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title="No tenants found"
          description="Add a tenant or adjust the filters. Multiple tenants can share a room."
          action={<TenantFormDialog properties={propertyOptions} defaultPropertyId={params.property} />}
        />
      ) : (
        <Card>
          <TableWrap>
            <thead>
              <tr>
                <Th>Tenant</Th>
                <Th>Property / room</Th>
                <Th>Rent</Th>
                <Th>Tenant status</Th>
                <Th>Outstanding</Th>
                <Th>Portal account</Th>
                <Th className="text-right">Actions</Th>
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
                      <p className="text-xs text-navy-400">{tenant.room_name ?? "No active room"}</p>
                    </Td>
                    <Td className="whitespace-nowrap">{formatBDT(tenant.monthly_rent_paisa)}</Td>
                    <Td>
                      <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
                        {tenant.status === "active" ? "Active" : "Inactive"}
                      </Badge>
                    </Td>
                    <Td>
                      <span className={tenant.outstanding_paisa > 0 ? "font-medium text-amber-700" : "text-navy-600"}>
                        {formatBDT(tenant.outstanding_paisa)}
                      </span>
                      {tenant.pending_paisa > 0 ? (
                        <p className="text-[11px] text-violet-600">{formatBDT(tenant.pending_paisa)} pending</p>
                      ) : null}
                    </Td>
                    <Td>
                      {tenant.user_id ? <Badge variant="success">Activated</Badge> : <Badge variant="outline">Not activated</Badge>}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <TenantFormDialog properties={propertyOptions} tenant={editValue} />
                        <InviteTenantButton tenantId={tenant.id} initialEmail={tenant.email} activated={Boolean(tenant.user_id)} />
                        <DeleteButton
                          url={`/api/tenants/${tenant.id}`}
                          confirmText={`Delete ${tenant.full_name}? Tenants with billing history cannot be deleted; mark them inactive instead.`}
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
        <Wallet className="h-3.5 w-3.5" /> Outstanding balances include all published bills, across months.
      </div>
    </div>
  );
}
