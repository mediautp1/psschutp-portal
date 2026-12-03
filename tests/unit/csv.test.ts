import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";

describe("csv", () => {
  it("quotes commas, quotes and new lines", () => {
    expect(csvCell("Ahmad, bin Ali")).toBe('"Ahmad, bin Ali"');
    expect(csvCell('Kata "hai"')).toBe('"Kata ""hai"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(12)).toBe("12");
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell(-5)).toBe("-5"); // real numbers (e.g. negative points) stay numbers
    expect(csvCell("@cmd")).toBe("'@cmd");
  });

  it("writes a header, rows and a BOM for Excel", () => {
    const out = toCsv(
      [{ n: "Siti", p: 3 }],
      [
        { header: "Nama", value: (r) => r.n },
        { header: "Mata", value: (r) => r.p },
      ],
    );
    expect(out).toBe("﻿Nama,Mata\r\nSiti,3\r\n");
  });
});
