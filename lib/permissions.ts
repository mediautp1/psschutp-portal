// Permission levels, lowest to highest. Mirrors the Postgres enum
// `public.permission_level` and the function `public.current_permission()`.
//
// FOR THE UI ONLY (showing or hiding buttons and menu items). The database
// enforces every rule with Row-Level Security; never rely on this file for security.

export const PERMISSION_LEVELS = [
  "viewer",
  "member",
  "trainer",
  "exco",
  "exco_admin",
  "super_admin",
] as const;

export type PermissionLevel = (typeof PERMISSION_LEVELS)[number];

export const MEMBER_STATUSES = ["pending", "active", "alumni", "suspended"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export function isPermissionLevel(value: unknown): value is PermissionLevel {
  return typeof value === "string" && (PERMISSION_LEVELS as readonly string[]).includes(value);
}

/** Position in the ladder: viewer = 0 … super_admin = 5. */
export function rank(level: PermissionLevel): number {
  return PERMISSION_LEVELS.indexOf(level);
}

/** True when `level` is at least `min`. A missing level (not active) is never enough. */
export function atLeast(level: PermissionLevel | null | undefined, min: PermissionLevel): boolean {
  return level != null && rank(level) >= rank(min);
}

/**
 * Effective permission = the highest of the base level and the levels of all
 * titles held in the current term. Inactive members have no permission.
 */
export function effectivePermission(
  base: PermissionLevel,
  currentTermTitleLevels: readonly PermissionLevel[],
  status: MemberStatus,
): PermissionLevel | null {
  if (status !== "active") return null;
  return [base, ...currentTermTitleLevels].reduce((a, b) => (rank(b) > rank(a) ? b : a));
}

/** Levels that someone with `own` level may hand out (never above their own). */
export function grantableLevels(own: PermissionLevel | null): PermissionLevel[] {
  if (!own) return [];
  return PERMISSION_LEVELS.filter((l) => rank(l) <= rank(own));
}

/**
 * Who runs class (open, show QR, mark attendance, close, cancel): trainer,
 * exco_admin and super_admin, but NOT plain exco (strict spec; D-022).
 * Mirrors public.can_run_sessions().
 */
export function canRunSessions(p: PermissionLevel | null | undefined): boolean {
  return p === "trainer" || p === "exco_admin" || p === "super_admin";
}

// What each part of the app needs (see the permission matrix in CLAUDE.md § 5).
export const can = {
  viewApp: (p: PermissionLevel | null) => atLeast(p, "viewer"),
  manageMembers: (p: PermissionLevel | null) => atLeast(p, "exco_admin"),
  manageTerms: (p: PermissionLevel | null) => atLeast(p, "exco_admin"),
  manageTitles: (p: PermissionLevel | null) => atLeast(p, "exco_admin"),
  setSilatLevel: (p: PermissionLevel | null) => atLeast(p, "trainer"),
  editSettings: (p: PermissionLevel | null) => atLeast(p, "super_admin"),
  viewAuditLog: (p: PermissionLevel | null) => atLeast(p, "super_admin"),
  runSessions: (p: PermissionLevel | null) => canRunSessions(p),
  /** Write announcements (exco and above; Project Directors for their program in Phase 4). */
  post: (p: PermissionLevel | null) => atLeast(p, "exco"),
  manualAdjustPoints: (p: PermissionLevel | null) => atLeast(p, "exco_admin"),
  /** Create programs and pick their Project Director. */
  managePrograms: (p: PermissionLevel | null) => atLeast(p, "exco"),
  /** Record performances and participants (trainer, exco and above). */
  recordPerformances: (p: PermissionLevel | null) => atLeast(p, "trainer"),
  /** Approve programs and performances (never your own). */
  approve: (p: PermissionLevel | null) => atLeast(p, "exco_admin"),
  /** Shows the "Admin" section in the navigation. */
  seeAdmin: (p: PermissionLevel | null) => atLeast(p, "exco") || canRunSessions(p),
};
