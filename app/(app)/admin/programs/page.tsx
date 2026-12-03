import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Download, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { ProgramFormDialog } from "@/components/programs/program-form-dialog";
import { ReviewStatusChip } from "@/components/programs/review-status-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requireActiveMember } from "@/lib/auth";
import { activeMembersForPicker } from "@/lib/members";
import { atLeast } from "@/lib/permissions";
import { directsOpenProgram } from "@/lib/programs";
import { createClient } from "@/lib/supabase/server";
import { createProgram } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("programs") };
}

// Exco: all programs. Project Directors: the programs they direct.
export default async function ProgramsPage() {
  const member = await requireActiveMember();
  const isExco = atLeast(member.permission, "exco");
  if (!isExco && !(await directsOpenProgram(member.id))) redirect("/");

  const [t, ts, format, supabase] = await Promise.all([
    getTranslations("Programs"),
    getTranslations("ReviewStatus"),
    getFormatter(),
    createClient(),
  ]);
  let query = supabase
    .from("programs")
    .select("id, name, start_date, end_date, status, director_id")
    .order("start_date", { ascending: false })
    .limit(100);
  if (!isExco) query = query.eq("director_id", member.id);
  const { data: programs } = await query;
  const members = isExco ? await activeMembersForPicker((y) => t("year", { year: y })) : [];
  const names = new Map(members.map((m) => [m.id, m.name]));
  const date = (d: string) =>
    format.dateTime(new Date(`${d}T00:00:00+08:00`), { dateStyle: "medium" });

  return (
    <>
      <PageHeader
        title={t("title")}
        description={isExco ? t("descriptionExco") : t("descriptionPd")}
        action={
          isExco ? (
            <div className="flex gap-2">
              <Button asChild variant="outline" size="icon" aria-label={t("exportCsv")}>
                <a href="/api/export/programs" download>
                  <Download aria-hidden />
                </a>
              </Button>
              <ProgramFormDialog
                trigger={
                  <Button>
                    <Plus aria-hidden />
                    <span className="sr-only sm:not-sr-only">{t("new")}</span>
                  </Button>
                }
                title={t("new")}
                members={members}
                action={createProgram}
                redirectToNew
              />
            </div>
          ) : undefined
        }
      />
      {!programs || programs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {programs.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/admin/programs/${p.id}`}
                  className="flex items-center gap-3 p-4 hover:bg-muted/50"
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {date(p.start_date)}
                      {p.end_date !== p.start_date ? ` – ${date(p.end_date)}` : ""}
                      {names.get(p.director_id) ? ` · ${t("pd")}: ${names.get(p.director_id)}` : ""}
                    </span>
                  </div>
                  <ReviewStatusChip status={p.status} label={ts(p.status)} />
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
