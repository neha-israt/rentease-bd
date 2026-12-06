import { describe, expect, it } from "vitest";
import { billItemLabel, billItemNote, parseBillSnapshot } from "@/lib/bill-text";
import { listNotifications } from "@/lib/queries/notifications";
import { reviewSubmission, submitPayment } from "@/lib/services/payments";
import { todayDhaka } from "@/lib/dates";
import type { BillItem } from "@/lib/constants";
import { addExpense, billIdFor, createFixture, generateAndPublish } from "./helpers";

const MONTH = "2030-01";

function item(overrides: Partial<BillItem> = {}): BillItem {
  return {
    id: "item-1",
    bill_id: "bill-1",
    category: "electricity",
    label: "Electricity bill",
    amount_paisa: 80_000,
    allocation_method: "equal",
    calculation_note: "Electricity bill ৳4,000 ÷ 5 tenants = ৳800 each",
    sort_order: 10,
    ...overrides,
  };
}

const snapshot = parseBillSnapshot(
  JSON.stringify({
    expenses: [
      {
        category: "electricity",
        label: "Electricity bill",
        amountPaisa: 400_000,
        allocationMethod: "equal",
        allocations: { a: 80_000, b: 80_000, c: 80_000, d: 80_000, e: 80_000 },
      },
    ],
  }),
);

describe("bill item localization", () => {
  it("translates system labels and keeps English unchanged", () => {
    expect(billItemLabel("bn", item())).toBe("বিদ্যুৎ বিল");
    expect(billItemLabel("en", item())).toBe("Electricity bill");
    expect(billItemLabel("bn", item({ category: "rent", label: "Monthly rent" }))).toBe("মাসিক ভাড়া");
    expect(
      billItemLabel("bn", item({ category: "previous_due", label: "Previous outstanding balance" })),
    ).toBe("পূর্বের বকেয়া");
  });

  it("keeps a genuinely custom expense label as entered", () => {
    expect(billItemLabel("bn", item({ category: "other", label: "Generator fuel" }))).toBe(
      "Generator fuel",
    );
  });

  it("rebuilds the equal-split calculation note in Bangla", () => {
    expect(
      billItemNote("bn", item(), { snapshot, tenantName: "Rahim Uddin", roomName: "101" }),
    ).toBe("বিদ্যুৎ বিল ৳৪,০০০ ÷ ৫ জন ভাড়াটিয়া = প্রত্যেকে ৳৮০০");
  });

  it("rebuilds rent, custom-allocation and previous-due notes", () => {
    expect(
      billItemNote(
        "bn",
        item({ category: "rent", label: "Monthly rent", calculation_note: "Monthly rent for Rahim Uddin (101)", sort_order: 0 }),
        { snapshot, tenantName: "Rahim Uddin", roomName: "101" },
      ),
    ).toBe("Rahim Uddin (101) এর মাসিক ভাড়া");

    expect(
      billItemNote(
        "bn",
        item({ allocation_method: "custom", amount_paisa: 100_000 }),
        {
          snapshot: {
            expenses: [
              {
                category: "electricity",
                label: "Electricity bill",
                amountPaisa: 400_000,
                allocationMethod: "custom",
                allocations: { a: 100_000 },
              },
            ],
          },
          tenantName: "Rahim Uddin",
          roomName: "101",
        },
      ),
    ).toBe("বিদ্যুৎ বিল: বাড়িওয়ালার নির্ধারিত অংশ (মোট খরচ ৳৪,০০০)");

    expect(
      billItemNote(
        "bn",
        item({ category: "previous_due", label: "Previous outstanding balance", sort_order: 10_000 }),
        { snapshot, tenantName: "Rahim Uddin", roomName: "101" },
      ),
    ).toBe("আগের প্রকাশিত বিল থেকে বহন করা বকেয়া");
  });

  it("returns the stored English note for English", () => {
    expect(billItemNote("en", item(), { snapshot, tenantName: "Rahim", roomName: "101" })).toBe(
      "Electricity bill ৳4,000 ÷ 5 tenants = ৳800 each",
    );
  });
});

