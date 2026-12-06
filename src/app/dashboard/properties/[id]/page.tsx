import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Building2, DoorOpen, Plus, Users } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getProperty, listRooms, listTenants } from "@/lib/services/properties";
import { listBills } from "@/lib/queries/bills";
import { dashboardStats } from "@/lib/queries/dashboard";
import { currentMonth, formatDate, monthLabel } from "@/lib/dates";
import { formatBDT } from "@/lib/money";
import { PROPERTY_TYPES } from "@/lib/constants";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, DemoBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { PropertyFormDialog } from "@/components/properties/property-form-dialog";
import { RoomFormDialog } from "@/components/properties/room-form-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";

export const metadata: Metadata = { title: "Property" };

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { landlord } = await requireLandlord();
  const { id } = await params;
  const db = getDb();
  let property;
  try {
    property = getProperty(db, landlord.id, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const rooms = listRooms(db, id);
  const tenants = listTenants(db, landlord.id, { propertyId: id });
  const bills = listBills(db, landlord.id, { propertyId: id, month: currentMonth(), limit: 10 });
  const stats = dashboardStats(db, landlord.id, currentMonth(), id);
  const typeLabel = PROPERTY_TYPES.find((t) => t.value === property.property_type)?.label ?? property.property_type;
  const tenantProperties = [
    {
      id: property.id,
      name: property.name,
      rooms: rooms.map((r) => ({ id: r.id, name: r.name, monthly_rent_paisa: r.monthly_rent_paisa })),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/properties" className="mb-3 inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-800">
          <ArrowLeft className="h-4 w-4" /> All properties
        </Link>
        <PageHeader
          title={property.name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {typeLabel} · {property.floors} floor{property.floors === 1 ? "" : "s"} · {property.address}
              {property.is_demo ? <DemoBadge /> : null}
            </span>
          }
          actions={
            <>
              <RoomFormDialog propertyId={property.id} />
              <TenantFormDialog properties={tenantProperties} defaultPropertyId={property.id} />
              <PropertyFormDialog property={property} />
            </>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Rooms / units" value={rooms.length} icon={<DoorOpen className="h-4 w-4" />} />
        <StatCard label="Active tenants" value={tenants.filter((t) => t.status === "active").length} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Occupied rooms" value={`${stats.occupiedRooms}/${stats.totalRooms}`} icon={<Building2 className="h-4 w-4" />} />
        <StatCard
          label={`Outstanding · ${monthLabel(currentMonth())}`}
          value={formatBDT(stats.outstandingPaisa)}
          tone={stats.outstandingPaisa > 0 ? "warning" : "default"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Rooms & units</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">Occupancy is based on active tenant assignments.</p>
            </div>
            <RoomFormDialog propertyId={property.id} />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>Room</Th>
                <Th>Default rent</Th>
                <Th>Tenants</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {rooms.length === 0 ? (
                <EmptyRow colSpan={4}>No rooms yet. Add Room 101 to get started.</EmptyRow>
              ) : (
                rooms.map((room) => (
                  <tr key={room.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{room.name}</p>
                      {room.description ? <p className="text-xs text-navy-400">{room.description}</p> : null}
                    </Td>
                    <Td>{formatBDT(room.monthly_rent_paisa)}</Td>
                    <Td>
                      {room.active_tenants > 0 ? (
                        <span className="text-sm">{room.tenant_names}</span>
                      ) : (
                        <Badge variant="outline">Vacant</Badge>
                      )}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <RoomFormDialog propertyId={property.id} room={room} />
                        <DeleteButton
                          url={`/api/rooms/${room.id}`}
                          confirmText={`Delete ${room.name}? This cannot be undone.`}
                          label=""
                        />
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
              <CardTitle>Property details</CardTitle>
            </div>
            <PropertyFormDialog property={property} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Property type</span>
              <span className="font-medium text-navy-900">{typeLabel}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Floors</span>
              <span className="font-medium text-navy-900">{property.floors}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">Created</span>
              <span className="font-medium text-navy-900">{formatDate(property.created_at.slice(0, 10))}</span>
            </div>
            <div>
              <p className="text-navy-500">Address</p>
              <p className="mt-1 text-navy-900">{property.address}</p>
            </div>
            {property.description ? (
              <div>
                <p className="text-navy-500">Description</p>
                <p className="mt-1 text-navy-700">{property.description}</p>
              </div>
            ) : null}
            <div className="pt-2">
              <DeleteButton
                url={`/api/properties/${property.id}`}
                confirmText="Delete this property? Only properties with no billing history and no active tenants can be deleted."
                label="Delete property"
                redirectTo="/dashboard/properties"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Tenants in this property</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">Multiple tenants can share a room.</p>
          </div>
          <div className="flex gap-2">
            <TenantFormDialog properties={tenantProperties} defaultPropertyId={property.id} />
            <Link href="/dashboard/tenants" className={buttonClasses({ variant: "outline", size: "sm" })}>
              All tenants
            </Link>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Tenant</Th>
              <Th>Room</Th>
              <Th>Rent</Th>
              <Th>Status</Th>
              <Th>Outstanding</Th>
              <Th>Portal</Th>
            </tr>
          </thead>
          <tbody>
            {tenants.length === 0 ? (
              <EmptyRow colSpan={6}>No tenants assigned to this property yet.</EmptyRow>
            ) : (
              tenants.map((tenant) => (
                <tr key={tenant.id}>
                  <Td>
                    <Link href={`/dashboard/tenants/${tenant.id}`} className="font-medium text-navy-900 hover:underline">
                      {tenant.full_name}
                    </Link>
                    <p className="text-xs text-navy-400">{tenant.phone}</p>
                  </Td>
                  <Td>{tenant.room_name ?? "—"}</Td>
                  <Td>{formatBDT(tenant.monthly_rent_paisa)}</Td>
                  <Td>
                    <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
                      {tenant.status === "active" ? "Active" : "Inactive"}
                    </Badge>
                  </Td>
                  <Td className={tenant.outstanding_paisa > 0 ? "font-medium text-amber-700" : ""}>
                    {formatBDT(tenant.outstanding_paisa)}
                  </Td>
                  <Td>{tenant.user_id ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Not invited</Badge>}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Bills this month</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{monthLabel(currentMonth())}</p>
          </div>
          <Link href={`/dashboard/bills?property=${property.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
            All bills
          </Link>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>Tenant</Th>
              <Th>Total</Th>
              <Th>Paid</Th>
              <Th>Status</Th>
              <Th>Due</Th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <EmptyRow colSpan={5}>No bills for this month. Generate bills from the Monthly Bills page.</EmptyRow>
            ) : (
              bills.map((bill) => (
                <tr key={bill.id}>
                  <Td>
                    <Link href={`/dashboard/bills/${bill.id}`} className="font-medium text-navy-900 hover:underline">
                      {bill.tenant_name}
                    </Link>
                  </Td>
                  <Td>{formatBDT(bill.total_paisa)}</Td>
                  <Td>{formatBDT(bill.paid_paisa)}</Td>
                  <Td><BillStatusBadge status={bill.status} /></Td>
                  <Td>{formatDate(bill.due_date)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  );
}
