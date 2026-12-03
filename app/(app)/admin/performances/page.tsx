import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Download, Medal, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { FormDialog } from "@/components/admin/form-dialog";
import { PageHeader } from "@/components/page-header";
import { PerformanceFields } from "@/components/performances/performance-fields";
import { ReviewStatusChip } from "@/components/programs/review-status-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createPerformance } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("performances") };
}

export default async function PerformancesPage() {
  await requirePermission("trainer");
  const [t, ts, format, supabase] = await Promise.all([
    getTranslations("Performances"),
    getTranslations("ReviewStatus"),
    getFormatter(),
    createClient(),
  ]);
  const { data: performances } = await supabase
    .from("performances")
    .select("id, name, date, type, placing, status")
    .order("date", { ascending: false })
    .limit(100);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="icon" aria-label={t("exportCsv")}>
              <a href="/api/export/performances" download>
                <Download aria-hidden />
              </a>
            </Button>
            <FormDialog
              trigger={
                <Button>
                  <Plus aria-hidden />
                  <span className="sr-only sm:not-sr-only">{t("new")}</span>
                </Button>
              }
              title={t("new")}
              submitLabel={t("create")}
              success={t("created")}
              action={createPerformance}
            >
              <PerformanceFields />
            </FormDialog>
          </div>
        }
      />
      {!performances || performances.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {performances.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/admin/performances/${p.id}`}
                  className="flex items-center gap-3 p-4 hover:bg-muted/50"
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-center gap-2 truncate font-semibold">
                      {p.placing ? (
                        <Medal
                          className="size-4 shrink-0 text-gold"
                          aria-label={t(`place.${p.placing}`)}
                        />
                      ) : null}
                      {p.name}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {format.dateTime(new Date(`${p.date}T00:00:00+08:00`), {
                        dateStyle: "medium",
                      })}{" "}
                      · {t(`typeName.${p.type}`)}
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
