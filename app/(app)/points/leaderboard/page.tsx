import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MemberAvatar } from "@/components/member-avatar";
import { PageHeader } from "@/components/page-header";
import { OptOutSwitch } from "@/components/points/opt-out-switch";
import { Card, CardContent } from "@/components/ui/card";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCurrentTerm } from "@/lib/terms";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Leaderboard");
  return { title: t("title") };
}

const YEARS = [1, 2, 3, 4, 5, 6];

export default async function LeaderboardPage({ searchParams }: PageProps<"/points/leaderboard">) {
  const member = await requireActiveMember();
  const sp = await searchParams;
  const allTime = sp.scope === "all";
  const year = YEARS.includes(Number(sp.year)) ? Number(sp.year) : null;
  const [t, supabase, term] = await Promise.all([
    getTranslations("Leaderboard"),
    createClient(),
    getCurrentTerm(),
  ]);

  const [{ data: rows }, { data: me }] = await Promise.all([
    supabase.rpc("leaderboard", { p_all_time: allTime, p_year: year ?? undefined, p_limit: 50 }),
    supabase.from("profiles").select("leaderboard_opt_out").eq("id", member.id).single(),
  ]);
  const list = rows ?? [];
  const photoRows = list.map((r) => ({ photo_path: r.photo_path, avatar_url: r.avatar_url }));
  const photos = await photoUrls(photoRows);
  const photoOf = (i: number) => photos.get(photoRows[i]) ?? null;
  const query = (patch: Record<string, string | null>) => {
    const q: Record<string, string> = {};
    if (allTime) q.scope = "all";
    if (year) q.year = String(year);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete q[k];
      else q[k] = v;
    }
    return { query: q };
  };

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/points"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>
      <PageHeader title={t("title")} description={allTime ? t("allTime") : term?.name} />

      <nav aria-label={t("scope")} className="flex gap-1 rounded-lg bg-muted p-1">
        {[false, true].map((all) => (
          <Link
            key={String(all)}
            href={query({ scope: all ? "all" : null })}
            aria-current={all === allTime ? "page" : undefined}
            className={cn(
              "flex h-10 flex-1 items-center justify-center rounded-md text-sm",
              all === allTime ? "bg-card font-semibold shadow-sm" : "text-muted-foreground",
            )}
          >
            {all ? t("allTime") : t("thisTerm")}
          </Link>
        ))}
      </nav>
      <nav aria-label={t("year")} className="flex gap-2 overflow-x-auto">
        {[null, ...YEARS].map((y) => (
          <Link
            key={y ?? "all"}
            href={query({ year: y ? String(y) : null })}
            aria-current={y === year ? "page" : undefined}
            className={cn(
              "flex h-9 shrink-0 items-center rounded-full border px-3 text-sm",
              y === year
                ? "border-primary bg-primary/10 font-semibold text-primary"
                : "hover:bg-muted",
            )}
          >
            {y ? t("yearN", { year: y }) : t("allYears")}
          </Link>
        ))}
      </nav>

      {list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <Trophy className="size-8 text-gold" aria-hidden />
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <ol className="divide-y">
            {list.map((r, i) => {
              const top = r.rank <= 3 && r.points > 0;
              const name = r.full_name ?? t("anonymous");
              return (
                <li
                  key={`${r.rank}-${r.profile_id ?? i}`}
                  className={cn("flex items-center gap-3 p-4", r.is_me && "bg-primary/5")}
                  aria-current={r.is_me ? "true" : undefined}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      top ? "bg-gold text-gold-foreground" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {r.rank}
                  </span>
                  <MemberAvatar name={r.full_name ?? "?"} src={r.full_name ? photoOf(i) : null} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span
                      className={cn(
                        "truncate",
                        r.is_me ? "font-semibold text-primary" : "font-semibold",
                      )}
                    >
                      {name}
                      {r.is_me ? ` (${t("you")})` : ""}
                    </span>
                    {r.year_of_study ? (
                      <span className="text-sm text-muted-foreground">
                        {t("yearN", { year: r.year_of_study })}
                      </span>
                    ) : null}
                  </div>
                  <span className={cn("font-semibold", top ? "text-gold" : "")}>{r.points}</span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      <OptOutSwitch initial={me?.leaderboard_opt_out ?? false} />
    </div>
  );
}
