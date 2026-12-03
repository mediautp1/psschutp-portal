"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { errorKey, type ActionResult } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

// Attendance actions. Every rule (who may run class, check-in window, QR
// signature, points) is enforced by the database functions they call.

const uuid = z.uuid();

// Error keys the database may return or raise; shown via messages "Attendance.errors".
const CHECK_IN_ERRORS = [
  "not_active",
  "rate_limited",
  "qr_invalid",
  "qr_expired",
  "session_not_open",
  "outside_window",
] as const;
const SESSION_ERRORS = [
  "not_today",
  "session_not_scheduled",
  "session_not_open",
  "session_not_editable",
  "session_not_found_or_cancelled",
  "reason_required",
  "past_date",
] as const;

export type CheckInResult =
  | { ok: true; status: "present" | "late" | "excused" | "absent"; already: boolean }
  | { ok: false; error: string };

export async function checkIn(payload: string): Promise<CheckInResult> {
  if (typeof payload !== "string" || payload.length > 200)
    return { ok: false, error: "qr_invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_in", { p_payload: payload });
  if (error || !data) return { ok: false, error: "failed" };
  const r = data as { ok: boolean; error?: string; status?: string; already?: boolean };
  if (!r.ok) {
    const known = (CHECK_IN_ERRORS as readonly string[]).includes(r.error ?? "");
    return { ok: false, error: known ? r.error! : "failed" };
  }
  revalidatePath("/attendance");
  revalidatePath("/points");
  return { ok: true, status: r.status as "present", already: Boolean(r.already) };
}

export type QrState =
  | { ok: true; token: string; expiresInMs: number; checkedIn: number }
  | { ok: false; error: string };

/** For the trainer's QR screen; polled every few seconds. */
export async function getSessionQr(sessionId: string): Promise<QrState> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("session_qr", { p_session_id: sessionId });
  if (error || !data) return { ok: false, error: sessionError(error) };
  const r = data as { token: string; expires_in_ms: number; checked_in: number };
  return {
    ok: true,
    token: r.token,
    expiresInMs: Number(r.expires_in_ms),
    checkedIn: Number(r.checked_in),
  };
}

/** Database error → message key: our own session errors by name, else generic. */
function sessionError(error: { code?: string; message?: string } | null): string {
  if (
    error?.code === "P0001" &&
    (SESSION_ERRORS as readonly string[]).includes(error.message ?? "")
  ) {
    return error.message!;
  }
  return errorKey(error);
}

function done(error: { code?: string; message?: string } | null, sessionId?: string): ActionResult {
  if (error) return { ok: false, error: sessionError(error) };
  revalidatePath("/attendance");
  revalidatePath("/admin/sessions");
  if (sessionId) revalidatePath(`/attendance/session/${sessionId}`);
  return { ok: true };
}

export async function openSession(sessionId: string): Promise<ActionResult> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("open_session", { p_session_id: sessionId });
  return done(error, sessionId);
}

export async function closeSession(sessionId: string): Promise<ActionResult> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_session", { p_session_id: sessionId });
  return done(error, sessionId);
}

export async function cancelSession(sessionId: string, formData: FormData): Promise<ActionResult> {
  const reason = String(formData.get("reason") ?? "").trim();
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "invalid" };
  if (!reason || reason.length > 300) return { ok: false, error: "reason_required" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_session", {
    p_session_id: sessionId,
    p_reason: reason,
  });
  return done(error, sessionId);
}

const markSchema = z.object({
  sessionId: uuid,
  profileId: uuid,
  status: z.enum(["present", "late", "excused", "absent"]),
  reason: z.string().trim().max(300).optional(),
});

export async function markAttendance(
  sessionId: string,
  profileId: string,
  status: string,
  reason?: string,
): Promise<ActionResult> {
  const parsed = markSchema.safeParse({ sessionId, profileId, status, reason });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("mark_attendance", {
    p_session_id: parsed.data.sessionId,
    p_profile_id: parsed.data.profileId,
    p_status: parsed.data.status,
    p_reason: parsed.data.reason ?? "",
  });
  // No revalidate here: the checklist updates itself, and marking many members in
  // a row shouldn't re-render the page each time.
  if (error) return { ok: false, error: sessionError(error) };
  return { ok: true };
}

const sessionSchema = z.object({
  date: z.iso.date(),
  start_time: z.iso.time({ precision: -1 }),
  end_time: z.iso.time({ precision: -1 }),
  venue: z.string().trim().min(1).max(120),
});

export async function createExtraSession(formData: FormData): Promise<ActionResult> {
  const parsed = sessionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.start_time === parsed.data.end_time) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_extra_session", {
    p_date: parsed.data.date,
    p_start: parsed.data.start_time,
    p_end: parsed.data.end_time,
    p_venue: parsed.data.venue,
  });
  return done(error);
}

export async function updateSession(sessionId: string, formData: FormData): Promise<ActionResult> {
  const parsed = sessionSchema.omit({ date: true }).safeParse(Object.fromEntries(formData));
  if (
    !uuid.safeParse(sessionId).success ||
    !parsed.success ||
    parsed.data.start_time === parsed.data.end_time
  ) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_session", {
    p_session_id: sessionId,
    p_start: parsed.data.start_time,
    p_end: parsed.data.end_time,
    p_venue: parsed.data.venue,
  });
  return done(error, sessionId);
}
