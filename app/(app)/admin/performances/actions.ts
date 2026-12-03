"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { dbErrorKey, type ActionResult } from "@/lib/db-errors";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { checkPhoto } from "@/lib/validation/profile";

// Performances (trainers and above). RLS and the database guards enforce who may
// do what, and that nothing changes after submitting (except photos).

const uuid = z.uuid();
const perfSchema = z.object({
  name: z.string().trim().min(1).max(120),
  date: z.iso.date(),
  venue: z.string().trim().max(120).optional().default(""),
  organiser: z.string().trim().max(120).optional().default(""),
  type: z.enum(["rasmi", "pertandingan", "demonstrasi", "kebudayaan"]),
  placing: z.enum(["none", "1", "2", "3"]),
});

function fields(v: z.infer<typeof perfSchema>) {
  return {
    name: v.name,
    date: v.date,
    venue: v.venue || null,
    organiser: v.organiser || null,
    type: v.type,
    placing: v.placing === "none" ? null : Number(v.placing),
  };
}

function done(error: { code?: string; message?: string } | null, id?: string): ActionResult {
  if (error) return { ok: false, error: dbErrorKey(error) };
  revalidatePath("/admin/performances");
  if (id) revalidatePath(`/admin/performances/${id}`);
  return { ok: true };
}

export async function createPerformance(fd: FormData): Promise<ActionResult & { id?: string }> {
  const me = await getCurrentMember();
  if (!atLeast(me?.permission, "trainer")) return { ok: false, error: "notAllowed" };
  const parsed = perfSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("performances")
    .insert({ ...fields(parsed.data), created_by: me!.id, status: "active" })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: dbErrorKey(error) };
  revalidatePath("/admin/performances");
  return { ok: true, id: data.id };
}

export async function updatePerformance(id: string, fd: FormData): Promise<ActionResult> {
  const parsed = perfSchema.safeParse(Object.fromEntries(fd));
  if (!uuid.safeParse(id).success || !parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("performances")
    .update(fields(parsed.data), { count: "exact" })
    .eq("id", id);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, id);
}

export async function deletePerformance(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data: media } = await supabase
    .from("performance_media")
    .select("storage_path")
    .eq("performance_id", id);
  const { error, count } = await supabase
    .from("performances")
    .delete({ count: "exact" })
    .eq("id", id);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  if (!error && media?.length) {
    await supabase.storage.from("performance-media").remove(media.map((m) => m.storage_path));
  }
  return done(error);
}

const part = z.enum(["lead", "performer", "reserve", "crew"]);

export async function addParticipant(
  id: string,
  profileId: string,
  p: string,
): Promise<ActionResult> {
  if (
    !uuid.safeParse(id).success ||
    !uuid.safeParse(profileId).success ||
    !part.safeParse(p).success
  ) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("performance_participants")
    .insert({ performance_id: id, profile_id: profileId, part: p as z.infer<typeof part> });
  return done(error, id);
}

export async function updateParticipant(
  id: string,
  participantId: string,
  p: string,
): Promise<ActionResult> {
  if (!uuid.safeParse(participantId).success || !part.safeParse(p).success)
    return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("performance_participants")
    .update({ part: p as z.infer<typeof part> }, { count: "exact" })
    .eq("id", participantId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, id);
}

export async function removeParticipant(id: string, participantId: string): Promise<ActionResult> {
  if (!uuid.safeParse(participantId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("performance_participants")
    .delete({ count: "exact" })
    .eq("id", participantId);
  if (!error && count === 0) return { ok: false, error: "notAllowed" };
  return done(error, id);
}

export async function submitPerformance(id: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_performance", { p_performance_id: id });
  revalidatePath("/admin/approvals");
  return done(error, id);
}

const dims = z
  .array(
    z.object({
      width: z.number().int().min(1).max(10000),
      height: z.number().int().min(1).max(10000),
    }),
  )
  .max(10);

/** Adds photos (already compressed in the browser) to a performance. */
export async function addPerformancePhotos(id: string, fd: FormData): Promise<ActionResult> {
  if (!uuid.safeParse(id).success) return { ok: false, error: "invalid" };
  let sizes: z.infer<typeof dims>;
  try {
    sizes = dims.parse(JSON.parse(String(fd.get("sizes") ?? "[]")));
  } catch {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { count } = await supabase
    .from("performance_media")
    .select("id", { count: "exact", head: true })
    .eq("performance_id", id);
  if ((count ?? 0) + sizes.length > 20) return { ok: false, error: "tooManyPhotos" };

  for (const [i, size] of sizes.entries()) {
    const file = fd.get(`photo_${i}`);
    if (!(file instanceof File) || checkPhoto(file)) return { ok: false, error: "photoType" };
    const path = `${id}/${crypto.randomUUID()}.webp`;
    const { error: upErr } = await supabase.storage
      .from("performance-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) return { ok: false, error: "photoUpload" };
    const { error } = await supabase.from("performance_media").insert({
      performance_id: id,
      storage_path: path,
      width: size.width,
      height: size.height,
      display_order: (count ?? 0) + i,
    });
    if (error) {
      await supabase.storage.from("performance-media").remove([path]);
      return { ok: false, error: dbErrorKey(error) };
    }
  }
  revalidatePath("/club");
  return done(null, id);
}

export async function removePerformancePhoto(id: string, mediaId: string): Promise<ActionResult> {
  if (!uuid.safeParse(mediaId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data: media } = await supabase
    .from("performance_media")
    .select("storage_path")
    .eq("id", mediaId)
    .maybeSingle();
  if (!media) return { ok: false, error: "notFound" };
  await supabase.storage.from("performance-media").remove([media.storage_path]);
  const { error } = await supabase.from("performance_media").delete().eq("id", mediaId);
  revalidatePath("/club");
  return done(error, id);
}
