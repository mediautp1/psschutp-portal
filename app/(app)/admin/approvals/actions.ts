"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbErrorKey, type ActionResult } from "@/lib/db-errors";
import { sendPendingNotifications } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";

// Approvals (exco_admin) and reversals (super_admin). The database checks the
// permission and that the approver isn't the submitter or director.

const uuid = z.uuid();
const note = (fd: FormData) =>
  String(fd.get("note") ?? "")
    .trim()
    .slice(0, 1000);

function done(error: { code?: string; message?: string } | null, paths: string[]): ActionResult {
  if (error) return { ok: false, error: dbErrorKey(error) };
  for (const p of ["/admin/approvals", "/points", ...paths]) revalidatePath(p);
  return { ok: true };
}

export async function approveProgram(id: string, fd: FormData): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_program", { p_program_id: id, p_note: note(fd) });
  if (!error) after(() => sendPendingNotifications());
  return done(error, [`/admin/programs/${id}`, "/admin/programs"]);
}

export async function returnProgram(
  id: string,
  reject: boolean,
  fd: FormData,
): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  if (!note(fd)) return { ok: false, error: "reason_required" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("return_program", {
    p_program_id: id,
    p_note: note(fd),
    p_reject: reject,
  });
  return done(error, [`/admin/programs/${id}`, "/admin/programs"]);
}

export async function reviewSetEffort(
  programId: string,
  roleId: string,
  effort: string,
): Promise<ActionResult> {
  const parsed = z.enum(["below", "met", "exceeded"]).safeParse(effort);
  if (!uuid.safeParse(roleId).success || !parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_set_effort", {
    p_role_id: roleId,
    p_effort: parsed.data,
  });
  return done(error, [`/admin/approvals/program/${programId}`]);
}

export async function reverseProgram(id: string, fd: FormData): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  if (!note(fd)) return { ok: false, error: "reason_required" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reverse_program", { p_program_id: id, p_reason: note(fd) });
  return done(error, [`/admin/programs/${id}`, "/admin/programs"]);
}

export async function approvePerformance(id: string, fd: FormData): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_performance", {
    p_performance_id: id,
    p_note: note(fd),
  });
  if (!error) after(() => sendPendingNotifications());
  return done(error, [`/admin/performances/${id}`, "/admin/performances", "/club"]);
}

export async function returnPerformance(
  id: string,
  reject: boolean,
  fd: FormData,
): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  if (!note(fd)) return { ok: false, error: "reason_required" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("return_performance", {
    p_performance_id: id,
    p_note: note(fd),
    p_reject: reject,
  });
  return done(error, [`/admin/performances/${id}`, "/admin/performances"]);
}

export async function reversePerformance(id: string, fd: FormData): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  if (!note(fd)) return { ok: false, error: "reason_required" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reverse_performance", {
    p_performance_id: id,
    p_reason: note(fd),
  });
  return done(error, [`/admin/performances/${id}`, "/admin/performances", "/club"]);
}
