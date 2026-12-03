import "server-only";
import { photoUrls } from "@/lib/avatars";
import { createClient } from "@/lib/supabase/server";
import type { PickerMember } from "@/components/admin/member-picker";

/** Active members for pickers (name, programme · year, photo). */
export async function activeMembersForPicker(
  yearLabel: (year: number) => string,
): Promise<PickerMember[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("directory_members");
  const active = (data ?? [])
    .filter((m) => m.status === "active")
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const photos = await photoUrls(active);
  return active.map((m) => ({
    id: m.id,
    name: m.full_name,
    photo: photos.get(m) ?? null,
    detail: [m.programme, m.year_of_study ? yearLabel(m.year_of_study) : null]
      .filter(Boolean)
      .join(" · "),
  }));
}
