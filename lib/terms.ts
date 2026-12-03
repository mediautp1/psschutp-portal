import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** The current term (or null if exco hasn't set one). Cached per request. */
export const getCurrentTerm = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("terms")
    .select("id, name, start_date, end_date")
    .eq("is_current", true)
    .maybeSingle();
  return data;
});
