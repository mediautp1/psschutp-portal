"use server";

import { z } from "zod";
import type { ActionResult } from "@/lib/db-errors";
import { createClient } from "@/lib/supabase/server";

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Saves this browser's push subscription for the signed-in member. */
export async function savePushSubscription(subscription: unknown): Promise<ActionResult> {
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: parsed.data.endpoint,
    p_p256dh: parsed.data.keys.p256dh,
    p_auth: parsed.data.keys.auth,
  });
  return error ? { ok: false, error: "failed" } : { ok: true };
}

/** Removes this browser's subscription (RLS: only your own). */
export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  if (typeof endpoint !== "string" || endpoint.length > 1000)
    return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return error ? { ok: false, error: "failed" } : { ok: true };
}
