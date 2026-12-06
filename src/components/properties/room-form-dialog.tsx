"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { FieldError, Input, Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { paisaToInput } from "@/lib/money";

export type RoomFormValue = {
  id: string;
  name: string;
  monthly_rent_paisa: number;
  description: string | null;
};

export function RoomFormDialog({
  propertyId,
  room,
}: {
  propertyId: string;
  room?: RoomFormValue;
}) {
  const router = useRouter();
  const editing = Boolean(room);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: room?.name ?? "",
    monthlyRent: room ? paisaToInput(room.monthly_rent_paisa) : "",
    description: room?.description ?? "",
  });
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    setLoading(true);
    try {
      await apiFetch(editing ? `/api/rooms/${room!.id}` : "/api/rooms", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          propertyId,
          name: form.name,
          monthlyRent: form.monthlyRent,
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
      <Button variant={editing ? "ghost" : "outline"} size={editing ? "sm" : "md"} onClick={() => setOpen(true)}>
        {editing ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {editing ? "Edit" : "Add room"}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit room / unit" : "Add a room / unit"}
        description="Room rent is a default when assigning tenants. Each tenant can have their own rent."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div>
            <Label htmlFor="room-name">Room / unit name</Label>
            <Input
              id="room-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Room 101"
            />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="room-rent">Monthly rent (BDT)</Label>
            <Input
              id="room-rent"
              inputMode="decimal"
              required
              value={form.monthlyRent}
              onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
              placeholder="5000"
            />
            <FieldError>{errors.monthlyRent}</FieldError>
          </div>
          <div>
            <Label htmlFor="room-description">Description (optional)</Label>
            <Textarea
              id="room-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              {editing ? "Save changes" : "Add room"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
