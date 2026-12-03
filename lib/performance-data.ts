import "server-only";
import { photoUrls } from "@/lib/avatars";
import { createClient } from "@/lib/supabase/server";

/** Participants of a performance with names/photos, and its photos (signed URLs). */
export async function loadPerformanceDetails(performanceId: string) {
  const supabase = await createClient();
  const [{ data: participants }, { data: media }] = await Promise.all([
    supabase
      .from("performance_participants")
      .select("id, profile_id, part, computed_points")
      .eq("performance_id", performanceId)
      .order("created_at"),
    supabase
      .from("performance_media")
      .select("id, storage_path, width, height")
      .eq("performance_id", performanceId)
      .order("display_order"),
  ]);
  const ids = [...new Set((participants ?? []).map((p) => p.profile_id))];
  const { data: cards } = ids.length
    ? await supabase.rpc("member_cards", { p_ids: ids })
    : { data: [] };
  const photos = await photoUrls(cards ?? []);
  const person = new Map(
    (cards ?? []).map((c) => [c.id, { name: c.full_name, photo: photos.get(c) ?? null }]),
  );

  const { data: signed } = media?.length
    ? await supabase.storage.from("performance-media").createSignedUrls(
        media.map((m) => m.storage_path),
        3600,
      )
    : { data: [] };
  const url = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return {
    participants: (participants ?? []).map((p) => ({
      id: p.id,
      profileId: p.profile_id,
      name: person.get(p.profile_id)?.name ?? "?",
      photo: person.get(p.profile_id)?.photo ?? null,
      part: p.part,
      computedPoints: p.computed_points,
    })),
    photos: (media ?? []).flatMap((m) => {
      const u = url.get(m.storage_path);
      return u ? [{ id: m.id, url: u, width: m.width, height: m.height }] : [];
    }),
  };
}
