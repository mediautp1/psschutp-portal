import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronRight, Download, Search, X } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { MemberAvatar } from "@/components/member-avatar";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { photoUrls } from "@/lib/avatars";
import { requirePermission } from "@/lib/auth";
import { MEMBER_STATUSES, type MemberStatus } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { approveMember, rejectMember } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("members") };
}

export default async function MembersAdminPage({ searchParams }: PageProps<"/admin/members">) {
  await requirePermission("exco_admin");
  const [t, ts, format, supabase] = await Promise.all([
    getTranslations("MembersAdmin"),
    getTranslations("Status"),
    getFormatter(),
    createClient(),
  ]);

  const sp = await searchParams;
  const tab: MemberStatus = MEMBER_STATUSES.includes(sp.tab as MemberStatus)
    ? (sp.tab as MemberStatus)
    : "pending";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";

  // At ~300 members it's simplest to load everyone once and filter here.
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, full_name, email, student_id, programme, year_of_study, status, photo_path, avatar_url, created_at",
    )
    .order("full_name");
  const all = data ?? [];

  const counts = Object.fromEntries(
    MEMBER_STATUSES.map((s) => [s, all.filter((m) => m.status === s).length]),
  ) as Record<MemberStatus, number>;

  const rows = all.filter(
    (m) =>
      m.status === tab &&
      (!q ||
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.student_id ?? "").toLowerCase().includes(q)),
  );
  const photos = await photoUrls(rows);

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline" size="icon" aria-label={t("exportMembers")}>
              <a href="/api/export/members" download>
                <Download aria-hidden />
              </a>
            </Button>
            <Button asChild variant="outline" size="icon" aria-label={t("exportPoints")}>
              <a href="/api/export/points" download>
                <Download aria-hidden className="text-gold" />
              </a>
            </Button>
          </div>
        }
      />

      {/* Status tabs (links, so they work without JavaScript and can be bookmarked) */}
      <nav
        aria-label={t("filter")}
        className="mb-4 flex gap-1 overflow-x-auto rounded-lg bg-muted p-1"
      >
        {MEMBER_STATUSES.map((s) => (
          <Link
            key={s}
            href={{ query: { tab: s, ...(q ? { q } : {}) } }}
            aria-current={s === tab ? "page" : undefined}
            className={cn(
              "flex h-10 flex-1 items-center justify-center gap-2 rounded-md px-3 text-sm whitespace-nowrap",
              s === tab ? "bg-card font-semibold shadow-sm" : "text-muted-foreground",
            )}
          >
            {ts(s)}
            <span className="text-xs text-muted-foreground">{counts[s]}</span>
          </Link>
        ))}
      </nav>

      <form className="relative mb-4" role="search">
        <input type="hidden" name="tab" value={tab} />
        <Search
          className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          name="q"
          defaultValue={q}
          placeholder={t("search")}
          aria-label={t("search")}
          className="pl-10"
        />
      </form>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {tab === "pending" && !q ? t("noPending") : t("empty")}
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {rows.map((m) => (
              <li key={m.id} className="flex items-center gap-3 p-4">
                <MemberAvatar name={m.full_name || m.email} src={photos.get(m)} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{m.full_name || "—"}</span>
                  <span className="truncate text-sm text-muted-foreground">{m.email}</span>
                  {tab === "pending" ? (
                    <span className="text-sm text-muted-foreground">
                      {t("signedUp", {
                        date: format.dateTime(new Date(m.created_at), { dateStyle: "medium" }),
                      })}
                    </span>
                  ) : (
                    <span className="truncate text-sm text-muted-foreground">
                      {[
                        m.student_id,
                        m.programme,
                        m.year_of_study ? t("year", { year: m.year_of_study }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || t("notOnboarded")}
                    </span>
                  )}
                </div>

                {tab === "pending" ? (
                  <div className="flex shrink-0 gap-2">
                    <ActionButton
                      action={rejectMember.bind(null, m.id)}
                      success={t("rejected")}
                      variant="outline"
                      size="icon"
                      aria-label={t("reject")}
                      confirm={{
                        title: t("rejectTitle"),
                        body: t("rejectBody", { email: m.email }),
                        label: t("reject"),
                      }}
                    >
                      <X aria-hidden />
                    </ActionButton>
                    <ActionButton action={approveMember.bind(null, m.id)} success={t("approved")}>
                      <Check aria-hidden />
                      <span className="sr-only sm:not-sr-only">{t("approve")}</span>
                    </ActionButton>
                  </div>
                ) : (
                  <Link
                    href={`/admin/members/${m.id}`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted"
                    aria-label={t("open", { name: m.full_name })}
                  >
                    <ChevronRight className="size-5" aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
