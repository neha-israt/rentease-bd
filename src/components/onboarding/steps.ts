import { t, type Locale, type MessageKey } from "@/lib/i18n";

export type TourStep = {
  /** Value of the target's `data-tour` attribute. Omit for a centered card. */
  target?: string;
  eyebrow?: string;
  title: string;
  body: string;
};

const LANDLORD_TARGETS = [
  undefined,
  "nav-overview",
  "nav-properties",
  "nav-tenants",
  "nav-bills",
  "nav-payments",
  "nav-settings",
  "tour-help",
] as const;

const TENANT_TARGETS = [
  undefined,
  "nav-portal",
  "nav-portal-bills",
  "nav-portal-payments",
  "nav-portal-notifications",
  "nav-portal-profile",
  "tour-help",
] as const;

function build(locale: Locale, prefix: "l" | "t", targets: readonly (string | undefined)[]): TourStep[] {
  return targets.map((target, index) => ({
    target,
    eyebrow: t(locale, `tour.${prefix}.${index}.eyebrow` as MessageKey),
    title: t(locale, `tour.${prefix}.${index}.title` as MessageKey),
    body: t(locale, `tour.${prefix}.${index}.body` as MessageKey),
  }));
}

export function landlordTourSteps(locale: Locale): TourStep[] {
  return build(locale, "l", LANDLORD_TARGETS);
}

export function tenantTourSteps(locale: Locale): TourStep[] {
  return build(locale, "t", TENANT_TARGETS);
}
