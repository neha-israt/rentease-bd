"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";

export function PaymentReviewActions({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function review(action: "approve" | "reject") {
    setError("");
    setLoading(true);
    try {
      await apiFetch(`/api/payments/submissions/${submissionId}/review`, {
        method: "POST",
        body: JSON.stringify({ action, reason: action === "reject" ? reason : null }),
      });
      setApproveOpen(false);
      setRejectOpen(false);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="success" onClick={() => setApproveOpen(true)}>
          <Check className="h-3.5 w-3.5" /> Approve
        </Button>
        <Button size="sm" variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => setRejectOpen(true)}>
          <X className="h-3.5 w-3.5" /> Reject
        </Button>
      </div>

      <Modal
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        title="Approve this payment?"
        description="This creates an immutable payment ledger entry and updates the bill balance. Only approve after checking the transaction in bKash/Nagad."
      >
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setApproveOpen(false)}>
            Cancel
          </Button>
          <Button variant="success" loading={loading} onClick={() => review("approve")}>
            Yes, approve payment
          </Button>
        </div>
      </Modal>

      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject payment submission"
        description="The tenant will be notified with your reason and can submit again."
      >
        <div className="space-y-3">
          {error ? <Alert variant="error">{error}</Alert> : null}
          <div>
            <Label htmlFor="reject-reason">Reason for rejection</Label>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="TrxID not found in bKash statement, wrong amount, duplicate entry…"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={loading} disabled={!reason.trim()} onClick={() => review("reject")}>
              Reject submission
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
