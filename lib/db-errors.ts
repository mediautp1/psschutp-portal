// Turns a Postgres / Supabase error into a key under "Errors" in messages/*.json.
// Never send raw database messages to the browser.
export type ErrorKey =
  "notAllowed" | "notFound" | "invalidState" | "duplicate" | "invalid" | "failed";

export function errorKey(error: { code?: string } | null | undefined): ErrorKey {
  switch (error?.code) {
    case "42501": // permission denied / RLS
      return "notAllowed";
    case "P0002":
    case "PGRST116": // no rows
      return "notFound";
    case "P0001": // our functions: wrong state (e.g. not pending)
      return "invalidState";
    case "23505": // unique violation
      return "duplicate";
    case "23514": // check constraint
    case "22P02": // bad input syntax
      return "invalid";
    default:
      return "failed";
  }
}

export type ActionResult = { ok: true } | { ok: false; error: string };

// Named errors raised by our database functions (raise exception '<name>').
// Each has a message under "Errors" in messages/*.json.
const KNOWN_DB_ERRORS = new Set([
  "program_locked",
  "director_row_locked",
  "invalid_role",
  "member_not_active",
  "not_editable",
  "not_submitted",
  "not_approved",
  "cannot_approve_own",
  "no_participants",
  "performance_locked",
  "reason_required",
  "too_many_photos",
]);

/** Like errorKey, but keeps our own named database errors. */
export function dbErrorKey(error: { code?: string; message?: string } | null | undefined): string {
  if (error?.message && KNOWN_DB_ERRORS.has(error.message)) return error.message;
  return errorKey(error);
}
