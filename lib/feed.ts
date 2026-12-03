import "server-only";
import { getCurrentMember } from "@/lib/auth";
import { photoUrls } from "@/lib/avatars";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

export const REACTIONS = ["like", "love", "salute", "fire"] as const;
export type Reaction = (typeof REACTIONS)[number];
export const PAGE_SIZE = 20;

export type FeedPost = {
  id: string;
  body: string;
  category: "latihan" | "program" | "persembahan" | "makluman" | "pencapaian";
  audience: "all" | "exco" | "program";
  pinned: boolean;
  publishedAt: string;
  author: { id: string; name: string; photo: string | null } | null;
  media: { id: string; url: string; width: number; height: number }[];
  reactions: Record<Reaction, number>;
  myReaction: Reaction | null;
  commentCount: number;
  canEdit: boolean;
};

const POST_COLUMNS = "id, body, category, audience, pinned, published_at, author_id";

type Row = {
  id: string;
  body: string;
  category: FeedPost["category"];
  audience: FeedPost["audience"];
  pinned: boolean;
  published_at: string | null;
  author_id: string | null;
};

/**
 * One page of the feed. The first page (no cursor) starts with pinned posts.
 * `before` is the published_at of the last post already shown.
 * Row-Level Security decides which posts the member may see.
 */
export async function loadFeedPage(
  before?: string,
): Promise<{ posts: FeedPost[]; nextCursor: string | null }> {
  const supabase = await createClient();

  let query = supabase
    .from("posts")
    .select(POST_COLUMNS)
    .eq("status", "published")
    .eq("hidden", false)
    .eq("pinned", false)
    .order("published_at", { ascending: false })
    .limit(PAGE_SIZE);
  if (before) query = query.lt("published_at", before);

  const [{ data: pinned }, { data: page }] = await Promise.all([
    before
      ? Promise.resolve({ data: [] as Row[] })
      : supabase
          .from("posts")
          .select(POST_COLUMNS)
          .eq("status", "published")
          .eq("hidden", false)
          .eq("pinned", true)
          .order("published_at", { ascending: false })
          .limit(5),
    query,
  ]);

  const rows = [...(pinned ?? []), ...(page ?? [])];
  const posts = await hydrate(rows);
  const last = page?.[page.length - 1];
  return {
    posts,
    nextCursor: page && page.length === PAGE_SIZE && last?.published_at ? last.published_at : null,
  };
}

/** A single post (for its own page), or null if missing / not visible. */
export async function loadPost(id: string): Promise<FeedPost | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("posts").select(POST_COLUMNS).eq("id", id).maybeSingle();
  if (!data || !data.published_at) return null;
  return (await hydrate([data]))[0] ?? null;
}

/** Adds photos, counts, the member's own reaction and author details. */
async function hydrate(rows: Row[]): Promise<FeedPost[]> {
  if (rows.length === 0) return [];
  const supabase = await createClient();
  const me = await getCurrentMember();
  const ids = rows.map((r) => r.id);
  const authorIds = [...new Set(rows.map((r) => r.author_id).filter((x): x is string => !!x))];

  const [{ data: media }, { data: counts }, { data: mine }, { data: comments }, { data: authors }] =
    await Promise.all([
      supabase
        .from("post_media")
        .select("id, post_id, storage_path, width, height, display_order")
        .in("post_id", ids)
        .order("display_order"),
      supabase.from("post_reaction_counts").select("post_id, type, count").in("post_id", ids),
      me
        ? supabase
            .from("post_reactions")
            .select("post_id, type")
            .in("post_id", ids)
            .eq("profile_id", me.id)
        : Promise.resolve({ data: [] }),
      supabase.from("post_comment_counts").select("post_id, count").in("post_id", ids),
      authorIds.length
        ? supabase.rpc("member_cards", { p_ids: authorIds })
        : Promise.resolve({ data: [] }),
    ]);

  // Photos are private: one batch of signed URLs (valid 1 hour).
  const paths = (media ?? []).map((m) => m.storage_path);
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("post-media").createSignedUrls(paths, 60 * 60);
    data?.forEach((d) => d.path && d.signedUrl && signed.set(d.path, d.signedUrl));
  }
  const authorPhotos = await photoUrls(authors ?? []);
  const authorById = new Map(
    (authors ?? []).map((a) => [
      a.id,
      { id: a.id, name: a.full_name, photo: authorPhotos.get(a) ?? null },
    ]),
  );

  return rows.map((r) => {
    const reactions = Object.fromEntries(REACTIONS.map((k) => [k, 0])) as Record<Reaction, number>;
    (counts ?? [])
      .filter((c) => c.post_id === r.id)
      .forEach((c) => {
        if (c.type) reactions[c.type as Reaction] = c.count ?? 0;
      });
    return {
      id: r.id,
      body: r.body,
      category: r.category,
      audience: r.audience,
      pinned: r.pinned,
      publishedAt: r.published_at!,
      author: r.author_id ? (authorById.get(r.author_id) ?? null) : null,
      media: (media ?? [])
        .filter((m) => m.post_id === r.id && signed.has(m.storage_path))
        .map((m) => ({
          id: m.id,
          url: signed.get(m.storage_path)!,
          width: m.width,
          height: m.height,
        })),
      reactions,
      myReaction: ((mine ?? []).find((x) => x.post_id === r.id)?.type as Reaction) ?? null,
      commentCount: (comments ?? []).find((c) => c.post_id === r.id)?.count ?? 0,
      canEdit:
        !!me &&
        ((r.author_id === me.id && atLeast(me.permission, "exco")) ||
          atLeast(me.permission, "exco_admin")),
    };
  });
}
