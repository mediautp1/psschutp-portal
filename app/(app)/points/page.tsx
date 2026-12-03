import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileDown, Trophy } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requireActiveMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("points") };
}

const FILTERS = ["all", "class", "program", "performance", "other"] as const;
type Filter = (typeof FILTERS)[number];
const PAGE_SIZE = 30;

export default async function PointsPage({ searchParams }: PageProps<"/points">) {
  const member = await requireActiveMember();
  const sp = await searchParams;
  const filter: Filter = FILTERS.includes(sp.source as Filter) ? (sp.source as Filter) : "all";
  const page = Math.max(1, Number(sp.page) || 1);

  const [t, format, locale, supabase, term] = await Promise.all([
    getTranslations("Points"),
    getFormatter(),
    getLocale(),
    createClient(),
    getCurrentTerm(),
  ]);

  // Ledger rows. Corrections (reversals), bonuses and manual entries are under "Other".
  let ledger = supabase
    .from("points_ledger")
    .select("id, points, source_type, reason, created_at, term_id", { count: "exact" })
    .eq("profile_id", member.id)
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (filter === "other") ledger = ledger.in("source_type", ["bonus", "manual", "reversal"]);
  else if (filter !== "all") ledger = ledger.eq("source_type", filter);

  const [{ data: summary }, { data: entries, count }, { data: rules }] = await Promise.all([
    supabase
      .from("member_points_summary")
      .select(
        "term_total, lifetime_total, class_total, program_total, performance_total, other_total",
      )
      .eq("profile_id", member.id)
      .maybeSingle(),
    ledger,
    supabase.from("point_rules").select("activity_key, label_ms, label_en"),
  ]);

  // "class_present" → "Hadir kelas" (from point_rules); system reasons from messages;
  // anything else is a free-text reason written by exco.
  const ruleLabel = new Map(
    (rules ?? []).map((r) => [r.activity_key, locale === "en" ? r.label_en : r.label_ms]),
  );
  const reasonText = (reason: string | null, source: string) => {
    if (reason && ruleLabel.has(reason)) return ruleLabel.get(reason)!;
    if (reason === "class_status_changed") return t("statusChanged");
    return reason || t(`source.${source}`);
  };

  const breakdown = [
    { key: "class", value: summary?.class_total ?? 0 },
    { key: "program", value: summary?.program_total ?? 0 },
    { key: "performance", value: summary?.performance_total ?? 0 },
    { key: "other", value: summary?.other_total ?? 0 },
  ] as const;
  const max = Math.max(1, ...breakdown.map((b) => b.value));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={term?.name} />

      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{t("term")}</span>
            <span className="text-2xl font-semibold text-primary">{summary?.term_total ?? 0}</span>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{t("lifetime")}</span>
            <span className="text-2xl font-semibold">{summary?.lifetime_total ?? 0}</span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("bySource")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3">
            {breakdown.map((b) => (
              <li key={b.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-sm">
                  <span>{t(`source.${b.key}`)}</span>
                  <span className="font-semibold">{b.value}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(Math.max(0, b.value) / max) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link
          href="/points/leaderboard"
          className="flex h-14 items-center gap-3 rounded-xl border bg-card px-4 hover:bg-muted"
        >
          <Trophy className="size-5 text-gold" aria-hidden />
          <span className="flex-1 font-semibold">{t("leaderboard")}</span>
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </Link>
        <a
          href="/api/statement"
          download
          className="flex h-14 items-center gap-3 rounded-xl border bg-card px-4 hover:bg-muted"
        >
          <FileDown className="size-5 text-primary" aria-hidden />
          <span className="flex-1 font-semibold">{t("statement")}</span>
        </a>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">{t("history")}</h2>
        <nav aria-label={t("filter")} className="flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <Link
              key={f}
              href={{ query: f === "all" ? {} : { source: f } }}
              aria-current={f === filter ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center rounded-full border px-3 text-sm",
                f === filter
                  ? "border-primary bg-primary/10 font-semibold text-primary"
                  : "hover:bg-muted",
              )}
            >
              {f === "all" ? t("all") : t(`source.${f}`)}
            </Link>
          ))}
        </nav>

        {!entries || entries.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {t("empty")}
            </CardContent>
          </Card>
        ) : (
          <Card className="py-0">
            <ul className="divide-y">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-base">{reasonText(e.reason, e.source_type)}</span>
                    <span className="text-sm text-muted-foreground">
                      {format.dateTime(new Date(e.created_at), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                      {e.source_type === "reversal" ? ` · ${t("reversal")}` : ""}
                      {term && e.term_id !== term.id ? ` · ${t("previousTerm")}` : ""}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 text-base font-semibold",
                      e.points > 0
                        ? "text-success"
                        : e.points < 0
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {e.points > 0 ? `+${e.points}` : e.points}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {pages > 1 ? (
          <nav aria-label={t("pages")} className="flex items-center justify-between">
            <PageLink page={page - 1} disabled={page <= 1} filter={filter} label={t("newer")} />
            <span className="text-sm text-muted-foreground">{t("pageOf", { page, pages })}</span>
            <PageLink page={page + 1} disabled={page >= pages} filter={filter} label={t("older")} />
          </nav>
        ) : null}
      </section>
    </div>
  );
}

function PageLink({
  page,
  disabled,
  filter,
  label,
}: {
  page: number;
  disabled: boolean;
  filter: Filter;
  label: string;
}) {
  if (disabled) return <span className="h-11 px-3" />;
  return (
    <Link
      href={{ query: { ...(filter === "all" ? {} : { source: filter }), page } }}
      className="flex h-11 items-center rounded-lg border px-4 text-sm hover:bg-muted"
    >
      {label}
    </Link>
  );
}
