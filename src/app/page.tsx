import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, FileText, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { Logo } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getSessionUser, roleHome } from "@/lib/auth/session";

const features = [
  {
    icon: Building2,
    title: "Properties & rooms",
    text: "Manage multiple buildings, messes or sublets with room-level occupancy and rent.",
  },
  {
    icon: FileText,
    title: "Transparent bills",
    text: "Automatic equal-split or custom utility allocation with a clear calculation note on every line.",
  },
  {
    icon: Wallet,
    title: "bKash & Nagad verification",
    text: "Tenants submit TrxIDs and screenshots. You approve or reject every payment — no fake automation.",
  },
  {
    icon: Smartphone,
    title: "Mobile-first portal",
    text: "Tenants see exactly what they owe, why, and when it is due — on any phone.",
  },
];

export default async function LandingPage() {
  const user = await getSessionUser();
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-navy-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Link href={roleHome(user.role)} className={buttonClasses({ size: "sm" })}>
                Open dashboard
              </Link>
            ) : (
              <>
                <Link href="/login" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                  Log in
                </Link>
                <Link href="/register" className={buttonClasses({ size: "sm" })}>
                  Start free
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Badge variant="success" className="mb-4">
                Built for Bangladesh · BDT ৳
              </Badge>
              <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-navy-900 sm:text-5xl">
                Rent, utilities and payments — finally in one place.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-navy-500">
                RentEase BD helps landlords, mess managers and sublet owners generate monthly bills,
                split shared utilities fairly, and verify bKash/Nagad payments. Tenants get a clear,
                mobile-friendly view of every taka.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/register" className={buttonClasses({ size: "lg" })}>
                  Create a landlord account <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/login" className={buttonClasses({ variant: "outline", size: "lg" })}>
                  View demo accounts
                </Link>
              </div>
              <ul className="mt-7 grid gap-2 text-sm text-navy-600 sm:grid-cols-2">
                {["No payment gateway required", "Manual, auditable approvals", "Partial payments supported", "Mobile-first tenant portal"].map(
                  (item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-brand-600" /> {item}
                    </li>
                  ),
                )}
              </ul>
            </div>

            <Card className="overflow-hidden">
              <div className="border-b border-navy-100 bg-navy-900 px-5 py-4 text-white">
                <p className="text-xs uppercase tracking-wider text-navy-300">Demo landlord dashboard</p>
                <p className="mt-1 text-lg font-semibold">Green View Student Mess</p>
                <p className="text-sm text-navy-300">November 2026 · 5 tenants · 3 rooms</p>
              </div>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Billed", value: "৳42,300", tone: "text-navy-900" },
                    { label: "Collected", value: "৳18,000", tone: "text-brand-700" },
                    { label: "Outstanding", value: "৳24,300", tone: "text-amber-700" },
                    { label: "Pending approval", value: "1", tone: "text-violet-700" },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                      <p className="text-[11px] uppercase tracking-wide text-navy-400">{stat.label}</p>
                      <p className={`mt-1 text-lg font-semibold ${stat.tone}`}>{stat.value}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-navy-100 p-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-navy-800">Electricity · equal split</span>
                    <span className="text-navy-500">৳4,000 ÷ 5</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                    <span>Each tenant pays</span>
                    <span className="font-semibold">৳800.00</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                  <ShieldCheck className="h-4 w-4" />
                  bKash TrxID <span className="font-mono font-semibold">9H7K2LM4</span> awaiting verification
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section className="border-y border-navy-100 bg-navy-50/50 py-14">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <div key={feature.title} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-card">
                  <feature.icon className="h-5 w-5 text-brand-600" />
                  <h3 className="mt-3 text-sm font-semibold text-navy-900">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-navy-500">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-navy-900">The complete monthly workflow</h2>
              <p className="mt-2 max-w-2xl text-sm text-navy-500">
                No spreadsheet hand-offs. Each step is recorded with an audit trail and strict landlord/tenant data isolation.
              </p>
              <ol className="mt-6 grid gap-3 sm:grid-cols-2">
                {[
                  "Landlord creates property, rooms and tenants",
                  "Monthly expenses entered with split method",
                  "Bills generated as drafts, reviewed, published",
                  "Tenant sees a transparent breakdown",
                  "Tenant submits bKash/Nagad TrxID",
                  "Landlord verifies and approves",
                  "Balances, receipts and history update",
                  "Reminders and reports run on schedule",
                ].map((step, i) => (
                  <li key={step} className="flex gap-3 rounded-xl border border-navy-100 bg-white px-4 py-3 text-sm text-navy-700">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-semibold text-white dark:bg-brand-600">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            <Card>
              <CardContent className="space-y-3">
                <p className="text-sm font-semibold text-navy-900">Demo accounts</p>
                <p className="text-xs text-navy-500">
                  Seeded data is clearly marked as demo. Run <code className="rounded bg-navy-100 px-1 py-0.5">npm run db:seed</code> to load it.
                </p>
                <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3 text-sm">
                  <p className="font-medium text-navy-800">Landlord</p>
                  <p className="mt-1 font-mono text-xs text-navy-600">demo@rentease.bd</p>
                  <p className="font-mono text-xs text-navy-600">Demo1234!</p>
                </div>
                <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3 text-sm">
                  <p className="font-medium text-navy-800">Tenant (Rahim)</p>
                  <p className="mt-1 font-mono text-xs text-navy-600">rahim@example.com</p>
                  <p className="font-mono text-xs text-navy-600">Tenant1234!</p>
                </div>
                <Link href="/login" className={buttonClasses({ variant: "outline", className: "w-full" })}>
                  Log in to the demo
                </Link>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-navy-100 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-navy-400 sm:px-6">
          <Logo size="sm" />
          <p>RentEase BD · BDT · Asia/Dhaka · Manual payment verification for the MVP</p>
        </div>
      </footer>
    </div>
  );
}
