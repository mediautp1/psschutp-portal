import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { QrDisplay } from "@/components/attendance/qr-display";
import { requireActiveMember } from "@/lib/auth";
import { canRunSessions } from "@/lib/permissions";
import { SESSION_COLUMNS } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Session");
  return { title: t("showQr") };
}

export default async function SessionQrPage({ params }: PageProps<"/attendance/session/[id]/qr">) {
  const member = await requireActiveMember();
  if (!canRunSessions(member.permission)) redirect("/attendance");
  const { id } = await params;
  const supabase = await createClient();
  const { data: session } = await supabase
    .from("class_sessions")
    .select(SESSION_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (!session) notFound();
  if (session.status !== "open") redirect(`/attendance/session/${id}`);

  const format = await getFormatter();
  const title = format.dateTime(new Date(session.starts_at), {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  });

  return <QrDisplay sessionId={session.id} title={title} venue={session.venue} />;
}
