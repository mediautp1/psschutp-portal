"use server";

import { revalidatePath } from "next/cache";
import { getCurrentMember } from "@/lib/auth";
import type { ActionResult } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

/** Hide (or show) my name and photo on the leaderboard. */
export async function setLeaderboardOptOut(optOut: boolean): Promise<ActionResult> {
  const me = await getCurrentMember();
  if (!me) return { ok: false, error: "notAllowed" };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ leaderboard_opt_out: !!optOut })
    .eq("id", me.id);
  if (error) return { ok: false, error: "failed" };
  revalidatePath("/points/leaderboard");
  return { ok: true };
}
