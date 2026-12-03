import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { sendPendingNotifications } from "@/lib/push";

// Called every minute by the database (pg_cron + pg_net) when notifications are
// waiting. Protected by a shared secret: PUSH_DISPATCH_SECRET here, and the same
// value in Supabase Vault as 'push_dispatch_secret'.
export async function POST(request: NextRequest) {
  const secret = process.env.PUSH_DISPATCH_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const ok =
    !!secret &&
    given.length === secret.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  try {
    return NextResponse.json(await sendPendingNotifications());
  } catch (error) {
    // No personal data in logs: only the error message.
    console.error(
      "push dispatch failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
