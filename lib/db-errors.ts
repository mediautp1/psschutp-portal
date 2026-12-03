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
