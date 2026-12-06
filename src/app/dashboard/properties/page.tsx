import Link from "next/link";
import type { Metadata } from "next";
import { Building2, DoorOpen, MapPin, Users, Wallet } from "lucide-react";
import { requireLandlord } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listProperties } from "@/lib/services/properties";
import { formatBDTFor, propertyTypeLabel, t, toLocaleDigits, type Locale } from "@/lib/i18n";
import { PageHeader, EmptyState } from "@/components/ui/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import { PropertyFormDialog } from "@/components/properties/property-form-dialog";

export async function generateMetadata(): Promise<Metadata> {
  const { user } = await requireLandlord();
  return { title: t(user.locale, "ld.properties.title") };
}

export default async function PropertiesPage() {
  const { user, landlord } = await requireLandlord();
  const locale: Locale = user.locale;
  const properties = listProperties(getDb(), landlord.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t(locale, "ld.properties.title")}
        description={t(locale, "ld.properties.description")}
        actions={<PropertyFormDialog />}
      />

      {properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-10 w-10" />}
          title={t(locale, "ld.properties.emptyTitle")}
          description={t(locale, "ld.properties.emptyDesc")}
          action={<PropertyFormDialog />}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {properties.map((property) => {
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
                      <Badge variant="outline">{propertyTypeLabel(locale, property.property_type)}</Badge>
                      {property.is_demo ? <DemoBadge locale={locale} /> : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">{t(locale, "ld.properties.rooms")}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900">
                        <DoorOpen className="h-3.5 w-3.5 text-navy-400" /> {toLocaleDigits(property.room_count, locale)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">{t(locale, "ld.properties.tenants")}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-navy-900">
                        <Users className="h-3.5 w-3.5 text-navy-400" /> {toLocaleDigits(property.active_tenants, locale)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-50/60 p-2.5">
                      <p className="text-[10px] uppercase tracking-wide text-navy-400">{t(locale, "ld.properties.occupancy")}</p>
                      <p className="mt-0.5 text-sm font-semibold text-navy-900">{toLocaleDigits(occupancy, locale)}%</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-navy-100 px-3 py-2">
                    <span className="flex items-center gap-1.5 text-xs text-navy-500">
                      <Wallet className="h-3.5 w-3.5" /> {t(locale, "ld.properties.outstanding")}
                    </span>
                    <span className={property.outstanding_paisa > 0 ? "text-sm font-semibold text-amber-700" : "text-sm font-semibold text-navy-700"}>
                      {formatBDTFor(property.outstanding_paisa, locale)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/dashboard/properties/${property.id}`} className={buttonClasses({ variant: "outline", size: "sm", className: "flex-1" })}>
                      {t(locale, "ld.properties.manage")}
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
