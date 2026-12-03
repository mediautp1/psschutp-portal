import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { MemberAvatar } from "@/components/member-avatar";
import { ReviewActions } from "@/components/programs/review-actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { loadPerformanceDetails } from "@/lib/performance-data";
import { performancePoints } from "@/lib/points";
import { createClient } from "@/lib/supabase/server";
import { approvePerformance, returnPerformance } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Approvals");
  return { title: t("reviewPerformance") };
}

export default async function ReviewPerformancePage({
  params,
}: PageProps<"/admin/approvals/performance/[id]">) {
  const me = await requirePermission("exco_admin");
  const { id } = await params;
  const [t, tp, format, supabase] = await Promise.all([
    getTranslations("Approvals"),
    getTranslations("Performances"),
    getFormatter(),
    createClient(),
  ]);
  const { data: perf } = await supabase
    .from("performances")
    .select("id, name, date, venue, organiser, type, placing, status, submitted_by")
    .eq("id", id)
    .maybeSingle();
  if (!perf) notFound();
  const [{ participants }, { data: rules }] = await Promise.all([
    loadPerformanceDetails(id),
    supabase.from("point_rules").select("activity_key, points, min_adjust, max_adjust"),
  ]);
  const byKey = new Map((rules ?? []).map((r) => [r.activity_key, r]));
  const rows = participants.map((p) => ({
    ...p,
    pts: performancePoints(p.part, perf.placing, byKey),
  }));
  const total = rows.reduce((s, r) => s + r.pts.total, 0);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/approvals"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>
      <Card>
        <CardContent className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">{perf.name}</h1>
          <p className="text-sm text-muted-foreground">
            {format.dateTime(new Date(`${perf.date}T00:00:00+08:00`), { dateStyle: "medium" })} ·{" "}
            {tp(`typeName.${perf.type}`)}
            {perf.venue ? ` · ${perf.venue}` : ""}
          </p>
          {perf.placing ? (
            <p className="font-semibold text-gold">{tp(`place.${perf.placing}`)}</p>
          ) : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("pointsToPost", { points: total })}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-3">
                <MemberAvatar name={r.name} src={r.photo} className="size-9" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{r.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {tp(`part.${r.part}`)}
                    {r.pts.bonus ? ` · ${t("bonus", { points: r.pts.bonus })}` : ""}
                  </span>
                </div>
                <span className="font-semibold text-primary">+{r.pts.total}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      {perf.status === "submitted" ? (
        <ReviewActions
          ownSubmission={me.id === perf.submitted_by}
          approve={approvePerformance.bind(null, perf.id)}
          returnIt={returnPerformance.bind(null, perf.id, false)}
          reject={returnPerformance.bind(null, perf.id, true)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t("notWaiting")}</p>
      )}
    </div>
  );
}
