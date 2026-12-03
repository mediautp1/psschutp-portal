import { describe, expect, it } from "vitest";
import { performancePoints, programRolePoints, type Rule } from "@/lib/points";

const rule = (activity_key: string, points: number, min = 0, max = 0): Rule => ({
  activity_key,
  points,
  min_adjust: min,
  max_adjust: max,
});

describe("programRolePoints (same numbers as the database)", () => {
  const committee = rule("prog_committee", 6, -2, 3);
  it("applies effort", () => {
    expect(programRolePoints(committee, "below")).toBe(4);
    expect(programRolePoints(committee, "met")).toBe(6);
    expect(programRolePoints(committee, "exceeded")).toBe(9);
  });
  it("is 0 for an unknown role", () => {
    expect(programRolePoints(undefined, "met")).toBe(0);
  });
});

describe("performancePoints", () => {
  const rules = new Map(
    [
      rule("perf_lead", 15),
      rule("perf_performer", 10),
      rule("perf_reserve_crew", 5),
      rule("perf_place_1", 15),
      rule("perf_place_2", 10),
      rule("perf_place_3", 5),
    ].map((r) => [r.activity_key, r]),
  );

  it("gives the placing bonus to lead and performers only", () => {
    expect(performancePoints("lead", 1, rules)).toEqual({ part: 15, bonus: 15, total: 30 });
    expect(performancePoints("performer", 2, rules)).toEqual({ part: 10, bonus: 10, total: 20 });
    expect(performancePoints("crew", 1, rules)).toEqual({ part: 5, bonus: 0, total: 5 });
    expect(performancePoints("reserve", 3, rules)).toEqual({ part: 5, bonus: 0, total: 5 });
  });

  it("no placing, no bonus", () => {
    expect(performancePoints("lead", null, rules).total).toBe(15);
  });
});
