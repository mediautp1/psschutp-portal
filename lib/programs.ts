import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Is this member the Project Director of any program still being prepared? */
export const directsOpenProgram = cache(async (memberId: string): Promise<boolean> => {
  const supabase = await createClient();
  const { count } = await supabase
    .from("programs")
    .select("id", { count: "exact", head: true })
    .eq("director_id", memberId)
    .in("status", ["planning", "active", "submitted"]);
  return (count ?? 0) > 0;
});

export const REVIEW_STATUSES = ["planning", "active", "submitted", "approved", "rejected"] as const;
