"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { errorKey, type ActionResult } from "@/lib/db-errors";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

// Terms admin (exco_admin). RLS enforces the permission; this is the friendly check.

const termSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    start_date: z.iso.date(),
    end_date: z.iso.date(),
  })
  .refine((v) => v.end_date > v.start_date);

async function allowed() {
  return atLeast((await getCurrentMember())?.permission, "exco_admin");
}

function done(error: { code?: string } | null): ActionResult {
  if (error) return { ok: false, error: errorKey(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createTerm(formData: FormData): Promise<ActionResult> {
  if (!(await allowed())) return { ok: false, error: "notAllowed" };
  const parsed = termSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("terms").insert(parsed.data);
  return done(error);
}

export async function updateTerm(termId: string, formData: FormData): Promise<ActionResult> {
  if (!(await allowed())) return { ok: false, error: "notAllowed" };
  const parsed = termSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !z.uuid().safeParse(termId).success)
    return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("terms").update(parsed.data).eq("id", termId);
  return done(error);
}

export async function setCurrentTerm(termId: string): Promise<ActionResult> {
  if (!(await allowed())) return { ok: false, error: "notAllowed" };
  if (!z.uuid().safeParse(termId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_current_term", { p_term_id: termId });
  return done(error);
}
