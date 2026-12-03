import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Ban, Lock, Pencil, Play, QrCode } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { AttendanceChecklist } from "@/components/attendance/attendance-checklist";
import { StatusChip } from "@/components/attendance/status-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { canRunSessions } from "@/lib/permissions";
import { SESSION_COLUMNS } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import { cancelSession, closeSession, openSession, updateSession } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Session");
  return { title: t("title") };
}

type Status = "present" | "late" | "excused" | "absent";

// Trainer's control page for one class session.
export default async function SessionPage({ params }: PageProps<"/attendance/session/[id]">) {
  const member = await requireActiveMember();
  if (!canRunSessions(member.permission)) redirect("/attendance");
  const { id } = await params;
  const [t, tss, format, supabase] = await Promise.all([
    getTranslations("Session"),
    getTranslations("SessionStatus"),
    getFormatter(),
    createClient(),
  ]);

  const { data: session } = await supabase
    .from("class_sessions")
    .select(SESSION_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (!session) notFound();

  const canMark = session.status === "open" || session.status === "closed";
  const [{ data: attendance }, { data: directory }] = canMark
    ? await Promise.all([
        supabase.from("attendance").select("profile_id, status").eq("session_id", id),
        supabase.rpc("directory_members"),
      ])
    : [{ data: [] }, { data: [] }];

  const active = (directory ?? [])
    .filter((m) => m.status === "active")
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const photos = await photoUrls(active);
  const initial = Object.fromEntries(
    (attendance ?? []).map((a) => [a.profile_id, a.status as Status]),
  );

  const day = format.dateTime(new Date(session.starts_at), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const time = (iso: string) =>
    format.dateTime(new Date(iso), { hour: "numeric", minute: "2-digit" });
  const hhmm = (v: string) => v.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/attendance"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">{day}</h1>
              <p className="text-sm text-muted-foreground">
                {time(session.starts_at)} – {time(session.ends_at)} · {session.venue}
                {session.kind === "extra" ? ` · ${t("extra")}` : ""}
              </p>
            </div>
            <StatusChip status={session.status} label={tss(session.status)} />
          </div>

          {session.status === "cancelled" ? (
            <p className="text-sm">
              {t("cancelledBecause", { reason: session.cancel_reason ?? "" })}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {session.status === "scheduled" ? (
              <ActionButton action={openSession.bind(null, session.id)} success={t("opened")}>
                <Play aria-hidden />
                {t("open")}
              </ActionButton>
            ) : null}
            {session.status === "open" ? (
              <>
                <Button asChild>
                  <Link href={`/attendance/session/${session.id}/qr`}>
                    <QrCode aria-hidden />
                    {t("showQr")}
                  </Link>
                </Button>
                <ActionButton
                  action={closeSession.bind(null, session.id)}
                  success={t("closed")}
                  variant="outline"
                  confirm={{ title: t("closeTitle"), body: t("closeBody"), label: t("close") }}
                >
                  <Lock aria-hidden />
                  {t("close")}
                </ActionButton>
              </>
            ) : null}
            {session.status === "scheduled" || session.status === "open" ? (
              <>
                <FormDialog
                  trigger={
                    <Button variant="outline">
                      <Pencil aria-hidden />
                      {t("edit")}
                    </Button>
                  }
                  title={t("edit")}
                  submitLabel={t("save")}
                  success={t("saved")}
                  action={updateSession.bind(null, session.id)}
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="start_time">{t("start")}</Label>
                      <Input
                        id="start_time"
                        name="start_time"
                        type="time"
                        required
                        defaultValue={hhmm(session.start_time)}
                      />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label htmlFor="end_time">{t("end")}</Label>
                      <Input
                        id="end_time"
                        name="end_time"
                        type="time"
                        required
                        defaultValue={hhmm(session.end_time)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="venue">{t("venue")}</Label>
                    <Input
                      id="venue"
                      name="venue"
                      required
                      maxLength={120}
                      defaultValue={session.venue}
                    />
                  </div>
                </FormDialog>
                <FormDialog
                  trigger={
                    <Button variant="destructive">
                      <Ban aria-hidden />
                      {t("cancel")}
                    </Button>
                  }
                  title={t("cancelTitle")}
                  description={t("cancelBody")}
                  submitLabel={t("cancel")}
                  success={t("cancelled")}
                  action={cancelSession.bind(null, session.id)}
                >
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="reason">{t("reason")}</Label>
                    <Textarea
                      id="reason"
                      name="reason"
                      required
                      maxLength={300}
                      placeholder={t("cancelPlaceholder")}
                    />
                  </div>
                </FormDialog>
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {canMark ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("manual")}</CardTitle>
          </CardHeader>
          <CardContent>
            {session.status === "closed" ? (
              <p className="mb-4 text-sm text-muted-foreground">{t("closedHint")}</p>
            ) : null}
            <AttendanceChecklist
              sessionId={session.id}
              initial={initial}
              members={active.map((m) => ({
                id: m.id,
                name: m.full_name,
                photo: photos.get(m) ?? null,
                detail: [m.programme, m.year_of_study ? t("year", { year: m.year_of_study }) : null]
                  .filter(Boolean)
                  .join(" · "),
              }))}
            />
          </CardContent>
        </Card>
      ) : session.status === "scheduled" ? (
        <p className="text-sm text-muted-foreground">{t("openFirst")}</p>
      ) : null}
    </div>
  );
}
