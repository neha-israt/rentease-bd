import { describe, expect, it } from "vitest";
import { completeOnboarding } from "@/lib/services/auth";
import { createTestDb, seedLandlord } from "./helpers";

describe("onboarding", () => {
  it("records completion once and keeps the original timestamp", () => {
    const db = createTestDb();
    const fixture = seedLandlord(db, { name: "Tour" });

    const before = db
      .prepare("SELECT onboarding_completed_at FROM users WHERE id = ?")
      .get(fixture.landlordUserId) as { onboarding_completed_at: string | null };
    expect(before.onboarding_completed_at).toBeNull();

    completeOnboarding(db, fixture.landlordUserId);
    const first = db
      .prepare("SELECT onboarding_completed_at FROM users WHERE id = ?")
      .get(fixture.landlordUserId) as { onboarding_completed_at: string | null };
    expect(first.onboarding_completed_at).toBeTruthy();

    completeOnboarding(db, fixture.landlordUserId);
    const second = db
      .prepare("SELECT onboarding_completed_at FROM users WHERE id = ?")
      .get(fixture.landlordUserId) as { onboarding_completed_at: string | null };
    expect(second.onboarding_completed_at).toBe(first.onboarding_completed_at);
  });
});
