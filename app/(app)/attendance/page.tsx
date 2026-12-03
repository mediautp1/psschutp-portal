import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronRight, Flame, Percent, QrCode, ScanLine } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { StatusChip } from "@/components/attendance/status-chip";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveMember } from "@/lib/auth";
import { canRunSessions } from "@/lib/permissions";
import { getCurrentOrNextSession } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTerm } from "@/lib/terms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("attendance") };
}

export default async function AttendancePage() {
  const member = await requireActiveMember();
  const [t, ts, format, supabase, term] = await Promise.all([
    getTranslations("Attendance"),
    getTranslations("AttendanceStatus"),
    getFormatter(),
    createClient(),
    getCurrentTerm(),
  ]);
  const runner = canRunSessions(member.permission);

  const [{ data: summary }, { data: history }, session] = await Promise.all([
    term
      ? supabase
          .from("attendance_summary")
          .select("sessions_held, present, late, excused, absent, attendance_pct, current_streak")
          .eq("profile_id", member.id)
          .eq("term_id", term.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("attendance")
      .select("id, status, class_sessions!inner(starts_at, venue, status, kind)")
      .eq("profile_id", member.id)
      .order("class_sessions(starts_at)", { ascending: false })
      .limit(20),
    getCurrentOrNextSession(),
  ]);

  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={term ? term.name : undefined} />

      <Button asChild size="lg" className="h-14 text-base">
        <Link href="/attendance/scan">
          <ScanLine aria-hidden />
          {t("scan")}
        </Link>
      </Button>

      {/* Trainers: today's (or the next) session */}
      {runner && session ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="size-5 text-primary" aria-hidden />
              {session.status === "open" ? t("sessionOpen") : t("nextSession")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="font-semibold">{when(session.starts_at)}</span>
              <span className="text-sm text-muted-foreground">{session.venue}</span>
            </div>
            <Button asChild variant={session.status === "open" ? "default" : "outline"}>
              <Link href={`/attendance/session/${session.id}`}>
                <QrCode aria-hidden />
                {t("manageSession")}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* This term */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="flex flex-col gap-1">
            <Percent className="size-5 text-muted-foreground" aria-hidden />
            <span className="text-2xl font-semibold">
              {summary?.attendance_pct != null
                ? `${Math.round(Number(summary.attendance_pct))}%`
                : "—"}
            </span>
            <span className="text-sm text-muted-foreground">{t("termPct")}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-1">
            <Flame className="size-5 text-muted-foreground" aria-hidden />
            <span className="text-2xl font-semibold">{summary?.current_streak ?? 0}</span>
            <span className="text-sm text-muted-foreground">{t("streak")}</span>
          </CardContent>
        </Card>
      </div>
      {summary ? (
        <p className="-mt-2 text-sm text-muted-foreground">
          {t("counts", {
            held: summary.sessions_held ?? 0,
            present: summary.present ?? 0,
            late: summary.late ?? 0,
            excused: summary.excused ?? 0,
            absent: summary.absent ?? 0,
          })}
        </p>
      ) : null}

      {/* History */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("history")}</h2>
        {!history || history.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("noHistory")}
            </CardContent>
          </Card>
        ) : (
          <Card className="py-0">
            <ul className="divide-y">
              {history.map((a) => {
                const s = a.class_sessions;
                const cancelled = s.status === "cancelled";
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="flex min-w-0 flex-col">
                      <span className="text-base">{when(s.starts_at)}</span>
                      <span className="truncate text-sm text-muted-foreground">
                        {s.kind === "extra" ? `${t("extra")} · ` : ""}
                        {s.venue}
                      </span>
                    </div>
                    <StatusChip
                      status={cancelled ? "cancelled" : a.status}
                      label={cancelled ? ts("cancelled") : ts(a.status)}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      {runner ? (
        <Link
          href="/admin/sessions"
          className="flex h-12 items-center justify-between rounded-xl border bg-card px-4 text-sm hover:bg-muted"
        >
          {t("allSessions")}
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
