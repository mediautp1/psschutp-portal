"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { errorKey, type ActionResult } from "@/lib/db-errors";
import { atLeast, PERMISSION_LEVELS } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

// Titles admin (exco_admin). RLS stops anyone creating or editing a title above
// their own level; this is only the friendly check.

const titleSchema = z.object({
  name_ms: z.string().trim().min(1).max(80),
  name_en: z.string().trim().min(1).max(80),
  permission_level: z.enum(PERMISSION_LEVELS),
  bureau: z
    .string()
    .trim()
    .max(80)
    .transform((v) => v || null),
  parent_title_id: z
    .union([z.uuid(), z.literal("none")])
    .transform((v) => (v === "none" ? null : v)),
  display_order: z.coerce.number().int().min(0).max(9999),
  // Unchecked switches send nothing.
  active: z
    .literal("on")
    .optional()
    .transform((v) => v === "on"),
});

async function allowed() {
  return atLeast((await getCurrentMember())?.permission, "exco_admin");
}

function done(error: { code?: string } | null, count?: number | null): ActionResult {
  if (error) return { ok: false, error: errorKey(error) };
  if (count === 0) return { ok: false, error: "notAllowed" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createTitle(formData: FormData): Promise<ActionResult> {
  if (!(await allowed())) return { ok: false, error: "notAllowed" };
  const parsed = titleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("titles").insert(parsed.data);
  return done(error);
}

export async function updateTitle(titleId: string, formData: FormData): Promise<ActionResult> {
  if (!(await allowed())) return { ok: false, error: "notAllowed" };
  const parsed = titleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !z.uuid().safeParse(titleId).success)
    return { ok: false, error: "invalid" };
  if (parsed.data.parent_title_id === titleId) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("titles")
    .update(parsed.data, { count: "exact" })
    .eq("id", titleId);
  return done(error, count);
}
