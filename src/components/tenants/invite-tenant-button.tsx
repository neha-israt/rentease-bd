"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Mail, Send } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { useLocale } from "@/components/i18n/locale-context";
import { formatDateFor, t } from "@/lib/i18n";

type InviteResult = {
  inviteUrl: string;
  email: string;
  emailStatus: "sent" | "not_configured" | "failed";
  emailError?: string;
  expiresAt: string;
};

export function InviteTenantButton({
  tenantId,
  initialEmail,
  activated,
}: {
  tenantId: string;
  initialEmail: string | null;
  activated: boolean;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState(initialEmail ?? "");
  const [result, setResult] = useState<InviteResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (activated) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
        <Check className="h-3 w-3" /> {t(locale, "ld.invite.portalActive")}
      </span>
    );
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const data = await apiFetch<InviteResult>(`/api/tenants/${tenantId}/invite`, {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setResult(data);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t(locale, "ld.invite.copyError"));
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Send className="h-3.5 w-3.5" /> {t(locale, "ld.invite.invite")}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t(locale, "ld.invite.title")}
        description={t(locale, "ld.invite.desc")}
      >
        <form onSubmit={sendInvite} className="space-y-4">
          {error ? <Alert variant="error">{error}</Alert> : null}
          {result ? (
            <Alert variant={result.emailStatus === "sent" ? "success" : "warning"}>
              {result.emailStatus === "sent"
                ? t(locale, "ld.invite.sent", { email: result.email })
                : result.emailStatus === "failed"
                  ? t(locale, "ld.invite.failed", { error: result.emailError ?? "unknown error" })
                  : t(locale, "ld.invite.notConfigured")}
              <div className="mt-3 flex gap-2">
                <Input readOnly value={result.inviteUrl} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0">
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t(locale, "ld.invite.copied") : t(locale, "ld.invite.copy")}
                </Button>
              </div>
              <p className="mt-2 text-xs">{t(locale, "ld.invite.expires", { date: formatDateFor(result.expiresAt.slice(0, 10), locale) })}</p>
            </Alert>
          ) : (
            <div>
              <Label htmlFor="invite-email">{t(locale, "ld.invite.email")}</Label>
              <Input
                id="invite-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tenant@example.com"
              />
              <p className="mt-1 text-xs text-navy-400">
                {t(locale, "ld.invite.emailHint")}
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t(locale, "ld.close")}
            </Button>
            {!result ? (
              <Button type="submit" loading={loading}>
                <Mail className="h-4 w-4" /> {t(locale, "ld.invite.create")}
              </Button>
            ) : null}
          </div>
        </form>
      </Modal>
    </>
  );
}
