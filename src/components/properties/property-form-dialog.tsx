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

export type PropertyFormValue = {
  id: string;
  name: string;
  address: string;
  floors: number;
  property_type: PropertyType;
  description: string | null;
};

export function PropertyFormDialog({ property }: { property?: PropertyFormValue }) {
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
        {editing ? "Edit" : "Add property"}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit property" : "Add a property"}
        description="Properties contain rooms or units. You can add rooms next."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div>
            <Label htmlFor="property-name">Property name</Label>
            <Input
              id="property-name"
              required
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Green View Student Mess"
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="property-address">Address</Label>
            <Textarea
              id="property-address"
              required
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder="House 12, Road 5, Mohammadpur, Dhaka"
            />
            <FieldError>{errors.address}</FieldError>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="property-type">Property type</Label>
              <Select id="property-type" value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)}>
                {PROPERTY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
              <FieldError>{errors.propertyType}</FieldError>
            </div>
            <div>
              <Label htmlFor="property-floors">Number of floors</Label>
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
            <Label htmlFor="property-description">Description (optional)</Label>
            <Textarea
              id="property-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Notes about access, caretaker, house rules…"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              {editing ? "Save changes" : "Create property"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
