import { NextResponse, type NextRequest } from "next/server";
import { getCurrentMember } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { atLeast, canRunSessions, type PermissionLevel } from "@/lib/permissions";
import { SESSION_COLUMNS } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTerm } from "@/lib/terms";

// GET /api/export/<name> → CSV download for admin tables. Uses the member's own
// Supabase session, so Row-Level Security still limits what can be exported.

type Exporter = {
  allowed: (p: PermissionLevel | null) => boolean;
  build: () => Promise<string>;
};

const date = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

const EXPORTS: Record<string, Exporter> = {
  members: {
    allowed: (p) => atLeast(p, "exco_admin"),
    async build() {
      const supabase = await createClient();
      const { data } = await supabase
        .from("profiles")
        .select(
          "full_name, email, student_id, programme, year_of_study, phone, status, permission_level, joined_at, created_at",
        )
        .order("full_name");
      return toCsv(data ?? [], [
        { header: "Nama", value: (r) => r.full_name },
        { header: "E-mel", value: (r) => r.email },
        { header: "No. pelajar", value: (r) => r.student_id },
        { header: "Program", value: (r) => r.programme },
        { header: "Tahun", value: (r) => r.year_of_study },
        { header: "Telefon", value: (r) => r.phone },
        { header: "Status", value: (r) => r.status },
        { header: "Tahap", value: (r) => r.permission_level },
        { header: "Diluluskan", value: (r) => date(r.joined_at) },
        { header: "Mendaftar", value: (r) => date(r.created_at) },
      ]);
    },
  },

  attendance: {
    allowed: (p) => canRunSessions(p) || atLeast(p, "exco_admin"),
    async build() {
      const supabase = await createClient();
      const term = await getCurrentTerm();
      const [{ data: rows }, { data: people }] = await Promise.all([
        term
          ? supabase
              .from("attendance_summary")
              .select(
                "profile_id, sessions_held, present, late, excused, absent, attendance_pct, current_streak",
              )
              .eq("term_id", term.id)
          : Promise.resolve({ data: [] }),
        supabase.rpc("directory_members"),
      ]);
      const name = new Map((people ?? []).map((m) => [m.id, m.full_name]));
      return toCsv(rows ?? [], [
        { header: "Nama", value: (r) => (r.profile_id ? name.get(r.profile_id) : "") },
        { header: "Sesi diadakan", value: (r) => r.sessions_held },
        { header: "Hadir", value: (r) => r.present },
        { header: "Lewat", value: (r) => r.late },
        { header: "Dikecualikan", value: (r) => r.excused },
        { header: "Tidak hadir", value: (r) => r.absent },
        { header: "Peratus", value: (r) => r.attendance_pct },
        { header: "Berturut-turut", value: (r) => r.current_streak },
      ]);
    },
  },

  sessions: {
    allowed: (p) => canRunSessions(p),
    async build() {
      const supabase = await createClient();
      const [{ data: sessions }, { data: att }] = await Promise.all([
        supabase
          .from("class_sessions")
          .select(SESSION_COLUMNS)
          .order("starts_at", { ascending: false })
          .limit(1000),
        supabase.from("attendance").select("session_id, status").limit(50000),
      ]);
      const count = (id: string, status: string) =>
        (att ?? []).filter((a) => a.session_id === id && a.status === status).length;
      return toCsv(sessions ?? [], [
        { header: "Tarikh", value: (r) => r.date },
        { header: "Mula", value: (r) => r.start_time.slice(0, 5) },
        { header: "Tamat", value: (r) => r.end_time.slice(0, 5) },
        { header: "Tempat", value: (r) => r.venue },
        { header: "Jenis", value: (r) => r.kind },
        { header: "Status", value: (r) => r.status },
        { header: "Sebab batal", value: (r) => r.cancel_reason },
        { header: "Hadir", value: (r) => count(r.id, "present") },
        { header: "Lewat", value: (r) => count(r.id, "late") },
        { header: "Dikecualikan", value: (r) => count(r.id, "excused") },
        { header: "Tidak hadir", value: (r) => count(r.id, "absent") },
      ]);
    },
  },

  points: {
    allowed: (p) => atLeast(p, "exco_admin"),
    async build() {
      const supabase = await createClient();
      const [{ data: rows }, { data: people }] = await Promise.all([
        supabase
          .from("points_ledger")
          .select("profile_id, points, source_type, reason, created_at, term_id")
          .order("created_at", { ascending: false })
          .limit(50000),
        supabase.from("profiles").select("id, full_name, student_id"),
      ]);
      const who = new Map((people ?? []).map((p) => [p.id, p]));
      return toCsv(rows ?? [], [
        { header: "Tarikh", value: (r) => r.created_at.slice(0, 19).replace("T", " ") },
        { header: "Nama", value: (r) => who.get(r.profile_id)?.full_name },
        { header: "No. pelajar", value: (r) => who.get(r.profile_id)?.student_id },
        { header: "Mata", value: (r) => r.points },
        { header: "Sumber", value: (r) => r.source_type },
        { header: "Sebab", value: (r) => r.reason },
      ]);
    },
  },

  programs: {
    allowed: (p) => atLeast(p, "exco"),
    async build() {
      const supabase = await createClient();
      const [{ data: programs }, { data: roles }, { data: people }] = await Promise.all([
        supabase
          .from("programs")
          .select("id, name, start_date, end_date, director_id, status, approved_at")
          .order("start_date", { ascending: false }),
        supabase.from("program_roles").select("program_id, computed_points"),
        supabase.rpc("directory_members"),
      ]);
      const name = new Map((people ?? []).map((m) => [m.id, m.full_name]));
      return toCsv(programs ?? [], [
        { header: "Program", value: (r) => r.name },
        { header: "Mula", value: (r) => r.start_date },
        { header: "Tamat", value: (r) => r.end_date },
        { header: "Pengarah", value: (r) => name.get(r.director_id) },
        { header: "Status", value: (r) => r.status },
        { header: "Diluluskan", value: (r) => date(r.approved_at) },
        {
          header: "Penyumbang",
          value: (r) => (roles ?? []).filter((x) => x.program_id === r.id).length,
        },
        {
          header: "Jumlah mata",
          value: (r) =>
            (roles ?? [])
              .filter((x) => x.program_id === r.id)
              .reduce((s, x) => s + (x.computed_points ?? 0), 0),
        },
      ]);
    },
  },

  performances: {
    allowed: (p) => atLeast(p, "trainer"),
    async build() {
      const supabase = await createClient();
      const [{ data: perfs }, { data: parts }] = await Promise.all([
        supabase
          .from("performances")
          .select("id, name, date, venue, organiser, type, placing, status")
          .order("date", { ascending: false }),
        supabase.from("performance_participants").select("performance_id"),
      ]);
      return toCsv(perfs ?? [], [
        { header: "Persembahan", value: (r) => r.name },
        { header: "Tarikh", value: (r) => r.date },
        { header: "Tempat", value: (r) => r.venue },
        { header: "Penganjur", value: (r) => r.organiser },
        { header: "Jenis", value: (r) => r.type },
        { header: "Kedudukan", value: (r) => r.placing },
        { header: "Status", value: (r) => r.status },
        {
          header: "Peserta",
          value: (r) => (parts ?? []).filter((x) => x.performance_id === r.id).length,
        },
      ]);
    },
  },
};

export async function GET(_request: NextRequest, { params }: RouteContext<"/api/export/[name]">) {
  const { name } = await params;
  const exporter = EXPORTS[name];
  if (!exporter) return NextResponse.json({ error: "not found" }, { status: 404 });
  const member = await getCurrentMember();
  if (!member || member.status !== "active" || !exporter.allowed(member.permission)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const csv = await exporter.build();
  const stamp = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pssch-${name}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
