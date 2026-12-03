import "server-only";
import { createClient } from "@/lib/supabase/server";

// Columns the app may read from class_sessions. qr_secret is deliberately not
// granted to the app, so select("*") would be refused: always use this list.
export const SESSION_COLUMNS =
  "id, term_id, date, start_time, end_time, starts_at, ends_at, venue, kind, status, cancel_reason, opened_at, closed_at";

/**
 * The session a trainer should see on the Attendance page: an open one first,
 * otherwise the next one that hasn't ended.
 */
export async function getCurrentOrNextSession() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("class_sessions")
    .select(SESSION_COLUMNS)
    .in("status", ["open", "scheduled"])
    .gt("ends_at", new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString())
    .order("starts_at", { ascending: true })
    .limit(10);
  const rows = data ?? [];
  const now = Date.now();
  return (
    rows.find((s) => s.status === "open") ??
    rows.find((s) => s.status === "scheduled" && new Date(s.ends_at).getTime() > now) ??
    null
  );
}
