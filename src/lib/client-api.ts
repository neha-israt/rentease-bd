import { LOCALE_COOKIE, normalizeLocale, translateMessage, type Locale } from "@/lib/i18n";

// Set by <LocaleSync> from the server-rendered locale. This lets API calls carry
// the correct language even before a cookie exists (e.g. first visit on a new
// device where the preference lives in the database).
let activeLocale: Locale = "en";

export function setClientLocale(locale: Locale): void {
  activeLocale = locale;
}

export function currentLocale(): Locale {
  if (typeof document !== "undefined") {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=(en|bn)`));
    if (match) return normalizeLocale(match[1]);
  }
  return activeLocale;
}

export type ApiFailure = {
  ok: false;
  error: string;
  details?: {
    formErrors?: string[];
    fieldErrors?: Record<string, string[]>;
  };
};

export class ClientApiError extends Error {
  status: number;
  details?: ApiFailure["details"];
  constructor(message: string, status: number, details?: ApiFailure["details"]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("x-locale", currentLocale());
  const res = await fetch(url, { ...options, headers, credentials: "same-origin" });
  let json: { ok?: boolean; data?: T; error?: string; details?: ApiFailure["details"] } = {};
  try {
    json = await res.json();
  } catch {
    // Ignore non-JSON error bodies.
  }
  if (!res.ok || json.ok === false) {
    throw new ClientApiError(json.error || `Request failed (${res.status})`, res.status, json.details);
  }
  return json.data as T;
}

export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ClientApiError) || !error.details?.fieldErrors) return {};
  const locale = currentLocale();
  return Object.fromEntries(
    Object.entries(error.details.fieldErrors)
      .filter(([, messages]) => messages?.length)
      .map(([field, messages]) => [field, translateMessage(locale, messages![0]!)]),
  );
}

export function errorMessage(error: unknown): string {
  const locale = currentLocale();
  return error instanceof Error
    ? translateMessage(locale, error.message)
    : translateMessage(locale, "Something went wrong. Please try again.");
}
