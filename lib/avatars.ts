import "server-only";
import { createClient } from "@/lib/supabase/server";

type WithPhoto = { photo_path: string | null; avatar_url: string | null };

/**
 * Turns members' photo paths into viewable URLs. The avatars bucket is private, so
 * we ask Supabase for signed URLs (valid 1 hour), all in one request. Members
 * without an uploaded photo fall back to their Google picture.
 */
export async function photoUrls<T extends WithPhoto>(rows: T[]): Promise<Map<T, string | null>> {
  const paths = [...new Set(rows.map((r) => r.photo_path).filter((p): p is string => !!p))];
  const signed = new Map<string, string>();

  if (paths.length) {
    const supabase = await createClient();
    const { data } = await supabase.storage.from("avatars").createSignedUrls(paths, 60 * 60);
    data?.forEach((d) => {
      if (d.path && d.signedUrl) signed.set(d.path, d.signedUrl);
    });
  }

  return new Map(
    rows.map((r) => [r, (r.photo_path && signed.get(r.photo_path)) || r.avatar_url || null]),
  );
}

/** Same as photoUrls, for a single member. */
export async function photoUrl(row: WithPhoto): Promise<string | null> {
  return (await photoUrls([row])).get(row) ?? null;
}
