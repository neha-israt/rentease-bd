import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Log in" };
export const dynamic = "force-dynamic";

export default function LoginPage() {
  // Read at request time, so `DEMO_MODE=true npm start` works without a rebuild.
  // Hidden by default in production; always shown in development.
  const showDemo =
    process.env.DEMO_MODE === "true" ||
    (process.env.DEMO_MODE !== "false" && process.env.NODE_ENV !== "production");

  return <LoginForm showDemo={showDemo} />;
}
