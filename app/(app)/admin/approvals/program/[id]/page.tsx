import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { MemberAvatar } from "@/components/member-avatar";
import { ReviewActions } from "@/components/programs/review-actions";
import { ReviewEffort } from "@/components/programs/review-effort";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { photoUrls } from "@/lib/avatars";
import { requirePermission } from "@/lib/auth";
import { programRolePoints } from "@/lib/points";
import { createClient } from "@/lib/supabase/server";
import { approveProgram, returnProgram } from "../../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Approvals");
  return { title: t("reviewProgram") };
}

export default async function ReviewProgramPage({
  params,
}: PageProps<"/admin/approvals/program/[id]">) {
  const me = await requirePermission("exco_admin");
  const { id } = await params;
  const [t, tp, format, locale, supabase] = await Promise.all([
    getTranslations("Approvals"),
    getTranslations("Programs"),
    getFormatter(),
    getLocale(),
    createClient(),
  ]);
  const { data: program } = await supabase
    .from("programs")
    .select("id, name, description, start_date, end_date, director_id, status, submitted_by")
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();

  const [{ data: roles }, { data: rules }] = await Promise.all([
    supabase
      .from("program_roles")
      .select("id, profile_id, role_key, effort, note")
      .eq("program_id", id)
      .order("created_at"),
    supabase
      .from("point_rules")
      .select("activity_key, points, min_adjust, max_adjust, label_ms, label_en"),
  ]);
  const { data: cards } = await supabase.rpc("member_cards", {
    p_ids: [...new Set([program.director_id, ...(roles ?? []).map((r) => r.profile_id)])],
  });
  const photos = await photoUrls(cards ?? []);
  const person = new Map(
    (cards ?? []).map((c) => [c.id, { name: c.full_name, photo: photos.get(c) ?? null }]),
  );
  const byKey = new Map((rules ?? []).map((r) => [r.activity_key, r]));
  const own = me.id === program.director_id || me.id === program.submitted_by;
  const total = (roles ?? []).reduce(
    (s, r) => s + programRolePoints(byKey.get(r.role_key), r.effort),
    0,
  );
  const date = (d: string) =>
    format.dateTime(new Date(`${d}T00:00:00+08:00`), { dateStyle: "medium" });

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
        <CardContent className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold">{program.name}</h1>
          <p className="text-sm text-muted-foreground">
            {date(program.start_date)}
            {program.end_date !== program.start_date ? ` – ${date(program.end_date)}` : ""} ·{" "}
            {tp("pd")}: {person.get(program.director_id)?.name ?? "?"}
          </p>
          {program.description ? (
            <p className="whitespace-pre-line">{program.description}</p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("pointsToPost", { points: total })}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {(roles ?? []).map((r) => {
              const rule = byKey.get(r.role_key);
              const who = person.get(r.profile_id);
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <MemberAvatar name={who?.name ?? "?"} src={who?.photo} className="size-9" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{who?.name ?? "?"}</span>
                    <span className="text-sm text-muted-foreground">
                      {rule ? (locale === "en" ? rule.label_en : rule.label_ms) : r.role_key}
                      {r.note ? ` · ${r.note}` : ""}
                    </span>
                  </div>
                  <ReviewEffort
                    programId={program.id}
                    roleId={r.id}
                    effort={r.effort}
                    disabled={own || program.status !== "submitted"}
                    label={tp("effortFor", { name: who?.name ?? "?" })}
                  />
                  <span className="w-12 text-right font-semibold text-primary">
                    +{programRolePoints(rule, r.effort)}
                  </span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {program.status === "submitted" ? (
        <ReviewActions
          ownSubmission={own}
          approve={approveProgram.bind(null, program.id)}
          returnIt={returnProgram.bind(null, program.id, false)}
          reject={returnProgram.bind(null, program.id, true)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t("notWaiting")}</p>
      )}
    </div>
  );
}
