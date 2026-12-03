import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Download, MessageCircle, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { FormDialog } from "@/components/admin/form-dialog";
import { StatusChip } from "@/components/attendance/status-chip";
import { MemberAvatar } from "@/components/member-avatar";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createExtraSession } from "@/app/(app)/attendance/actions";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { canRunSessions } from "@/lib/permissions";
import { whatsAppLink } from "@/lib/phone";
import { SESSION_COLUMNS } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("sessions") };
}

const VIEWS = ["upcoming", "past", "members"] as const;
type View = (typeof VIEWS)[number];

export default async function SessionsAdminPage({ searchParams }: PageProps<"/admin/sessions">) {
  const member = await requireActiveMember();
  if (!canRunSessions(member.permission)) redirect("/");
  const sp = await searchParams;
  const view: View = VIEWS.includes(sp.view as View) ? (sp.view as View) : "upcoming";

  const [t, tss, format, supabase, term] = await Promise.all([
    getTranslations("SessionsAdmin"),
    getTranslations("SessionStatus"),
    getFormatter(),
    createClient(),
    getCurrentTerm(),
  ]);
  const { data: settings } = await supabase
    .from("settings")
    .select("class_start_time, class_end_time, default_venue, attendance_warning_threshold")
    .single();

  const when = (iso: string) =>
    format.dateTime(new Date(iso), {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  const nowIso = new Date().toISOString();

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex gap-2">
            <Button
              asChild
              variant="outline"
              size="icon"
              aria-label={t(view === "members" ? "exportAttendance" : "exportSessions")}
            >
              <a
                href={view === "members" ? "/api/export/attendance" : "/api/export/sessions"}
                download
              >
                <Download aria-hidden />
              </a>
            </Button>
            <FormDialog
              trigger={
                <Button>
                  <Plus aria-hidden />
                  <span className="sr-only sm:not-sr-only">{t("extra")}</span>
                </Button>
              }
              title={t("extra")}
              description={t("extraHint")}
              submitLabel={t("create")}
              success={t("created")}
              action={createExtraSession}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="date">{t("date")}</Label>
                <Input id="date" name="date" type="date" required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="start_time">{t("start")}</Label>
                  <Input
                    id="start_time"
                    name="start_time"
                    type="time"
                    required
                    defaultValue={settings?.class_start_time.slice(0, 5)}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="end_time">{t("end")}</Label>
                  <Input
                    id="end_time"
                    name="end_time"
                    type="time"
                    required
                    defaultValue={settings?.class_end_time.slice(0, 5)}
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
                  defaultValue={settings?.default_venue}
                />
              </div>
            </FormDialog>
          </div>
        }
      />

      <nav aria-label={t("views")} className="mb-4 flex gap-1 rounded-lg bg-muted p-1">
        {VIEWS.map((v) => (
          <Link
            key={v}
            href={{ query: { view: v } }}
            aria-current={v === view ? "page" : undefined}
            className={cn(
              "flex h-10 flex-1 items-center justify-center rounded-md px-3 text-sm whitespace-nowrap",
              v === view ? "bg-card font-semibold shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(`view.${v}`)}
          </Link>
        ))}
      </nav>

      {view === "members" ? (
        <MembersTable
          threshold={settings?.attendance_warning_threshold ?? 50}
          termId={term?.id ?? null}
        />
      ) : (
        <SessionList view={view} nowIso={nowIso} when={when} tss={tss} t={t} />
      )}
    </>
  );
}

async function SessionList({
  view,
  nowIso,
  when,
  tss,
  t,
}: {
  view: "upcoming" | "past";
  nowIso: string;
  when: (iso: string) => string;
  tss: (key: string) => string;
  t: Awaited<ReturnType<typeof getTranslations<"SessionsAdmin">>>;
}) {
  const supabase = await createClient();
  const query = supabase.from("class_sessions").select(SESSION_COLUMNS);
  const { data: sessions } =
    view === "upcoming"
      ? await query.or(`ends_at.gte.${nowIso},status.eq.open`).order("starts_at").limit(20)
      : await query
          .lt("ends_at", nowIso)
          .neq("status", "open")
          .order("starts_at", { ascending: false })
          .limit(30);

  // Present + late per session (one query for the whole list).
  const ids = (sessions ?? []).map((s) => s.id);
  const { data: rows } = ids.length
    ? await supabase.from("attendance").select("session_id, status").in("session_id", ids)
    : { data: [] };
  const attended = new Map<string, number>();
  (rows ?? []).forEach((r) => {
    if (r.status === "present" || r.status === "late") {
      attended.set(r.session_id, (attended.get(r.session_id) ?? 0) + 1);
    }
  });

  if (!sessions || sessions.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          {t("empty")}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="py-0">
      <ul className="divide-y">
        {sessions.map((s) => (
          <li key={s.id}>
            <Link
              href={`/attendance/session/${s.id}`}
              className="flex items-center gap-3 p-4 hover:bg-muted/50"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{when(s.starts_at)}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {s.kind === "extra" ? `${t("extraShort")} · ` : ""}
                  {s.venue}
                  {s.status === "closed"
                    ? ` · ${t("attended", { count: attended.get(s.id) ?? 0 })}`
                    : ""}
                  {s.status === "cancelled" && s.cancel_reason ? ` · ${s.cancel_reason}` : ""}
                </span>
              </div>
              <StatusChip status={s.status} label={tss(s.status)} />
              <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// Everyone's attendance this term, lowest first, with a WhatsApp link for those
// below the warning threshold (settings.attendance_warning_threshold).
async function MembersTable({ threshold, termId }: { threshold: number; termId: string | null }) {
  const t = await getTranslations("SessionsAdmin");
  const supabase = await createClient();
  const [{ data: directory }, { data: summaries }] = await Promise.all([
    supabase.rpc("directory_members"),
    termId
      ? supabase
          .from("attendance_summary")
          .select("profile_id, sessions_held, present, late, excused, absent, attendance_pct")
          .eq("term_id", termId)
      : Promise.resolve({ data: [] }),
  ]);

  const byId = new Map((summaries ?? []).map((s) => [s.profile_id, s]));
  const rows = (directory ?? [])
    .filter((m) => m.status === "active")
    .map((m) => ({ m, s: byId.get(m.id) }))
    .sort((a, b) => Number(a.s?.attendance_pct ?? 101) - Number(b.s?.attendance_pct ?? 101));
  const photos = await photoUrls(rows.map((r) => r.m));

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">{t("thresholdHint", { threshold })}</p>
      <Card className="py-0">
        <ul className="divide-y">
          {rows.map(({ m, s }) => {
            const pct = s?.attendance_pct != null ? Number(s.attendance_pct) : null;
            const below = pct !== null && pct < threshold;
            return (
              <li key={m.id} className="flex items-center gap-3 p-4">
                <MemberAvatar name={m.full_name} src={photos.get(m)} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{m.full_name}</span>
                  <span className="text-sm text-muted-foreground">
                    {s
                      ? t("memberCounts", {
                          held: s.sessions_held ?? 0,
                          present: s.present ?? 0,
                          late: s.late ?? 0,
                          excused: s.excused ?? 0,
                          absent: s.absent ?? 0,
                        })
                      : t("noSessionsYet")}
                  </span>
                </div>
                <span className={cn("text-base font-semibold", below ? "text-destructive" : "")}>
                  {pct !== null ? `${Math.round(pct)}%` : "—"}
                </span>
                {below && m.phone ? (
                  <Button
                    asChild
                    variant="outline"
                    size="icon"
                    aria-label={t("whatsapp", { name: m.full_name })}
                  >
                    <a href={whatsAppLink(m.phone)} target="_blank" rel="noopener noreferrer">
                      <MessageCircle aria-hidden />
                    </a>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
