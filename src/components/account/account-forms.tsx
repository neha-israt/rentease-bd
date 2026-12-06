"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";
import { t, type Locale } from "@/lib/i18n";

export function ProfileForm({
  initialName,
  initialPhone,
  email,
  locale = "en",
}: {
  initialName: string;
  initialPhone: string;
  email: string;
  locale?: Locale;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setErrors({});
    setLoading(true);
    try {
      await apiFetch("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ name, phone }),
      });
      setSuccess(t(locale, "form.profileUpdated"));
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="profile-name">{t(locale, "form.fullName")}</Label>
          <Input id="profile-name" required value={name} onChange={(e) => setName(e.target.value)} />
          <FieldError>{errors.name}</FieldError>
        </div>
        <div>
          <Label htmlFor="profile-phone">{t(locale, "form.phone")}</Label>
          <Input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01712345678" />
          <FieldError>{errors.phone}</FieldError>
        </div>
      </div>
      <div>
        <Label>{t(locale, "form.emailLogin")}</Label>
        <Input value={email} disabled />
      </div>
      <Button type="submit" loading={loading}>
        {t(locale, "form.saveProfile")}
      </Button>
    </form>
  );
}

export function ChangePasswordForm({ locale = "en" }: { locale?: Locale }) {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setErrors({});
    if (form.newPassword !== form.confirm) {
      setErrors({ confirm: t(locale, "form.passwordsMismatch") });
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ redirect: string }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: form.currentPassword, newPassword: form.newPassword }),
      });
      window.location.assign(data.redirect);
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div>
        <Label htmlFor="current-password">{t(locale, "form.currentPassword")}</Label>
        <Input
          id="current-password"
          type="password"
          autoComplete="current-password"
          required
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
        <FieldError>{errors.currentPassword}</FieldError>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="new-password">{t(locale, "form.newPassword")}</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          />
          <FieldError>{errors.newPassword}</FieldError>
        </div>
        <div>
          <Label htmlFor="confirm-password">{t(locale, "form.confirmPassword")}</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            required
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
          <FieldError>{errors.confirm}</FieldError>
        </div>
      </div>
      <p className="text-xs text-navy-400">{t(locale, "form.passwordHint")}</p>
      <Button type="submit" variant="secondary" loading={loading}>
        {t(locale, "form.changePassword")}
      </Button>
    </form>
  );
}
