import { describe, expect, it } from "vitest";
import { checkInUrl, extractPayload, secondsLeft } from "@/lib/qr";

const payload = "0b6c4a52-6f7e-4a0f-9a55-1f2e3d4c5b6a.59440123.0123456789abcdef0123";

describe("check-in QR", () => {
  it("builds a link the phone camera can open", () => {
    expect(checkInUrl("https://psschutp.vercel.app/", payload)).toBe(
      `https://psschutp.vercel.app/attendance/scan?c=${payload}`,
    );
  });

  it("reads the payload from our link or a bare payload", () => {
    expect(extractPayload(checkInUrl("https://x.vercel.app", payload))).toBe(payload);
    expect(extractPayload(`  ${payload}\n`)).toBe(payload);
  });

  it("ignores other QR codes and tampered payloads", () => {
    expect(extractPayload("https://example.com/menu")).toBeNull();
    expect(extractPayload("https://x.vercel.app/attendance/scan?c=nope")).toBeNull();
    expect(extractPayload("https://x.vercel.app/other?c=" + payload)).toBeNull();
    expect(extractPayload(payload.toUpperCase())).toBeNull();
    expect(extractPayload(payload + "0")).toBeNull();
    expect(extractPayload("hello")).toBeNull();
  });

  it("counts down in whole seconds and never below zero", () => {
    expect(secondsLeft(10_000, 0)).toBe(10);
    expect(secondsLeft(10_000, 9_001)).toBe(1);
    expect(secondsLeft(10_000, 12_000)).toBe(0);
  });
});
