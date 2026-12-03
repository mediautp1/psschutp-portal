"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { errorKey, type ActionResult } from "@/lib/db-errors";
import { getCurrentMember } from "@/lib/auth";
import { loadFeedPage, REACTIONS } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

const uuid = z.uuid();

/** Next page of the feed (infinite scroll). */
export async function loadMorePosts(before: string) {
  if (!z.iso.datetime({ offset: true }).safeParse(before).success)
    return { posts: [], nextCursor: null };
  return loadFeedPage(before);
}

/** Set, change or remove (null) the member's reaction to a post. */
export async function setReaction(postId: string, type: string | null): Promise<ActionResult> {
  const me = await getCurrentMember();
  if (!me || !uuid.safeParse(postId).success) return { ok: false, error: "invalid" };
  if (type !== null && !(REACTIONS as readonly string[]).includes(type))
    return { ok: false, error: "invalid" };
  const supabase = await createClient();

  if (type === null) {
    const { error } = await supabase
      .from("post_reactions")
      .delete()
      .eq("post_id", postId)
      .eq("profile_id", me.id);
    return error ? { ok: false, error: errorKey(error) } : { ok: true };
  }
  const reaction = type as (typeof REACTIONS)[number];
  const { data: existing } = await supabase
    .from("post_reactions")
    .select("id")
    .eq("post_id", postId)
    .eq("profile_id", me.id)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("post_reactions").update({ type: reaction }).eq("id", existing.id)
    : await supabase
        .from("post_reactions")
        .insert({ post_id: postId, profile_id: me.id, type: reaction });
  return error ? { ok: false, error: errorKey(error) } : { ok: true };
}

export async function addComment(postId: string, formData: FormData): Promise<ActionResult> {
  const me = await getCurrentMember();
  const body = String(formData.get("body") ?? "").trim();
  if (!me || !uuid.safeParse(postId).success) return { ok: false, error: "invalid" };
  if (!body || body.length > 1000) return { ok: false, error: "commentLength" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("post_comments")
    .insert({ post_id: postId, profile_id: me.id, body });
  if (error)
    return {
      ok: false,
      error: error.message === "rate_limited" ? "rate_limited" : errorKey(error),
    };
  revalidatePath(`/posts/${postId}`);
  return { ok: true };
}

export async function setCommentHidden(
  commentId: string,
  postId: string,
  hidden: boolean,
): Promise<ActionResult> {
  if (!uuid.safeParse(commentId).success || !uuid.safeParse(postId).success)
    return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_comment_hidden", {
    p_comment_id: commentId,
    p_hidden: hidden,
  });
  if (error) return { ok: false, error: errorKey(error) };
  revalidatePath(`/posts/${postId}`);
  return { ok: true };
}
