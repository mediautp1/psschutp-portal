import type { Metadata } from "next";
import Link from "next/link";
import { Medal, Search } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ContactButtons } from "@/components/club/contact-buttons";
import { ImageGrid } from "@/components/feed/image-grid";
import { MemberAvatar } from "@/components/member-avatar";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { loadPerformanceDetails } from "@/lib/performance-data";
import { buildOrgChart, type OrgNode } from "@/lib/org-chart";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("club") };
}

const TABS = ["org", "directory", "performances"] as const;
type Tab = (typeof TABS)[number];
type Person = {
  id: string;
  name: string;
  photo: string | null;
  phone: string | null;
  email: string | null;
  detail: string;
};

export default async function ClubPage({ searchParams }: PageProps<"/club">) {
  await requireActiveMember();
  const sp = await searchParams;
  const tab: Tab = TABS.includes(sp.tab as Tab) ? (sp.tab as Tab) : "org";
  const t = await getTranslations("Club");

  return (
    <>
      <PageHeader title={t("title")} />
      <nav aria-label={t("sections")} className="mb-6 flex gap-1 rounded-lg bg-muted p-1">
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
      {tab === "org" ? (
        <OrgChart termParam={typeof sp.term === "string" ? sp.term : undefined} />
      ) : tab === "directory" ? (
        <Directory q={typeof sp.q === "string" ? sp.q.trim() : ""} />
      ) : (
        <Portfolio />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Org chart for a term (default: current)
// ---------------------------------------------------------------------------
async function OrgChart({ termParam }: { termParam?: string }) {
  const [t, locale, supabase] = await Promise.all([
    getTranslations("Club"),
    getLocale(),
    createClient(),
  ]);
  const { data: terms } = await supabase
    .from("terms")
    .select("id, name, is_current")
    .order("start_date", { ascending: false });
  const term =
    terms?.find((x) => x.id === termParam) ?? terms?.find((x) => x.is_current) ?? terms?.[0];
  if (!term) return <EmptyCard text={t("noTerm")} />;

  const [{ data: titles }, { data: assignments }, { data: directory }] = await Promise.all([
    supabase.from("titles").select("id, name_ms, name_en, parent_title_id, display_order"),
    supabase.from("title_assignments").select("title_id, profile_id").eq("term_id", term.id),
    supabase.rpc("directory_members"),
  ]);

  // Holders not in the directory (profile not completed) still get a name card.
  const inDirectory = new Map((directory ?? []).map((m) => [m.id, m]));
  const missing = [...new Set((assignments ?? []).map((a) => a.profile_id))].filter(
    (id) => !inDirectory.has(id),
  );
  const { data: cards } = missing.length
    ? await supabase.rpc("member_cards", { p_ids: missing })
    : { data: [] };
  const everyone = [
    ...(directory ?? []),
    ...(cards ?? []).map((c) => ({ ...c, email: null, phone: null })),
  ];
  const photos = await photoUrls(everyone);
  const people = new Map<string, Person>(
    everyone.map((m) => [
      m.id,
      {
        id: m.id,
        name: m.full_name,
        photo: photos.get(m) ?? null,
        phone: m.phone,
        email: m.email,
        detail: "",
      },
    ]),
  );

  const holders = new Map<string, Person[]>();
  for (const a of assignments ?? []) {
    const p = people.get(a.profile_id);
    if (p) holders.set(a.title_id, [...(holders.get(a.title_id) ?? []), p]);
  }
  const tree = buildOrgChart(
    (titles ?? []).map((x) => ({
      id: x.id,
      name: locale === "en" ? x.name_en : x.name_ms,
      parentId: x.parent_title_id,
      order: x.display_order,
    })),
    holders,
  );
  const labels = { whatsapp: t("whatsapp"), call: t("call"), email: t("email") };

  return (
    <div className="flex flex-col gap-4">
      {terms && terms.length > 1 ? (
        <nav aria-label={t("term")} className="flex flex-wrap gap-2">
          {terms.map((x) => (
            <Link
              key={x.id}
              href={{ query: { tab: "org", term: x.id } }}
              aria-current={x.id === term.id ? "page" : undefined}
              className={cn(
                "flex h-9 items-center rounded-full border px-3 text-sm",
                x.id === term.id
                  ? "border-primary bg-primary/10 font-semibold text-primary"
                  : "hover:bg-muted",
              )}
            >
              {x.name}
            </Link>
          ))}
        </nav>
      ) : (
        <p className="text-sm text-muted-foreground">{term.name}</p>
      )}
      {tree.length === 0 ? (
        <EmptyCard text={t("noTitles")} />
      ) : (
        <ul className="flex flex-col gap-4">
          {tree.map((node) => (
            <OrgBranch
              key={node.title.id}
              node={node}
              depth={0}
              labels={labels}
              below={t("below")}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

// One title with its holders; its children are indented under a line (a tree on
// wide screens, collapsible groups on phones).
function OrgBranch({
  node,
  depth,
  labels,
  below,
}: {
  node: OrgNode<Person>;
  depth: number;
  labels: { whatsapp: string; call: string; email: string };
  below: string;
}) {
  const card = (
    <Card className="gap-3 py-4">
      <CardContent className="flex flex-col gap-3 px-4">
        <h3
          className={cn(
            "text-sm font-semibold",
            depth === 0 ? "text-primary" : "text-muted-foreground",
          )}
        >
          {node.title.name}
        </h3>
        {node.holders.length ? (
          <ul className="flex flex-col gap-3">
            {node.holders.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <MemberAvatar name={p.name} src={p.photo} className="size-12" />
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                <ContactButtons name={p.name} phone={p.phone} email={p.email} labels={labels} />
              </li>
            ))}
          </ul>
        ) : null}
      </CardContent>
    </Card>
  );

  if (node.children.length === 0) return <li>{card}</li>;

  return (
    <li className="flex flex-col gap-3">
      {card}
      <details open={depth < 2} className="group">
        <summary className="flex h-11 cursor-pointer items-center pl-2 text-sm text-muted-foreground lg:hidden">
          {below} ({node.children.length})
        </summary>
        <ul className="ml-3 grid gap-3 border-l-2 pl-4 lg:ml-6 lg:grid-cols-2 lg:pl-6">
          {node.children.map((child) => (
            <OrgBranch
              key={child.title.id}
              node={child}
              depth={depth + 1}
              labels={labels}
              below={below}
            />
          ))}
        </ul>
      </details>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Member directory
// ---------------------------------------------------------------------------
async function Directory({ q }: { q: string }) {
  const [t, supabase] = await Promise.all([getTranslations("Club"), createClient()]);
  const [{ data: directory }, { data: levels }] = await Promise.all([
    supabase.rpc("directory_members"),
    supabase.from("silat_levels").select("id, name"),
  ]);
  const levelName = new Map((levels ?? []).map((l) => [l.id, l.name]));
  const needle = q.toLowerCase();
  const rows = (directory ?? [])
    .filter((m) => m.status === "active")
    .filter(
      (m) =>
        !needle ||
        m.full_name.toLowerCase().includes(needle) ||
        (m.programme ?? "").toLowerCase().includes(needle),
    )
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const photos = await photoUrls(rows);
  const labels = { whatsapp: t("whatsapp"), call: t("call"), email: t("email") };

  return (
    <div className="flex flex-col gap-4">
      <form role="search" className="relative">
        <input type="hidden" name="tab" value="directory" />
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
      <p className="text-sm text-muted-foreground">{t("count", { count: rows.length })}</p>
      {rows.length === 0 ? (
        <EmptyCard text={t("noMembers")} />
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {rows.map((m) => (
              <li key={m.id} className="flex items-center gap-3 p-4">
                <MemberAvatar name={m.full_name} src={photos.get(m)} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{m.full_name}</span>
                  <span className="truncate text-sm text-muted-foreground">
                    {[
                      m.programme,
                      m.year_of_study ? t("year", { year: m.year_of_study }) : null,
                      m.silat_level_id ? levelName.get(m.silat_level_id) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <ContactButtons
                  name={m.full_name}
                  phone={m.phone}
                  email={m.email}
                  labels={labels}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Performance portfolio: approved performances with photos
// ---------------------------------------------------------------------------
async function Portfolio() {
  const [t, tp, format, supabase] = await Promise.all([
    getTranslations("Club"),
    getTranslations("Performances"),
    getFormatter(),
    createClient(),
  ]);
  const { data: perfs } = await supabase
    .from("performances")
    .select("id, name, date, venue, organiser, type, placing")
    .eq("status", "approved")
    .order("date", { ascending: false })
    .limit(30);
  if (!perfs || perfs.length === 0) return <EmptyCard text={t("noPerformances")} />;
  const details = await Promise.all(perfs.map((p) => loadPerformanceDetails(p.id)));

  return (
    <ul className="flex flex-col gap-4">
      {perfs.map((p, i) => (
        <li key={p.id}>
          <Card>
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {format.dateTime(new Date(`${p.date}T00:00:00+08:00`), { dateStyle: "medium" })}{" "}
                    · {tp(`typeName.${p.type}`)}
                    {p.venue ? ` · ${p.venue}` : ""}
                  </p>
                </div>
                {p.placing ? (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-gold px-3 py-1 text-sm font-semibold text-gold-foreground">
                    <Medal className="size-4" aria-hidden />
                    {tp(`place.${p.placing}`)}
                  </span>
                ) : null}
              </div>
              <ImageGrid photos={details[i].photos} />
              <p className="text-sm text-muted-foreground">
                {t("performers", { names: details[i].participants.map((x) => x.name).join(", ") })}
              </p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function EmptyCard({ text }: { text: string }) {
  return (
    <Card>
      <CardContent className="py-10 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}
