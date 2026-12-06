"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const data = await apiFetch<{ message: string; devResetUrl: string | null; emailStatus: string }>(
        "/api/auth/forgot-password",
        { method: "POST", body: JSON.stringify({ email }) },
      );
      setMessage(data.message);
      setDevResetUrl(data.devResetUrl);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <h1 className="text-xl font-semibold text-navy-900">Reset your password</h1>
      <p className="mt-1 text-sm text-navy-500">We&apos;ll email a secure link if an account exists.</p>
      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        {error ? <Alert variant="error">{error}</Alert> : null}
        {message ? (
          <Alert variant="success">
            {message}
            {devResetUrl ? (
              <p className="mt-2">
                Email is not configured in this environment. Use this development link:{" "}
                <Link href={devResetUrl} className="break-all font-medium underline">
                  {devResetUrl}
                </Link>
              </p>
            ) : null}
          </Alert>
        ) : null}
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <Button type="submit" className="w-full" loading={loading}>
          Send reset link
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-navy-500">
        <Link href="/login" className="font-medium text-brand-700 hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
