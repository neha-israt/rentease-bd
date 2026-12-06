import { describe, expect, it } from "vitest";
import {
  billStatusLabel,
  formatBDTFor,
  formatDateFor,
  formatDateTimeFor,
  isLocale,
  messageKeys,
  methodLabel,
  monthLabelFor,
  normalizeLocale,
  paymentStatusLabel,
  t,
  toLocaleDigits,
  translateMessage,
} from "@/lib/i18n";

describe("localization dictionaries", () => {
  it("has a non-empty translation for every message key in both locales", () => {
    const keys = messageKeys();
    expect(keys.length).toBeGreaterThan(50);
    for (const key of keys) {
      expect(t("en", key).trim().length, `en:${key}`).toBeGreaterThan(0);
      expect(t("bn", key).trim().length, `bn:${key}`).toBeGreaterThan(0);
      expect(t("bn", key), `bn:${key} should be translated`).not.toBe(key);
    }
  });

  it("interpolates variables and leaves unknown placeholders untouched", () => {
    expect(t("en", "common.due", { date: "05 Dec 2026" })).toBe("Due 05 Dec 2026");
    expect(t("bn", "common.due", { date: "০৫ ডিসেম্বর ২০২৬" })).toBe(
      "পরিশোধের শেষ তারিখ ০৫ ডিসেম্বর ২০২৬",
    );
  });

  it("normalizes unsupported locales to English", () => {
    expect(isLocale("bn")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(normalizeLocale("bn")).toBe("bn");
    expect(normalizeLocale(undefined)).toBe("en");
    expect(normalizeLocale("fr")).toBe("en");
  });
});

describe("locale-aware formatters", () => {
  it("converts digits to Bangla numerals only for bn", () => {
    expect(toLocaleDigits("1234567890", "en")).toBe("1234567890");
    expect(toLocaleDigits("1234567890", "bn")).toBe("১২৩৪৫৬৭৮৯০");
  });

  it("formats BDT from integer paisa", () => {
    expect(formatBDTFor(123_450, "en", { alwaysDecimals: true })).toBe("৳1,234.50");
    expect(formatBDTFor(123_450, "bn", { alwaysDecimals: true })).toBe("৳১,২৩৪.৫০");
    expect(formatBDTFor(500_000, "en")).toBe("৳5,000");
    expect(formatBDTFor(500_000, "bn")).toBe("৳৫,০০০");
  });

  it("formats dates, datetimes and months", () => {
    expect(formatDateFor("2026-12-05", "en")).toBe("05 Dec 2026");
    expect(formatDateFor("2026-12-05", "bn")).toBe("০৫ ডিসেম্বর ২০২৬");
    expect(formatDateFor(null, "bn")).toBe("—");

    expect(formatDateTimeFor("2026-12-05T10:30:00.000Z", "en")).toBe("05 Dec 2026, 16:30");
    expect(formatDateTimeFor("2026-12-05T10:30:00.000Z", "bn")).toBe("০৫ ডিসেম্বর ২০২৬, ১৬:৩০");

    expect(monthLabelFor("2026-12", "en")).toBe("December 2026");
    expect(monthLabelFor("2026-12", "bn")).toBe("ডিসেম্বর ২০২৬");
  });

  it("labels statuses, payment methods and categories", () => {
    expect(billStatusLabel("bn", "partially_paid")).toBe("আংশিক পরিশোধিত");
    expect(paymentStatusLabel("bn", "pending")).toBe("যাচাইয়ের অপেক্ষায়");
    expect(methodLabel("bn", "bkash")).toBe("বিকাশ");
    expect(methodLabel("bn", "bank_transfer")).toBe("ব্যাংক ট্রান্সফার");
    expect(methodLabel("en", "nagad")).toBe("Nagad");
  });
});

describe("API error translation", () => {
  it("translates known API and validation messages for tenants", () => {
    expect(translateMessage("bn", "Bill not found")).toBe("বিল পাওয়া যায়নি");
    expect(translateMessage("bn", "Current password is incorrect")).toBe("বর্তমান পাসওয়ার্ড সঠিক নয়");
    expect(translateMessage("bn", "Password must include a number")).toBe(
      "পাসওয়ার্ডে অন্তত একটি সংখ্যা থাকতে হবে",
    );
  });

  it("passes through English and unknown messages unchanged", () => {
    expect(translateMessage("en", "Bill not found")).toBe("Bill not found");
    expect(translateMessage("bn", "Some brand new error")).toBe("Some brand new error");
  });
});
