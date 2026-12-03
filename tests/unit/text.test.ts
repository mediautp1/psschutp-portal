import { describe, expect, it } from "vitest";
import { previewText, toMytLocalInput } from "@/lib/text";

describe("previewText", () => {
  it("strips markdown symbols and keeps link text", () => {
    expect(previewText("## Latihan **ditangguhkan**\n\n- Sila [baca](https://x.y) notis")).toBe(
      "Latihan ditangguhkan Sila baca notis",
    );
  });

  it("shortens long text with an ellipsis", () => {
    const out = previewText("a ".repeat(200), 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith("…")).toBe(true);
  });
});

describe("toMytLocalInput", () => {
  it("shows a UTC time in Malaysia time for datetime-local inputs", () => {
    expect(toMytLocalInput("2026-12-24T13:30:00Z")).toBe("2026-12-24T21:30");
    expect(toMytLocalInput("2026-12-31T16:15:00Z")).toBe("2027-01-01T00:15");
    expect(toMytLocalInput(null)).toBe("");
  });
});
