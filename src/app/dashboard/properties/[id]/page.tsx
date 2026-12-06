import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, Building2, DoorOpen, Users } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { getProperty, listRooms, listTenants } from "@/lib/services/properties";
import { listBills } from "@/lib/queries/bills";
import { dashboardStats } from "@/lib/queries/dashboard";
import { currentMonth } from "@/lib/dates";
import { formatBDTFor, formatDateFor, monthLabelFor, propertyTypeLabel, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/layout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge, BillStatusBadge, DemoBadge } from "@/components/ui/badge";
import { TableWrap, Th, Td, EmptyRow } from "@/components/ui/table";
import { buttonClasses } from "@/components/ui/button-classes";
import { PropertyFormDialog } from "@/components/properties/property-form-dialog";
import { RoomFormDialog } from "@/components/properties/room-form-dialog";
import { DeleteButton } from "@/components/ui/delete-button";
import { TenantFormDialog } from "@/components/tenants/tenant-form-dialog";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.property") };
}

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const { id } = await params;
  const db = getDb();
  let property;
  try {
    property = getProperty(db, landlord.id, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
  const month = currentMonth();
  const rooms = listRooms(db, id);
  const tenants = listTenants(db, landlord.id, { propertyId: id });
  const bills = listBills(db, landlord.id, { propertyId: id, month, limit: 10 });
  const stats = dashboardStats(db, landlord.id, month, id);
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
          <ArrowLeft className="h-4 w-4" /> {t(locale, "ld.property.all")}
        </Link>
        <PageHeader
          title={property.name}
          description={
            <span className="flex flex-wrap items-center gap-2">
              {propertyTypeLabel(locale, property.property_type)} · {t(locale, property.floors === 1 ? "ld.floorOne" : "ld.floorMany", { count: toLocaleDigits(property.floors, locale) })} · {property.address}
              {property.is_demo ? <DemoBadge locale={locale} /> : null}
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
        <StatCard label={t(locale, "ld.property.roomsUnits")} value={toLocaleDigits(rooms.length, locale)} icon={<DoorOpen className="h-4 w-4" />} />
        <StatCard
          label={t(locale, "ld.property.activeTenants")}
          value={toLocaleDigits(tenants.filter((t) => t.status === "active").length, locale)}
          icon={<Users className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.property.occupiedRooms")}
          value={`${toLocaleDigits(stats.occupiedRooms, locale)}/${toLocaleDigits(stats.totalRooms, locale)}`}
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatCard
          label={t(locale, "ld.property.outstandingMonth", { month: monthLabelFor(month, locale) })}
          value={formatBDTFor(stats.outstandingPaisa, locale)}
          tone={stats.outstandingPaisa > 0 ? "warning" : "default"}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(locale, "ld.property.roomsTitle")}</CardTitle>
              <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.property.roomsDesc")}</p>
            </div>
            <RoomFormDialog propertyId={property.id} />
          </CardHeader>
          <TableWrap>
            <thead>
              <tr>
                <Th>{t(locale, "ld.room")}</Th>
                <Th>{t(locale, "ld.property.defaultRent")}</Th>
                <Th>{t(locale, "ld.tenants")}</Th>
                <Th className="text-right">{t(locale, "ld.actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {rooms.length === 0 ? (
                <EmptyRow colSpan={4}>{t(locale, "ld.property.noRooms")}</EmptyRow>
              ) : (
                rooms.map((room) => (
                  <tr key={room.id}>
                    <Td>
                      <p className="font-medium text-navy-900">{room.name}</p>
                      {room.description ? <p className="text-xs text-navy-400">{room.description}</p> : null}
                    </Td>
                    <Td>{formatBDTFor(room.monthly_rent_paisa, locale)}</Td>
                    <Td>
                      {room.active_tenants > 0 ? (
                        <span className="text-sm">{room.tenant_names}</span>
                      ) : (
                        <Badge variant="outline">{t(locale, "ld.vacant")}</Badge>
                      )}
                    </Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <RoomFormDialog propertyId={property.id} room={room} />
                        <DeleteButton
                          url={`/api/rooms/${room.id}`}
                          confirmText={t(locale, "ld.property.deleteRoomConfirm", { name: room.name })}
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
              <CardTitle>{t(locale, "ld.property.details")}</CardTitle>
            </div>
            <PropertyFormDialog property={property} />
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.property.type")}</span>
              <span className="font-medium text-navy-900">{propertyTypeLabel(locale, property.property_type)}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.floors")}</span>
              <span className="font-medium text-navy-900">{toLocaleDigits(property.floors, locale)}</span>
            </div>
            <div className="flex justify-between gap-3 border-b border-navy-50 pb-2">
              <span className="text-navy-500">{t(locale, "ld.created")}</span>
              <span className="font-medium text-navy-900">{formatDateFor(property.created_at.slice(0, 10), locale)}</span>
            </div>
            <div>
              <p className="text-navy-500">{t(locale, "ld.address")}</p>
              <p className="mt-1 text-navy-900">{property.address}</p>
            </div>
            {property.description ? (
              <div>
                <p className="text-navy-500">{t(locale, "ld.description")}</p>
                <p className="mt-1 text-navy-700">{property.description}</p>
              </div>
            ) : null}
            <div className="pt-2">
              <DeleteButton
                url={`/api/properties/${property.id}`}
                confirmText={t(locale, "ld.property.deleteConfirm")}
                label={t(locale, "ld.property.delete")}
                redirectTo="/dashboard/properties"
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t(locale, "ld.property.tenantsTitle")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{t(locale, "ld.property.tenantsDesc")}</p>
          </div>
          <div className="flex gap-2">
            <TenantFormDialog properties={tenantProperties} defaultPropertyId={property.id} />
            <Link href="/dashboard/tenants" className={buttonClasses({ variant: "outline", size: "sm" })}>
              {t(locale, "ld.property.allTenants")}
            </Link>
          </div>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.tenant")}</Th>
              <Th>{t(locale, "ld.room")}</Th>
              <Th>{t(locale, "ld.rent")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th>{t(locale, "ld.outstanding")}</Th>
              <Th>{t(locale, "ld.portal")}</Th>
            </tr>
          </thead>
          <tbody>
            {tenants.length === 0 ? (
              <EmptyRow colSpan={6}>{t(locale, "ld.property.noTenants")}</EmptyRow>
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
                  <Td>{formatBDTFor(tenant.monthly_rent_paisa, locale)}</Td>
                  <Td>
                    <Badge variant={tenant.status === "active" ? "success" : "neutral"}>
                      {tenant.status === "active" ? t(locale, "ld.active") : t(locale, "ld.inactive")}
                    </Badge>
                  </Td>
                  <Td className={tenant.outstanding_paisa > 0 ? "font-medium text-amber-700" : ""}>
                    {formatBDTFor(tenant.outstanding_paisa, locale)}
                  </Td>
                  <Td>
                    {tenant.user_id ? (
                      <Badge variant="success">{t(locale, "ld.active")}</Badge>
                    ) : (
                      <Badge variant="outline">{t(locale, "ld.property.notInvited")}</Badge>
                    )}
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
            <CardTitle>{t(locale, "ld.property.billsThisMonth")}</CardTitle>
            <p className="mt-0.5 text-sm text-navy-500">{monthLabelFor(month, locale)}</p>
          </div>
          <Link href={`/dashboard/bills?property=${property.id}`} className={buttonClasses({ variant: "outline", size: "sm" })}>
            {t(locale, "ld.property.allBills")}
          </Link>
        </CardHeader>
        <TableWrap>
          <thead>
            <tr>
              <Th>{t(locale, "ld.tenant")}</Th>
              <Th>{t(locale, "ld.total")}</Th>
              <Th>{t(locale, "ld.paid")}</Th>
              <Th>{t(locale, "ld.status")}</Th>
              <Th>{t(locale, "ld.due")}</Th>
            </tr>
          </thead>
          <tbody>
            {bills.length === 0 ? (
              <EmptyRow colSpan={5}>{t(locale, "ld.property.noBills")}</EmptyRow>
            ) : (
              bills.map((bill) => (
                <tr key={bill.id}>
                  <Td>
                    <Link href={`/dashboard/bills/${bill.id}`} className="font-medium text-navy-900 hover:underline">
                      {bill.tenant_name}
                    </Link>
                  </Td>
                  <Td>{formatBDTFor(bill.total_paisa, locale)}</Td>
                  <Td>{formatBDTFor(bill.paid_paisa, locale)}</Td>
                  <Td><BillStatusBadge status={bill.status} locale={locale} /></Td>
                  <Td>{formatDateFor(bill.due_date, locale)}</Td>
                </tr>
              ))
            )}
          </tbody>
        </TableWrap>
      </Card>
    </div>
  );
}
