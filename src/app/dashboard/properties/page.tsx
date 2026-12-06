import Link from "next/link";
import type { Metadata } from "next";
import { Building2, DoorOpen, MapPin, Users, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { formatBDT } from "@/lib/money";
import { PROPERTY_TYPES } from "@/lib/constants";
import { PageHeader, EmptyState } from "@/components/ui/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import { PropertyFormDialog } from "@/components/properties/property-form-dialog";

export const metadata: Metadata = { title: "Properties" };

export default async function PropertiesPage() {
  const { landlord } = await requireLandlord();
  const properties = listProperties(getDb(), landlord.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properties"
        description="Buildings, messes, sublets and family houses you manage. Each property contains rooms or units."
        actions={<PropertyFormDialog />}
      />

      {properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-10 w-10" />}
          title="No properties yet"
          description="Create your first property, then add rooms and tenants. Bills are generated per property and month."
          action={<PropertyFormDialog />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((property) => {
            const typeLabel = PROPERTY_TYPES.find((t) => t.value === property.property_type)?.label ?? property.property_type;
            const occupancy = property.room_count
              ? Math.round((property.occupied_rooms / property.room_count) * 100)
              : 0;
            return (
              <Card key={property.id} className="flex flex-col">
                <CardContent className="flex-1 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/dashboard/properties/${property.id}`} className="text-base font-semibold text-navy-900 hover:underline">
                        {property.name}
                      </Link>
                      <p className="mt-1 flex items-start gap-1 text-xs text-navy-400">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span className="line-clamp-2">{property.address}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant="outline">{typeLabel}</Badge>
                      {property.is_demo ? <Badge variant="purple">Demo</Badge> : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">Rooms</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900">
                        <DoorOpen className="h-3.5 w-3.5 text-navy-400" /> {property.room_count}
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">Tenants</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900">
                        <Users className="h-3.5 w-3.5 text-navy-400" /> {property.active_tenants}
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">Occupancy</p>
                      <p className="mt-0.5 text-sm font-semibold text-navy-900">{occupancy}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-navy-100 px-3 py-2">
                    <span className="flex items-center gap-1.5 text-xs text-navy-500">
                      <Wallet className="h-3.5 w-3.5" /> Outstanding
                    </span>
                    <span className={property.outstanding_paisa > 0 ? "text-sm font-semibold text-amber-700" : "text-sm font-semibold text-navy-700"}>
                      {formatBDT(property.outstanding_paisa)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/dashboard/properties/${property.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "flex-1" })}>
                      Manage property
                    </Link>
                    <PropertyFormDialog property={property} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
