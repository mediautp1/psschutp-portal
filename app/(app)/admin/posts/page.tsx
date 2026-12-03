import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ImageIcon, Pin, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { atLeast } from "@/lib/permissions";
import { previewText } from "@/lib/text";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("posts") };
}

const TABS = ["published", "scheduled", "draft"] as const;
type Tab = (typeof TABS)[number];

// Exco's list of announcements: own posts (exco_admin: everyone's), by status.
export default async function PostsAdminPage({ searchParams }: PageProps<"/admin/posts">) {
  const member = await requirePermission("exco");
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "published";
  const [t, tc, format, supabase] = await Promise.all([
    getTranslations("PostsAdmin"),
    getTranslations("PostCategory"),
    getFormatter(),
    createClient(),
  ]);

  let query = supabase
    .from("posts")
    .select(
      "id, body, category, audience, pinned, status, publish_at, published_at, hidden, created_at, author_id, post_media(count)",
    )
    .eq("status", tab)
    .order(
      tab === "published" ? "published_at" : tab === "scheduled" ? "publish_at" : "created_at",
      {
        ascending: tab === "scheduled",
      },
    )
    .limit(50);
  if (!atLeast(member.permission, "exco_admin")) query = query.eq("author_id", member.id);
  const { data: posts } = await query;

  const date = (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) : "";

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <Button asChild>
            <Link href="/admin/posts/new">
              <Plus aria-hidden />
              <span className="sr-only sm:not-sr-only">{t("new")}</span>
            </Link>
          </Button>
        }
      />
      <nav aria-label={t("filter")} className="mb-4 flex gap-1 rounded-lg bg-muted p-1">
        {TABS.map((s) => (
          <Link
            key={s}
            href={{ query: { tab: s } }}
            aria-current={s === tab ? "page" : undefined}
            className={cn(
              "flex h-10 flex-1 items-center justify-center rounded-md px-3 text-sm",
              s === tab ? "bg-card font-semibold shadow-sm" : "text-muted-foreground",
            )}
          >
            {t(`tab.${s}`)}
          </Link>
        ))}
      </nav>

      {!posts || posts.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {posts.map((p) => {
              const photos = p.post_media?.[0]?.count ?? 0;
              return (
                <li key={p.id}>
                  <Link
                    href={`/admin/posts/${p.id}`}
                    className="flex items-center gap-3 p-4 hover:bg-muted/50"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="line-clamp-2 text-base">{previewText(p.body, 160)}</span>
                      <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <Badge variant="secondary">{tc(p.category)}</Badge>
                        {p.audience === "exco" ? (
                          <Badge variant="outline">{t("excoOnly")}</Badge>
                        ) : null}
                        {p.pinned ? <Pin className="size-4" aria-label={t("pinned")} /> : null}
                        {photos ? (
                          <span className="flex items-center gap-1">
                            <ImageIcon className="size-4" aria-hidden />
                            {photos}
                          </span>
                        ) : null}
                        {p.hidden ? <span className="text-warning">{t("hidden")}</span> : null}
                        <span>
                          {tab === "scheduled"
                            ? t("publishesAt", { date: date(p.publish_at) })
                            : date(p.published_at ?? p.created_at)}
                        </span>
                      </span>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
