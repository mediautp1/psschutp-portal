import { describe, expect, it } from "vitest";
import { defaultLocale, isLocale } from "@/lib/i18n/config";

describe("i18n config", () => {
  it("defaults to Bahasa Melayu", () => {
    expect(defaultLocale).toBe("ms");
  });

  it("accepts only supported locales", () => {
    expect(isLocale("ms")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
