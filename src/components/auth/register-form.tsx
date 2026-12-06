"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch, errorMessage, fieldErrors } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";

export function RegisterForm() {
  const [form, setForm] = useState({
    name: "",
    businessName: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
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
    if (form.password !== form.confirm) {
      setErrors({ confirm: "Passwords do not match" });
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<{ redirect: string }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          businessName: form.businessName,
          email: form.email,
          phone: form.phone,
          password: form.password,
        }),
      });
      window.location.assign(data.redirect);
    } catch (err) {
      setError(errorMessage(err));
      setErrors(fieldErrors(err));
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <h1 className="text-xl font-semibold text-navy-900">Create your landlord account</h1>
      <p className="mt-1 text-sm text-navy-500">Free to start. No card or payment gateway needed.</p>

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Full name</Label>
            <Input id="name" required value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Md. Rahman" />
            <FieldError>{errors.name}</FieldError>
          </div>
          <div>
            <Label htmlFor="businessName">Business name (optional)</Label>
            <Input
              id="businessName"
              value={form.businessName}
              onChange={(e) => set("businessName", e.target.value)}
              placeholder="Rahman Properties"
            />
            <FieldError>{errors.businessName}</FieldError>
          </div>
        </div>
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="you@example.com"
          />
          <FieldError>{errors.email}</FieldError>
        </div>
        <div>
          <Label htmlFor="phone">Mobile number (optional)</Label>
          <Input
            id="phone"
            inputMode="tel"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="01712345678"
          />
          <FieldError>{errors.phone}</FieldError>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              placeholder="At least 8 characters"
            />
            <FieldError>{errors.password}</FieldError>
          </div>
          <div>
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              required
              value={form.confirm}
              onChange={(e) => set("confirm", e.target.value)}
            />
            <FieldError>{errors.confirm}</FieldError>
          </div>
        </div>
        <p className="text-xs text-navy-400">Use at least 8 characters with a letter and a number.</p>
        <Button type="submit" className="w-full" loading={loading}>
          Create account
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-navy-500">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
