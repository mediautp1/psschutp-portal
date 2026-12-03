import "server-only";
import { sendNotification, setVapidDetails } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { previewText } from "@/lib/text";

// Sends web push notifications for newly published posts.
//
// When a post goes live, the database adds it to notification_outbox. This runs
// right after publishing (from the server action) and every minute from pg_cron
// via POST /api/push/dispatch, so scheduled posts are covered too.

const CATEGORY_MS: Record<string, string> = {
  latihan: "Latihan",
  program: "Program",
  persembahan: "Persembahan",
  makluman: "Makluman",
  pencapaian: "Pencapaian",
};

export async function sendPendingNotifications(): Promise<{ posts: number; sent: number }> {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!publicKey || !privateKey || !site) return { posts: 0, sent: 0 };
  // Push services need an https: (or mailto:) contact. Local dev runs on http://,
  // so fall back to a placeholder there; production uses the real site address.
  setVapidDetails(
    site.startsWith("https://") ? site : "https://localhost.invalid",
    publicKey,
    privateKey,
  );

  const db = createAdminClient();
  const { data: queue } = await db
    .from("notification_outbox")
    .select("id, post_id, attempts, posts(body, category, hidden, status)")
    .is("sent_at", null)
    .lt("attempts", 5)
    .order("created_at")
    .limit(10);

  let sent = 0;
  for (const item of queue ?? []) {
    // Claim it first so two runs don't send the same post twice.
    const { data: claimed } = await db
      .from("notification_outbox")
      .update({ attempts: item.attempts + 1, sent_at: new Date().toISOString() })
      .eq("id", item.id)
      .is("sent_at", null)
      .select("id");
    if (!claimed?.length) continue;

    const post = item.posts;
    if (!post || post.hidden || post.status !== "published") continue;

    const payload = JSON.stringify({
      title: `PSSCHUTP · ${CATEGORY_MS[post.category] ?? "Makluman"}`,
      body: previewText(post.body),
      url: `/posts/${item.post_id}`,
    });

    const { data: recipients } = await db.rpc("push_recipients", { p_post_id: item.post_id });
    const results = await Promise.allSettled(
      (recipients ?? []).map((r) =>
        sendNotification(
          { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
          payload,
          { TTL: 60 * 60 * 24 },
        ),
      ),
    );

    // Subscriptions the browser has dropped (404/410) are deleted.
    const gone: string[] = [];
    results.forEach((res, i) => {
      if (res.status === "fulfilled") sent++;
      else {
        const code = (res.reason as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) gone.push(recipients![i].endpoint);
      }
    });
    if (gone.length) await db.from("push_subscriptions").delete().in("endpoint", gone);
  }

  sent += await sendMemberNotifications(db);
  return { posts: queue?.length ?? 0, sent };
}

/** Direct notifications to one member (e.g. "Program approved: +23 points"). */
async function sendMemberNotifications(db: ReturnType<typeof createAdminClient>): Promise<number> {
  const { data: queue } = await db
    .from("member_notifications")
    .select("id, profile_id, title, body, url, attempts")
    .is("sent_at", null)
    .lt("attempts", 5)
    .order("created_at")
    .limit(50);

  let sent = 0;
  for (const item of queue ?? []) {
    const { data: claimed } = await db
      .from("member_notifications")
      .update({ attempts: item.attempts + 1, sent_at: new Date().toISOString() })
      .eq("id", item.id)
      .is("sent_at", null)
      .select("id");
    if (!claimed?.length) continue;

    const { data: subs } = await db.rpc("member_push_subscriptions", {
      p_profile_id: item.profile_id,
    });
    const payload = JSON.stringify({ title: item.title, body: item.body, url: item.url });
    const results = await Promise.allSettled(
      (subs ?? []).map((r) =>
        sendNotification(
          { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
          payload,
          {
            TTL: 60 * 60 * 24,
          },
        ),
      ),
    );
    const gone: string[] = [];
    results.forEach((res, i) => {
      if (res.status === "fulfilled") sent++;
      else {
        const code = (res.reason as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) gone.push(subs![i].endpoint);
      }
    });
    if (gone.length) await db.from("push_subscriptions").delete().in("endpoint", gone);
  }
  return sent;
}
