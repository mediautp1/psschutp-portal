import { describe, expect, it } from "vitest";
import { formatMyPhone, normalizeMyPhone, telLink, whatsAppLink } from "@/lib/phone";

describe("normalizeMyPhone", () => {
  it.each([
    ["012-345 6789", "+60123456789"],
    ["0123456789", "+60123456789"],
    ["+60123456789", "+60123456789"],
    ["60123456789", "+60123456789"],
    ["+60 12-345 6789", "+60123456789"],
    ["011-2345 6789", "+601123456789"],
    ["(05) 368 8000", "+6053688000"],
    ["03-1234 5678", "+60312345678"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeMyPhone(input)).toBe(expected);
  });

  it.each([
    "",
    "abc",
    "12345",
    "123456789",
    "+6512345678",
    "0123",
    "019-123456789012",
    "+60 0123456789",
  ])("rejects %s", (input) => {
    expect(normalizeMyPhone(input)).toBeNull();
  });

  it("produces numbers the database accepts (^\+60[0-9]{8,10}$)", () => {
    for (const n of ["012-345 6789", "011-2345 6789", "05-368 8000", "03-1234 5678"]) {
      expect(normalizeMyPhone(n)).toMatch(/^\+60[0-9]{8,10}$/);
    }
  });
});

describe("formatting and links", () => {
  it("formats for display", () => {
    expect(formatMyPhone("+60123456789")).toBe("012-345 6789");
    expect(formatMyPhone("+601123456789")).toBe("011-2345 6789");
    expect(formatMyPhone("+60312345678")).toBe("03-1234 5678");
  });

  it("builds WhatsApp and call links", () => {
    expect(whatsAppLink("+60123456789")).toBe("https://wa.me/60123456789");
    expect(telLink("+60123456789")).toBe("tel:+60123456789");
  });
});
