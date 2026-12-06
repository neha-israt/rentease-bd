"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";

export function PublishButton({
  billId,
  propertyId,
  month,
  label,
  size = "sm",
}: {
  billId?: string;
  propertyId?: string;
  month?: string;
  label: string;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function publish() {
    if (!window.confirm("Publish these bills? Tenants will be notified and amounts become immutable.")) return;
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/bills/publish", {
        method: "POST",
        body: JSON.stringify(billId ? { billId } : { propertyId, month }),
      });
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="success" size={size} onClick={publish} loading={loading}>
        <Send className="h-3.5 w-3.5" /> {label}
      </Button>
      {error ? (
        <div className="fixed bottom-20 right-4 z-50 max-w-sm rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700 shadow-pop md:bottom-6">
          {error}
          <button type="button" onClick={() => setError("")} className="ml-3 text-xs underline">
            Dismiss
          </button>
        </div>
      ) : null}
    </>
  );
}

export function SendReminderButton({ billId }: { billId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [template, setTemplate] = useState("payment_reminder");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await apiFetch<{ sent: boolean; message: string }>(`/api/bills/${billId}/remind`, {
        method: "POST",
        body: JSON.stringify({ template }),
      });
      setMessage(data.message);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Send className="h-3.5 w-3.5" /> Send reminder
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Send a payment reminder" description="In-app notification is always created. Email/SMS are attempted only if configured and enabled.">
        <form onSubmit={send} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          {message ? <Alert variant="success">Reminder created. Preview: “{message}”</Alert> : null}
          <div>
            <Label htmlFor="reminder-template">Reminder type</Label>
            <Select id="reminder-template" value={template} onChange={(e) => setTemplate(e.target.value)}>
              <option value="payment_reminder">Monthly payment reminder</option>
              <option value="due_soon">Upcoming due date</option>
              <option value="overdue">Overdue notice</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button type="submit" loading={loading}>
              Send reminder
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
