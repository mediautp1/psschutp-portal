"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentMember } from "@/lib/auth";
import { errorKey } from "@/lib/db-errors";
import { atLeast } from "@/lib/permissions";
import { sendPendingNotifications } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";
import { checkPhoto } from "@/lib/validation/profile";

// Creating and editing announcements (exco and above). RLS decides who may
// write which post; the storage policies decide who may upload its photos.

const photoItem = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("existing"), id: z.uuid() }),
  z.object({
    kind: z.literal("new"),
    file: z.number().int().min(0).max(9),
    width: z.number().int().min(1).max(10000),
    height: z.number().int().min(1).max(10000),
  }),
]);

const postSchema = z
  .object({
    id: z.uuid().optional(),
    body: z.string().trim().min(1).max(5000),
    category: z.enum(["latihan", "program", "persembahan", "makluman", "pencapaian"]),
    audience: z.enum(["all", "exco", "program"]),
    programId: z.uuid().optional(),
    pinned: z.boolean(),
    action: z.enum(["draft", "publish", "schedule"]),
    publishAt: z.iso.datetime({ offset: true }).optional(),
    photos: z.array(photoItem).max(10),
  })
  .refine((v) => v.action !== "schedule" || (v.publishAt && new Date(v.publishAt) > new Date()), {
    path: ["publishAt"],
  })
  .refine((v) => v.audience !== "program" || v.programId, { path: ["programId"] });

export type SavePostResult = { ok: true; id: string } | { ok: false; error: string };

export async function savePost(formData: FormData): Promise<SavePostResult> {
  // Exco post to anyone; a Project Director only to their own program (RLS checks).
  const me = await getCurrentMember();
  if (!me || me.status !== "active") return { ok: false, error: "notAllowed" };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("data") ?? ""));
  } catch {
    return { ok: false, error: "invalid" };
  }
  const parsed = postSchema.safeParse(raw);
  if (!parsed.success) {
    const scheduleProblem = parsed.error.issues.some((i) => i.path[0] === "publishAt");
    return { ok: false, error: scheduleProblem ? "scheduleInPast" : "invalid" };
  }
  const v = parsed.data;
  if (v.audience !== "program" && !atLeast(me.permission, "exco"))
    return { ok: false, error: "notAllowed" };
  const supabase = await createClient();

  // 1. Create (as a draft) or update the text and settings.
  let postId = v.id;
  const fields = {
    body: v.body,
    category: v.category,
    audience: v.audience,
    program_id: v.audience === "program" ? v.programId! : null,
    pinned: v.pinned,
  };
  if (postId) {
    const { error, count } = await supabase
      .from("posts")
      .update(fields, { count: "exact" })
      .eq("id", postId);
    if (error) return { ok: false, error: errorKey(error) };
    if (count === 0) return { ok: false, error: "notAllowed" };
  } else {
    const { data, error } = await supabase
      .from("posts")
      .insert({ ...fields, author_id: me.id, status: "draft" })
      .select("id")
      .single();
    if (error || !data) return { ok: false, error: errorKey(error) };
    postId = data.id;
  }

  // 2. Photos: upload new ones, delete removed ones, save the order.
  const { data: existing } = await supabase
    .from("post_media")
    .select("id, storage_path")
    .eq("post_id", postId);
  const keep = new Set(v.photos.flatMap((p) => (p.kind === "existing" ? [p.id] : [])));
  const removed = (existing ?? []).filter((m) => !keep.has(m.id));
  if (removed.length) {
    await supabase
      .from("post_media")
      .delete()
      .in(
        "id",
        removed.map((m) => m.id),
      );
    await supabase.storage.from("post-media").remove(removed.map((m) => m.storage_path));
  }

  for (const [order, item] of v.photos.entries()) {
    if (item.kind === "existing") {
      await supabase
        .from("post_media")
        .update({ display_order: order })
        .eq("id", item.id)
        .eq("post_id", postId);
      continue;
    }
    const file = formData.get(`photo_${item.file}`);
    if (!(file instanceof File) || checkPhoto(file)) return { ok: false, error: "photoType" };
    const path = `${postId}/${crypto.randomUUID()}.webp`;
    const { error: upErr } = await supabase.storage
      .from("post-media")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) return { ok: false, error: "photoUpload" };
    const { error: rowErr } = await supabase.from("post_media").insert({
      post_id: postId,
      storage_path: path,
      width: item.width,
      height: item.height,
      display_order: order,
    });
    if (rowErr) {
      await supabase.storage.from("post-media").remove([path]);
      return {
        ok: false,
        error: rowErr.message === "too_many_photos" ? "tooManyPhotos" : errorKey(rowErr),
      };
    }
  }

  // 3. Publish state last, so a notification never goes out before the photos exist.
  const state =
    v.action === "publish"
      ? { status: "published" as const, publish_at: null }
      : v.action === "schedule"
        ? { status: "scheduled" as const, publish_at: v.publishAt! }
        : { status: "draft" as const, publish_at: null };
  const { error: stateErr } = await supabase.from("posts").update(state).eq("id", postId);
  if (stateErr) return { ok: false, error: errorKey(stateErr) };

  if (v.action === "publish") after(() => sendPendingNotifications());
  revalidatePath("/");
  revalidatePath("/admin/posts");
  return { ok: true, id: postId! };
}

export async function setPostHidden(postId: string, hidden: boolean) {
  if (!z.uuid().safeParse(postId).success) return { ok: false as const, error: "invalid" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("posts")
    .update({ hidden }, { count: "exact" })
    .eq("id", postId);
  if (error || count === 0)
    return { ok: false as const, error: error ? errorKey(error) : "notAllowed" };
  revalidatePath("/");
  revalidatePath("/admin/posts");
  return { ok: true as const };
}

export async function deletePost(postId: string) {
  if (!z.uuid().safeParse(postId).success) return { ok: false as const, error: "invalid" };
  const supabase = await createClient();
  if (!(await supabase.rpc("can_edit_post", { p_post_id: postId })).data) {
    return { ok: false as const, error: "notAllowed" };
  }
  // Photos first: the storage rules need the post to still exist.
  const { data: media } = await supabase
    .from("post_media")
    .select("storage_path")
    .eq("post_id", postId);
  if (media?.length)
    await supabase.storage.from("post-media").remove(media.map((m) => m.storage_path));
  const { error, count } = await supabase.from("posts").delete({ count: "exact" }).eq("id", postId);
  if (error || count === 0)
    return { ok: false as const, error: error ? errorKey(error) : "notAllowed" };
  revalidatePath("/");
  revalidatePath("/admin/posts");
  return { ok: true as const };
}
