import "server-only";
import { atLeast, type PermissionLevel } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

/** Programs a member may post to: exco → all not rejected; otherwise the ones they direct. */
export async function postablePrograms(memberId: string, permission: PermissionLevel) {
  const supabase = await createClient();
  let q = supabase
    .from("programs")
    .select("id, name")
    .neq("status", "rejected")
    .order("start_date", { ascending: false })
    .limit(50);
  if (!atLeast(permission, "exco")) q = q.eq("director_id", memberId);
  const { data } = await q;
  return data ?? [];
}
