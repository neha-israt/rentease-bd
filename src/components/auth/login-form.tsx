"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch, errorMessage } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Alert } from "@/components/ui/layout";

const DEMOS = {
  landlord: { email: "demo@rentease.bd", password: "Demo1234!" },
  tenant: { email: "rahim@example.com", password: "Tenant1234!" },
};

export function LoginForm({ showDemo = false }: { showDemo?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch<{ redirect: string }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      window.location.assign(data.redirect);
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-navy-100 bg-white p-6 shadow-card sm:p-8">
      <h1 className="text-xl font-semibold text-navy-900">Welcome back</h1>
      <p className="mt-1 text-sm text-navy-500">Log in to manage rent or view your bills.</p>

      {showDemo ? (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setEmail(DEMOS.landlord.email);
              setPassword(DEMOS.landlord.password);
              setError("");
            }}
            className="rounded-lg border border-navy-200 bg-navy-50/50 px-3 py-2 text-left text-xs text-navy-600 hover:bg-navy-50"
          >
            <span className="block font-semibold text-navy-800">Demo landlord</span>
            demo@rentease.bd
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail(DEMOS.tenant.email);
              setPassword(DEMOS.tenant.password);
              setError("");
            }}
            className="rounded-lg border border-navy-200 bg-navy-50/50 px-3 py-2 text-left text-xs text-navy-600 hover:bg-navy-50"
          >
            <span className="block font-semibold text-navy-800">Demo tenant</span>
            rahim@example.com
          </button>
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div>
          <Label htmlFor="email">Email address</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="mb-1.5 text-xs font-medium text-brand-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>
        <Button type="submit" className="w-full" loading={loading}>
          Log in
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-navy-500">
        New landlord?{" "}
        <Link href="/register" className="font-medium text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
