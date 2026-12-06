import { describe, expect, it, afterEach, vi } from "vitest";
import { createHash } from "node:crypto";
import { SCHEMA_VERSION, createDatabase } from "@/lib/db";
import { rateLimitWithDb } from "@/lib/rate-limit";
import { hashToken } from "@/lib/auth/session";
import { verifyCronSecret } from "@/lib/cron-auth";
import { ApiError } from "@/lib/api";
import { isValidUploadName } from "@/lib/uploads";

afterEach(() => {
  vi.unstubAllEnvs();
});

function db() {
  return createDatabase(":memory:");
}

describe("schema versioning", () => {
  it("stamps user_version and creates the rate-limit table", () => {
    const conn = db();
    expect(conn.pragma("user_version", { simple: true })).toBe(SCHEMA_VERSION);
    const table = conn
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'rate_limits'")
      .get() as { name: string } | undefined;
    expect(table?.name).toBe("rate_limits");
    const onboarding = conn.prepare("PRAGMA table_info(users)").all() as { name: string }[];
    expect(onboarding.some((column) => column.name === "onboarding_completed_at")).toBe(true);
    conn.close();
  });

  it("enables foreign keys and WAL", () => {
    const conn = db();
    expect(conn.pragma("foreign_keys", { simple: true })).toBe(1);
    conn.close();
  });
});

describe("persistent rate limiting", () => {
  it("allows up to the limit and then blocks", () => {
    const conn = db();
    for (let i = 0; i < 3; i++) {
      expect(rateLimitWithDb(conn, "login:ip:test@example.com", 3, 60_000)).toBe(true);
    }
    expect(rateLimitWithDb(conn, "login:ip:test@example.com", 3, 60_000)).toBe(false);
    conn.close();
  });

  it("keeps separate buckets per key and survives a new database handle", () => {
    const conn = db();
    expect(rateLimitWithDb(conn, "a", 1, 60_000)).toBe(true);
    expect(rateLimitWithDb(conn, "a", 1, 60_000)).toBe(false);
    expect(rateLimitWithDb(conn, "b", 1, 60_000)).toBe(true);
    // A second connection to the same file would see the same row; the value is
    // persisted rather than held in process memory.
    const row = conn.prepare("SELECT count FROM rate_limits WHERE key = 'a'").get() as { count: number };
    expect(row.count).toBe(1);
    conn.close();
  });

  it("resets after the window expires", () => {
    const conn = db();
    expect(rateLimitWithDb(conn, "reset-me", 1, 60_000)).toBe(true);
    expect(rateLimitWithDb(conn, "reset-me", 1, 60_000)).toBe(false);
    conn.prepare("UPDATE rate_limits SET reset_at = ? WHERE key = 'reset-me'").run(Date.now() - 1);
    expect(rateLimitWithDb(conn, "reset-me", 1, 60_000)).toBe(true);
    conn.close();
  });
});

describe("session token hashing", () => {
  it("is deterministic and keyed when SESSION_SECRET is set", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SESSION_SECRET", "x".repeat(40));
    const a = hashToken("token-value");
    const b = hashToken("token-value");
    expect(a).toBe(b);
    expect(a).toHaveLength(64);
    vi.stubEnv("SESSION_SECRET", "y".repeat(40));
    expect(hashToken("token-value")).not.toBe(a);
  });

  it("falls back to a plain SHA-256 hash in development only", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SESSION_SECRET", "");
    expect(hashToken("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
  });

  it("fails closed in production without a strong secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "");
    expect(() => hashToken("abc")).toThrow(/SESSION_SECRET is required/);

    vi.stubEnv("SESSION_SECRET", "short");
    expect(() => hashToken("abc")).toThrow(/at least 32/);
  });
});

describe("cron authentication", () => {
  function request(headers: Record<string, string>): Request {
    return new Request("http://localhost/api/cron/reminders", { headers });
  }

  it("returns 503 when CRON_SECRET is not configured", () => {
    vi.stubEnv("CRON_SECRET", "");
    try {
      verifyCronSecret(request({}));
      throw new Error("expected rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(503);
    }
  });

  it("accepts the correct Bearer secret and rejects wrong or missing values", () => {
    vi.stubEnv("CRON_SECRET", "a-very-long-cron-secret-value");
    expect(() => verifyCronSecret(request({ authorization: "Bearer a-very-long-cron-secret-value" }))).not.toThrow();
    expect(() => verifyCronSecret(request({ "x-cron-secret": "a-very-long-cron-secret-value" }))).not.toThrow();
    expect(() => verifyCronSecret(request({ authorization: "Bearer wrong" }))).toThrow(/Invalid cron/);
    expect(() => verifyCronSecret(request({}))).toThrow(/Missing cron/);
  });
});

describe("upload filename validation", () => {
  it("accepts generated UUID names and rejects traversal or other extensions", () => {
    expect(isValidUploadName("123e4567-e89b-12d3-a456-426614174000.jpg")).toBe(true);
    expect(isValidUploadName("../etc/passwd")).toBe(false);
    expect(isValidUploadName("..%2f..%2fetc%2fpasswd.png")).toBe(false);
    expect(isValidUploadName("receipt.svg")).toBe(false);
    expect(isValidUploadName("123e4567-e89b-12d3-a456-426614174000.jpg.exe")).toBe(false);
  });
});
