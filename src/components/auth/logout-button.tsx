"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { apiFetch } from "@/lib/client-api";
import { Button } from "@/components/ui/button";

export function LogoutButton({ compact = false }: { compact?: boolean }) {
  const [loading, setLoading] = useState(false);
  async function logout() {
    setLoading(true);
    try {
      await apiFetch("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
    } catch {
      // Even if the request fails, clear the client view.
    }
    window.location.assign("/login");
  }
  return (
    <Button
      variant="ghost"
      size={compact ? "sm" : "md"}
      onClick={logout}
      loading={loading}
      className={compact ? "px-2" : "w-full justify-start"}
      aria-label="Log out"
    >
      <LogOut className="h-4 w-4" />
      {compact ? null : "Log out"}
    </Button>
  );
}
