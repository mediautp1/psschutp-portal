"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { dbErrorKey, type ActionResult } from "@/lib/db-errors";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

// Programs: exco create and edit details; the Project Director (or exco) builds
// the list of contributors and submits. RLS and the database guards enforce it.

const uuid = z.uuid();
const programSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000).optional().default(""),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
    director_id: uuid,
  })
  .refine((v) => v.end_date >= v.start_date);

function done(error: { code?: string; message?: string } | null, programId?: string): ActionResult {
  if (error) return { ok: false, error: dbErrorKey(error) };
  revalidatePath("/admin/programs");
  if (programId) revalidatePath(`/admin/programs/${programId}`);
  return { ok: true };
}

export async function createProgram(formData: FormData): Promise<ActionResult & { id?: string }> {
  const me = await getCurrentMember();
  if (!atLeast(me?.permission, "exco")) return { ok: false, error: "notAllowed" };
  const parsed = programSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("programs")
    .insert({
      ...parsed.data,
      description: parsed.data.description || null,
      created_by: me!.id,
      status: "active",
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbErrorKey(error) };
  revalidatePath("/admin/programs");
  return { ok: true, id: data.id };
}

export async function updateProgram(programId: string, formData: FormData): Promise<ActionResult> {
  const parsed = programSchema.safeParse(Object.fromEntries(formData));
  if (!uuid.safeParse(programId).success || !parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("programs")
    .update({ ...parsed.data, description: parsed.data.description || null }, { count: "exact" })
    .eq("id", programId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, programId);
}

export async function deleteProgram(programId: string): Promise<ActionResult> {
  if (!uuid.safeParse(programId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("programs")
    .delete({ count: "exact" })
    .eq("id", programId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error);
}

const roleSchema = z.object({
  roleKey: z.string().regex(/^prog_[a-z_]+$/),
  effort: z.enum(["below", "met", "exceeded"]),
  note: z.string().trim().max(300).optional(),
});

export async function addRole(
  programId: string,
  profileId: string,
  roleKey: string,
): Promise<ActionResult> {
  const parsed = roleSchema.safeParse({ roleKey, effort: "met" });
  if (!uuid.safeParse(programId).success || !uuid.safeParse(profileId).success || !parsed.success) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("program_roles").insert({
    program_id: programId,
    profile_id: profileId,
    role_key: parsed.data.roleKey,
    effort: "met",
  });
  return done(error, programId);
}

export async function updateRole(
  programId: string,
  roleId: string,
  roleKey: string,
  effort: string,
  note: string,
): Promise<ActionResult> {
  const parsed = roleSchema.safeParse({ roleKey, effort, note });
  if (!uuid.safeParse(roleId).success || !parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("program_roles")
    .update(
      { role_key: parsed.data.roleKey, effort: parsed.data.effort, note: parsed.data.note || null },
      { count: "exact" },
    )
    .eq("id", roleId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, programId);
}

export async function removeRole(programId: string, roleId: string): Promise<ActionResult> {
  if (!uuid.safeParse(roleId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("program_roles")
    .delete({ count: "exact" })
    .eq("id", roleId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, programId);
}

export async function submitProgram(programId: string): Promise<ActionResult> {
  if (!uuid.safeParse(programId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_program", { p_program_id: programId });
  revalidatePath("/admin/approvals");
  return done(error, programId);
}
