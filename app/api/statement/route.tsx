import { NextResponse, type NextRequest } from "next/server";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import {
  Circle,
  Document,
  Image,
  Page,
  renderToBuffer,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import QRCode from "qrcode";
import { getCurrentMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// GET /api/statement → the signed-in member's points statement as a PDF.
// Each download is recorded (points_statements) so its QR code can be checked
// at /verify/<id>.

const MAROON = "#7A1F2B";
const GOLD = "#C9A227";
const MUTED = "#78716C";

const s = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1C1917" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 20 },
  club: { fontSize: 14, fontFamily: "Helvetica-Bold", color: MAROON },
  muted: { color: MUTED },
  h1: { fontSize: 16, fontFamily: "Helvetica-Bold", marginBottom: 12 },
  row: { flexDirection: "row", marginBottom: 3 },
  label: { width: 110, color: MUTED },
  totals: { flexDirection: "row", gap: 12, marginVertical: 14 },
  totalBox: { flex: 1, borderWidth: 1, borderColor: "#E7E5E4", borderRadius: 6, padding: 10 },
  totalValue: { fontSize: 18, fontFamily: "Helvetica-Bold", color: MAROON },
  th: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#1C1917",
    paddingVertical: 4,
    fontFamily: "Helvetica-Bold",
  },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#E7E5E4", paddingVertical: 3 },
  cDate: { width: 80 },
  cReason: { flex: 1 },
  cSource: { width: 90 },
  cPoints: { width: 45, textAlign: "right" },
  footer: {
    marginTop: 24,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
});

export async function GET(request: NextRequest) {
  const member = await getCurrentMember();
  if (!member || member.status !== "active" || !member.permission) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const supabase = await createClient();
  const [t, tp, format, locale] = await Promise.all([
    getTranslations("Statement"),
    getTranslations("Points"),
    getFormatter(),
    getLocale(),
  ]);

  const { data: statement, error } = await supabase.rpc("issue_points_statement");
  if (error || !statement) return NextResponse.json({ error: "failed" }, { status: 500 });

  const [{ data: profile }, { data: entries }, { data: rules }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, student_id, programme, year_of_study")
      .eq("id", member.id)
      .single(),
    supabase
      .from("points_ledger")
      .select("points, source_type, reason, created_at")
      .eq("profile_id", member.id)
      .order("created_at", { ascending: true }),
    supabase.from("point_rules").select("activity_key, label_ms, label_en"),
  ]);
  const ruleLabel = new Map(
    (rules ?? []).map((r) => [r.activity_key, locale === "en" ? r.label_en : r.label_ms]),
  );
  const reasonText = (reason: string | null, source: string) =>
    (reason && ruleLabel.get(reason)) ||
    (reason === "class_status_changed" ? tp("statusChanged") : reason) ||
    tp(`source.${source}`);

  const verifyUrl = `${request.nextUrl.origin}/verify/${statement.id}`;
  const qr = await QRCode.toDataURL(verifyUrl, {
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
  });
  const day = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium" });

  const pdf = await renderToBuffer(
    <Document title={t("title")} author="PSSCHUTP" language={locale}>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Svg width={44} height={44} viewBox="0 0 128 128">
            <Circle cx={64} cy={64} r={64} fill={MAROON} />
            <Circle cx={64} cy={64} r={56} fill="none" stroke={GOLD} strokeWidth={2} />
          </Svg>
          <View>
            <Text style={s.club}>Persatuan Seni Silat Cekak Hanafi</Text>
            <Text style={s.muted}>Universiti Teknologi PETRONAS</Text>
          </View>
        </View>

        <Text style={s.h1}>{t("title")}</Text>
        <View style={s.row}>
          <Text style={s.label}>{t("name")}</Text>
          <Text>{profile?.full_name ?? statement.member_name}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>{t("studentId")}</Text>
          <Text>{profile?.student_id ?? "-"}</Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>{t("programme")}</Text>
          <Text>
            {[
              profile?.programme,
              profile?.year_of_study ? t("year", { year: profile.year_of_study }) : null,
            ]
              .filter(Boolean)
              .join(", ") || "-"}
          </Text>
        </View>
        <View style={s.row}>
          <Text style={s.label}>{t("term")}</Text>
          <Text>{statement.term_name ?? "-"}</Text>
        </View>

        <View style={s.totals}>
          <View style={s.totalBox}>
            <Text style={s.muted}>{t("termTotal")}</Text>
            <Text style={s.totalValue}>{statement.term_total}</Text>
          </View>
          <View style={s.totalBox}>
            <Text style={s.muted}>{t("lifetimeTotal")}</Text>
            <Text style={s.totalValue}>{statement.lifetime_total}</Text>
          </View>
        </View>

        <View style={s.th} fixed>
          <Text style={s.cDate}>{t("date")}</Text>
          <Text style={s.cReason}>{t("entry")}</Text>
          <Text style={s.cSource}>{t("source")}</Text>
          <Text style={s.cPoints}>{t("points")}</Text>
        </View>
        {(entries ?? []).map((e, i) => (
          <View key={i} style={s.tr} wrap={false}>
            <Text style={s.cDate}>{day(e.created_at)}</Text>
            <Text style={s.cReason}>{reasonText(e.reason, e.source_type)}</Text>
            <Text style={s.cSource}>{tp(`source.${e.source_type}`)}</Text>
            <Text style={s.cPoints}>{e.points > 0 ? `+${e.points}` : e.points}</Text>
          </View>
        ))}
        {(entries ?? []).length === 0 ? (
          <Text style={[s.muted, { marginTop: 6 }]}>{t("noEntries")}</Text>
        ) : null}

        <View style={s.footer} wrap={false}>
          <View style={{ gap: 3 }}>
            <Text style={s.muted}>
              {t("generated", {
                date: format.dateTime(new Date(statement.generated_at), {
                  dateStyle: "long",
                  timeStyle: "short",
                }),
              })}
            </Text>
            <Text>{t("signedBy", { name: statement.signed_by ?? "-" })}</Text>
            <Text style={s.muted}>{t("secretary")}</Text>
            <Text style={[s.muted, { marginTop: 8, maxWidth: 300 }]}>{t("verifyHint")}</Text>
          </View>
          <View style={{ alignItems: "center", gap: 2 }}>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
            <Image src={qr} style={{ width: 90, height: 90 }} />
            <Text style={[s.muted, { fontSize: 7 }]}>{statement.id.slice(0, 8)}</Text>
          </View>
        </View>
      </Page>
    </Document>,
  );

  const file = `penyata-mata-${(profile?.student_id ?? "ahli").replace(/[^A-Za-z0-9-]/g, "")}.pdf`;
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${file}"`,
      "Cache-Control": "no-store",
    },
  });
}
