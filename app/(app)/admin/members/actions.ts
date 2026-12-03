"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { errorKey, type ActionResult } from "@/lib/db-errors";
import { atLeast, MEMBER_STATUSES, PERMISSION_LEVELS } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

// Member admin actions. The database functions (approve_member, set_member_status,
// …) and RLS policies do the real permission checks; the check below only gives a
// quick, friendly "not allowed" before calling them.

const id = z.uuid();

async function guard(min: "trainer" | "exco_admin"): Promise<ActionResult | null> {
  const me = await getCurrentMember();
  return atLeast(me?.permission, min) ? null : { ok: false, error: "notAllowed" };
}

function done(error: { code?: string } | null, profileId?: string): ActionResult {
  if (error) return { ok: false, error: errorKey(error) };
  revalidatePath("/admin/members");
  if (profileId) revalidatePath(`/admin/members/${profileId}`);
  return { ok: true };
}

export async function approveMember(profileId: string): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  if (!id.safeParse(profileId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_member", { p_profile_id: profileId });
  return done(error, profileId);
}

export async function rejectMember(profileId: string): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  if (!id.safeParse(profileId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_member", { p_profile_id: profileId });
  return done(error);
}

export async function setMemberStatus(profileId: string, status: string): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  const parsed = z
    .object({ profileId: id, status: z.enum(MEMBER_STATUSES) })
    .safeParse({ profileId, status });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_status", {
    p_profile_id: parsed.data.profileId,
    p_status: parsed.data.status,
  });
  return done(error, profileId);
}

export async function setBasePermission(profileId: string, level: string): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  const parsed = z
    .object({ profileId: id, level: z.enum(PERMISSION_LEVELS) })
    .safeParse({ profileId, level });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_base_permission", {
    p_profile_id: parsed.data.profileId,
    p_level: parsed.data.level,
  });
  return done(error, profileId);
}

export async function setSilatLevel(
  profileId: string,
  silatLevelId: string,
): Promise<ActionResult> {
  const denied = await guard("trainer");
  if (denied) return denied;
  // "none" clears the level.
  const parsed = z
    .object({ profileId: id, silatLevelId: z.union([id, z.literal("none")]) })
    .safeParse({ profileId, silatLevelId });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_silat_level", {
    p_profile_id: parsed.data.profileId,
    // The generated types don't know the argument may be NULL; it may.
    p_silat_level_id: (parsed.data.silatLevelId === "none"
      ? null
      : parsed.data.silatLevelId) as string,
  });
  return done(error, profileId);
}

// Argument order lets the page bind member + term and the form pass the title.
export async function assignTitle(
  profileId: string,
  termId: string,
  titleId: string,
): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  const parsed = z
    .object({ profileId: id, titleId: id, termId: id })
    .safeParse({ profileId, titleId, termId });
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("title_assignments").insert({
    profile_id: parsed.data.profileId,
    title_id: parsed.data.titleId,
    term_id: parsed.data.termId,
  });
  return done(error, profileId);
}

export async function removeTitle(assignmentId: string, profileId: string): Promise<ActionResult> {
  const denied = await guard("exco_admin");
  if (denied) return denied;
  if (!id.safeParse(assignmentId).success || !id.safeParse(profileId).success) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("title_assignments")
    .delete({ count: "exact" })
    .eq("id", assignmentId);
  // RLS silently deletes nothing when not allowed (e.g. a title above your level).
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, profileId);
}
