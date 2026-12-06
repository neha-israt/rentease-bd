"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { FieldError, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { PROPERTY_TYPES, type PropertyType } from "@/lib/constants";
import { useLocale } from "@/components/i18n/locale-context";
import { propertyTypeLabel, t } from "@/lib/i18n";

export type PropertyFormValue = {
  id: string;
  name: string;
  address: string;
  floors: number;
  property_type: PropertyType;
  description: string | null;
};

export function PropertyFormDialog({ property }: { property?: PropertyFormValue }) {
  const locale = useLocale();
  const router = useRouter();
  const editing = Boolean(property);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: property?.name ?? "",
    address: property?.address ?? "",
    floors: String(property?.floors ?? 1),
    propertyType: property?.property_type ?? "apartment",
    description: property?.description ?? "",
  });
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  function set(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      await apiFetch(editing ? `/api/properties/${property!.id}` : "/api/properties", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          name: form.name,
          address: form.address,
          floors: Number(form.floors),
          propertyType: form.propertyType,
          description: form.description,
        }),
      });
      setOpen(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        variant={editing ? "ghost" : "primary"}
        size={editing ? "sm" : "md"}
        onClick={() => setOpen(true)}
      >
        {editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {editing ? t(locale, "ld.edit") : t(locale, "ld.form.addProperty")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? t(locale, "ld.form.editProperty") : t(locale, "ld.form.addPropertyTitle")}
        description={t(locale, "ld.form.propertyDesc")}
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div>
            <Label htmlFor="property-name">{t(locale, "ld.form.propertyName")}</Label>
            <Input
              id="property-name"
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder={t(locale, "ld.form.propertyNamePlaceholder")}
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="property-address">{t(locale, "ld.address")}</Label>
            <Textarea
              id="property-address"
              required
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder={t(locale, "ld.form.addressPlaceholder")}
            />
            <FieldError>{errors.address}</FieldError>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="property-type">{t(locale, "ld.form.propertyType")}</Label>
              <Select id="property-type" value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)}>
                {PROPERTY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {propertyTypeLabel(locale, t.value)}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.propertyType}</FieldError>
            </div>
            <div>
              <Label htmlFor="property-floors">{t(locale, "ld.form.floors")}</Label>
              <Input
                id="property-floors"
                type="number"
                min={0}
                max={100}
                required
                value={form.floors}
                onChange={(e) => set("floors", e.target.value)}
              />
              <FieldError>{errors.floors}</FieldError>
            </div>
          </div>
          <div>
            <Label htmlFor="property-description">{t(locale, "ld.form.descriptionOptional")}</Label>
            <Textarea
              id="property-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder={t(locale, "ld.form.descriptionPlaceholder")}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.cancel")}
            </Button>
            <Button type="submit" loading={loading}>
              {editing ? t(locale, "ld.saveChanges") : t(locale, "ld.form.createProperty")}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