describe("notification localization", () => {
  it("renders a published-bill notification in Bangla from metadata", async () => {
    const fixture = createFixture();
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month: MONTH,
      amountPaisa: 400_000,
    });
    await generateAndPublish(fixture, MONTH);

    const rows = listNotifications(fixture.db, fixture.tenants[0].userId, 50, "bn");
    const published = rows.find((row) => row.type === "bill_published");
    expect(published).toBeDefined();
    expect(published!.title).toContain("বিল প্রকাশিত");
    expect(published!.message).toContain("মোট:");
    expect(published!.message).toContain("৳");
    expect(published!.message).not.toContain("Your");
  });

  it("renders an approved payment in Bangla and keeps the stored row for English", async () => {
    const fixture = createFixture();
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month: MONTH,
      amountPaisa: 400_000,
    });
    await generateAndPublish(fixture, MONTH);
    const tenant = fixture.tenants[0];
    const billId = billIdFor(fixture.db, tenant.id, MONTH);
    const submitted = await submitPayment(fixture.db, {
      userId: tenant.userId,
      billId,
      amountPaisa: 300_000,
      method: "bkash",
      transactionId: "TRX-LOCALIZED-1",
      paymentDate: todayDhaka(),
      screenshotPath: null,
    });
    await reviewSubmission(fixture.db, {
      landlordId: fixture.landlordId,
      actorUserId: fixture.landlordUserId,
      submissionId: submitted.submissionId,
      action: "approve",
    });

    const bangla = listNotifications(fixture.db, tenant.userId, 50, "bn");
    const approved = bangla.find((row) => row.type === "payment_approved");
    expect(approved).toBeDefined();
    expect(approved!.title).toBe("পেমেন্ট অনুমোদিত");
    expect(approved!.message).toContain("৳৩,০০০");
    expect(approved!.message).toContain("ধন্যবাদ");

    const english = listNotifications(fixture.db, tenant.userId, 50, "en");
    const englishApproved = english.find((row) => row.type === "payment_approved");
    expect(englishApproved!.title).toBe("Payment approved");
    expect(englishApproved!.message).toContain("৳3,000");
    expect(englishApproved!.message).toContain("approved");
  });

  it("localizes older notifications that only reference a bill and parse the amount", async () => {
    const fixture = createFixture();
    addExpense(fixture.db, {
      propertyId: fixture.propertyId,
      createdBy: fixture.landlordUserId,
      month: MONTH,
      amountPaisa: 400_000,
    });
    await generateAndPublish(fixture, MONTH);
    const billId = billIdFor(fixture.db, fixture.tenants[0].id, MONTH);
    fixture.db
      .prepare(
        `INSERT INTO notifications (id, user_id, type, title, message, link, metadata, read_at, created_at)
         VALUES ('legacy-1', ?, 'payment_approved', 'Payment approved',
                 'Your payment of ৳2,500 for January 2030 has been approved. Thank you!',
                 NULL, ?, NULL, '2030-01-15T10:00:00.000Z')`,
      )
      .run(fixture.tenants[0].userId, JSON.stringify({ billId, month: MONTH }));

    const rows = listNotifications(fixture.db, fixture.tenants[0].userId, 50, "bn");
    const legacy = rows.find((row) => row.id === "legacy-1");
    expect(legacy!.title).toBe("পেমেন্ট অনুমোদিত");
    expect(legacy!.message).toContain("৳২,৫০০");
  });

  it("leaves unknown notification types untouched", () => {
    const fixture = createFixture();
    fixture.db
      .prepare(
        `INSERT INTO notifications (id, user_id, type, title, message, link, metadata, read_at, created_at)
         VALUES ('unknown-1', ?, 'custom_event', 'Custom title', 'Custom message', NULL, NULL, NULL, '2030-01-15T10:00:00.000Z')`,
      )
      .run(fixture.tenants[0].userId);
    const rows = listNotifications(fixture.db, fixture.tenants[0].userId, 50, "bn");
    const unknown = rows.find((row) => row.id === "unknown-1");
    expect(unknown!.title).toBe("Custom title");
    expect(unknown!.message).toBe("Custom message");
  });
});
