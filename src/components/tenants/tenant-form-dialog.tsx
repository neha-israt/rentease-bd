"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { FieldError, Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { paisaToInput } from "@/lib/money";
import { todayDhaka } from "@/lib/dates";
import { useLocale } from "@/components/i18n/locale-context";
import { t } from "@/lib/i18n";

export type TenantPropertyOption = {
  id: string;
  name: string;
  rooms: { id: string; name: string; monthly_rent_paisa: number }[];
};

export type TenantFormValue = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  monthly_rent_paisa: number;
  move_in_date: string;
  status: "active" | "inactive";
  property_id: string | null;
  room_id: string | null;
};

export function TenantFormDialog({
  properties,
  tenant,
  defaultPropertyId,
  trigger = "button",
}: {
  properties: TenantPropertyOption[];
  tenant?: TenantFormValue;
  defaultPropertyId?: string;
  trigger?: "button" | "menu";
}) {
  const locale = useLocale();
  const router = useRouter();
  const editing = Boolean(tenant);
  const initialProperty =
    tenant?.property_id ?? defaultPropertyId ?? properties[0]?.id ?? "";
  const initialRoom =
    tenant?.room_id ??
    properties.find((p) => p.id === initialProperty)?.rooms[0]?.id ??
    "";
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: tenant?.full_name ?? "",
    phone: tenant?.phone ?? "",
    email: tenant?.email ?? "",
    propertyId: initialProperty,
    roomId: initialRoom,
    monthlyRent: tenant ? paisaToInput(tenant.monthly_rent_paisa) : "",
    moveInDate: tenant?.move_in_date ?? todayDhaka(),
    status: tenant?.status ?? "active",
  });
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // The dialog stays mounted while the page refreshes, so re-sync from the
  // latest server props each time it opens. Without this, reopening after a
  // save (or navigating between tenants) could show stale values.
  useEffect(() => {
    if (!open) return;
    setForm({
      fullName: tenant?.full_name ?? "",
      phone: tenant?.phone ?? "",
      email: tenant?.email ?? "",
      propertyId: initialProperty,
      roomId: initialRoom,
      monthlyRent: tenant ? paisaToInput(tenant.monthly_rent_paisa) : "",
      moveInDate: tenant?.move_in_date ?? todayDhaka(),
      status: tenant?.status ?? "active",
    });
    setError("");
    setErrors({});
    // initialProperty/initialRoom are derived from the current props above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tenant?.id, tenant?.status]);

  const rooms = useMemo(
    () => properties.find((p) => p.id === form.propertyId)?.rooms ?? [],
    [properties, form.propertyId],
  );

  function set(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function onPropertyChange(propertyId: string) {
    const nextRooms = properties.find((p) => p.id === propertyId)?.rooms ?? [];
    setForm((prev) => ({
      ...prev,
      propertyId,
      roomId: nextRooms[0]?.id ?? "",
      monthlyRent: prev.monthlyRent || (nextRooms[0] ? paisaToInput(nextRooms[0].monthly_rent_paisa) : ""),
    }));
  }

  function onRoomChange(roomId: string) {
    const room = rooms.find((r) => r.id === roomId);
    setForm((prev) => ({
      ...prev,
      roomId,
      monthlyRent: room && !prev.monthlyRent ? paisaToInput(room.monthly_rent_paisa) : prev.monthlyRent,
    }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      const data = await apiFetch<{ id?: string }>(editing ? `/api/tenants/${tenant!.id}` : "/api/tenants", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          fullName: form.fullName,
          phone: form.phone,
          email: form.email,
          propertyId: form.propertyId,
          roomId: form.roomId,
          monthlyRent: form.monthlyRent,
          moveInDate: form.moveInDate,
          status: form.status,
        }),
      });
      setOpen(false);
      router.refresh();
      if (!editing && data.id) router.push(`/dashboard/tenants/${data.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  if (properties.length === 0) {
    return (
      <Button variant="outline" onClick={() => router.push("/dashboard/properties")}>
        <Plus className="h-4 w-4" /> {t(locale, "ld.form.createPropertyFirst")}
      </Button>
    );
  }

  return (
    <>
      <Button
        variant={editing ? "ghost" : trigger === "menu" ? "outline" : "primary"}
        size={editing ? "sm" : "md"}
        onClick={() => setOpen(true)}
      >
        {editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {editing ? t(locale, "ld.edit") : t(locale, "ld.form.addTenant")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t(locale, "ld.form.editTenant") : t(locale, "ld.form.addTenantTitle")}
        description={t(locale, "ld.form.tenantDesc")}
        className="sm:max-w-xl"
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tenant-name">{t(locale, "ld.form.fullName")}</Label>
              <Input
                id="tenant-name"
                required
                value={form.fullName}
                onChange={(e) => set("fullName", e.target.value)}
                placeholder={t(locale, "ld.form.fullNamePlaceholder")}
              />
              <FieldError>{errors.fullName}</FieldError>
            </div>
            <div>
              <Label htmlFor="tenant-phone">{t(locale, "ld.form.phone")}</Label>
              <Input
                id="tenant-phone"
                inputMode="tel"
                required
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder="01712345678"
              />
              <FieldError>{errors.phone}</FieldError>
            </div>
          </div>
          <div>
            <Label htmlFor="tenant-email">{t(locale, "ld.form.emailInvite")}</Label>
            <Input
              id="tenant-email"
              type="email"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              placeholder="tenant@example.com"
            />
            <FieldError>{errors.email}</FieldError>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tenant-property">{t(locale, "ld.property")}</Label>
              <Select id="tenant-property" value={form.propertyId} onChange={(e) => onPropertyChange(e.target.value)}>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.propertyId}</FieldError>
            </div>
            <div>
              <Label htmlFor="tenant-room">{t(locale, "ld.form.roomUnit")}</Label>
              <Select id="tenant-room" value={form.roomId} onChange={(e) => onRoomChange(e.target.value)} required>
                {rooms.length === 0 ? <option value="">{t(locale, "ld.form.noRooms")}</option> : null}
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.roomId}</FieldError>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="tenant-rent">{t(locale, "ld.form.monthlyRent")}</Label>
              <Input
                id="tenant-rent"
                inputMode="decimal"
                required
                value={form.monthlyRent}
                onChange={(e) => set("monthlyRent", e.target.value)}
                placeholder="5000"
              />
              <FieldError>{errors.monthlyRent}</FieldError>
            </div>
            <div>
              <Label htmlFor="tenant-move-in">{t(locale, "ld.form.moveInDate")}</Label>
              <Input
                id="tenant-move-in"
                type="date"
                required
                value={form.moveInDate}
                onChange={(e) => set("moveInDate", e.target.value)}
              />
              <FieldError>{errors.moveInDate}</FieldError>
            </div>
            <div>
              <Label htmlFor="tenant-status">{t(locale, "ld.form.status")}</Label>
              <Select id="tenant-status" value={form.status} onChange={(e) => set("status", e.target.value)}>
                <option value="active">{t(locale, "ld.active")}</option>
                <option value="inactive">{t(locale, "ld.inactive")}</option>
              </Select>
              <FieldError>{errors.status}</FieldError>
              <p className="mt-1 text-xs text-navy-400">
                {t(locale, "ld.form.inactiveNote")}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.cancel")}
            </Button>
            <Button type="submit" loading={loading} disabled={rooms.length === 0}>
              {editing ? t(locale, "ld.saveChanges") : t(locale, "ld.form.addTenant")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
