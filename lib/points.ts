// Points rules for the live previews (Project Director screen, approvals).
// The database computes the real points on approval (public.program_role_points,
// public.performance_points); this mirrors it so people see the same numbers.

export type Effort = "below" | "met" | "exceeded";
export type Part = "lead" | "performer" | "reserve" | "crew";
export type Rule = { activity_key: string; points: number; min_adjust: number; max_adjust: number };

/** Program role: rule points + effort (below = min_adjust, met = 0, exceeded = max_adjust). */
export function programRolePoints(rule: Rule | undefined, effort: Effort): number {
  if (!rule) return 0;
  const adjust = effort === "below" ? rule.min_adjust : effort === "exceeded" ? rule.max_adjust : 0;
  return rule.points + adjust;
}

/** Performance part → its point rule. */
export function partRuleKey(part: Part): string {
  return part === "lead"
    ? "perf_lead"
    : part === "performer"
      ? "perf_performer"
      : "perf_reserve_crew";
}

/**
 * Performance: part points, plus the placing bonus (1st/2nd/3rd) for the lead and
 * performers only. Reserve and crew get no placing bonus.
 */
export function performancePoints(
  part: Part,
  placing: number | null,
  rules: Map<string, Rule>,
): { part: number; bonus: number; total: number } {
  const partPoints = rules.get(partRuleKey(part))?.points ?? 0;
  const bonus =
    placing && (part === "lead" || part === "performer")
      ? (rules.get(`perf_place_${placing}`)?.points ?? 0)
      : 0;
  return { part: partPoints, bonus, total: partPoints + bonus };
}
