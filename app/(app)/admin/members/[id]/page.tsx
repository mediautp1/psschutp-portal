import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, X } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { AddTitleForm } from "@/components/admin/add-title-form";
import { SelectAction } from "@/components/admin/select-action";
import { MemberAvatar } from "@/components/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { photoUrl } from "@/lib/avatars";
import { requirePermission } from "@/lib/auth";
import { grantableLevels, rank, type PermissionLevel } from "@/lib/permissions";
import { formatMyPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import {
  assignTitle,
  removeTitle,
  setBasePermission,
  setMemberStatus,
  setSilatLevel,
} from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberAdmin");
  return { title: t("title") };
}

export default async function MemberAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/members/[id]">) {
  const me = await requirePermission("exco_admin");
  const { id } = await params;
  const sp = await searchParams;
  const [t, ts, tl, format, locale, supabase] = await Promise.all([
    getTranslations("MemberAdmin"),
    getTranslations("Status"),
    getTranslations("Levels"),
    getFormatter(),
    getLocale(),
    createClient(),
  ]);

  const [{ data: m }, { data: terms }, { data: titles }, { data: silatLevels }] = await Promise.all(
    [
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, student_id, programme, year_of_study, phone, emergency_name, emergency_phone, photo_path, avatar_url, status, permission_level, silat_level_id, joined_at, created_at, pdpa_consent_at",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("terms")
        .select("id, name, is_current")
        .order("start_date", { ascending: false }),
      supabase
        .from("titles")
        .select("id, name_ms, name_en, permission_level, active, display_order")
        .order("display_order"),
      supabase.from("silat_levels").select("id, name").order("display_order"),
    ],
  );
  if (!m) notFound();

  // Which term's titles to show: ?term=… or the current term.
  const termId =
    (typeof sp.term === "string" && terms?.find((x) => x.id === sp.term)?.id) ||
    terms?.find((x) => x.is_current)?.id ||
    terms?.[0]?.id;

  const { data: assignments } = termId
    ? await supabase
        .from("title_assignments")
        .select("id, title_id")
        .eq("profile_id", m.id)
        .eq("term_id", termId)
    : { data: [] };

  const titleName = (x: { name_ms: string; name_en: string }) =>
    locale === "en" ? x.name_en : x.name_ms;
  const byId = new Map((titles ?? []).map((x) => [x.id, x]));
  const held = new Set((assignments ?? []).map((a) => a.title_id));
  const addable = (titles ?? [])
    .filter((x) => x.active && !held.has(x.id) && rank(x.permission_level) <= rank(me.permission))
    .map((x) => ({ id: x.id, name: titleName(x) }));

  const isSelf = m.id === me.id;
  const outranksMe = rank(m.permission_level as PermissionLevel) > rank(me.permission);
  const locked = isSelf || outranksMe;
  const photo = await photoUrl(m);

  const details: [string, string][] = [
    [t("email"), m.email],
    [t("studentId"), m.student_id ?? "—"],
    [t("programme"), m.programme ?? "—"],
    [t("yearOfStudy"), m.year_of_study ? String(m.year_of_study) : "—"],
    [t("phone"), m.phone ? formatMyPhone(m.phone) : "—"],
    [
      t("emergency"),
      m.emergency_name && m.emergency_phone
        ? `${m.emergency_name}, ${formatMyPhone(m.emergency_phone)}`
        : "—",
    ],
    [t("signedUp"), format.dateTime(new Date(m.created_at), { dateStyle: "medium" })],
    [
      t("joined"),
      m.joined_at ? format.dateTime(new Date(m.joined_at), { dateStyle: "medium" }) : "—",
    ],
    [
      t("pdpa"),
      m.pdpa_consent_at
        ? format.dateTime(new Date(m.pdpa_consent_at), { dateStyle: "medium" })
        : t("notYet"),
    ],
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/members"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>

      <Card>
        <CardContent className="flex items-center gap-4">
          <MemberAvatar name={m.full_name || m.email} src={photo} className="size-16 text-xl" />
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="truncate text-xl font-semibold">{m.full_name || m.email}</h1>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">{ts(m.status)}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("access")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {locked ? (
            <p className="text-sm text-muted-foreground">
              {isSelf ? t("selfLocked") : t("higherLocked")}
            </p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectAction
              id="status"
              label={t("status")}
              value={m.status}
              options={(m.status === "pending"
                ? (["pending", "active", "alumni", "suspended"] as const)
                : (["active", "alumni", "suspended"] as const)
              ).map((s) => ({ value: s, label: ts(s) }))}
              action={setMemberStatus.bind(null, m.id)}
              success={t("saved")}
              disabled={locked}
            />
            <SelectAction
              id="level"
              label={t("baseLevel")}
              hint={t("baseLevelHint")}
              value={m.permission_level}
              options={grantableLevels(me.permission)
                .concat(outranksMe ? [m.permission_level as PermissionLevel] : [])
                .map((l) => ({ value: l, label: tl(l) }))}
              action={setBasePermission.bind(null, m.id)}
              success={t("saved")}
              disabled={locked}
            />
            <SelectAction
              id="silat"
              label={t("silatLevel")}
              value={m.silat_level_id ?? "none"}
              options={[{ value: "none", label: t("noSilatLevel") }].concat(
                (silatLevels ?? []).map((s) => ({ value: s.id, label: s.name })),
              )}
              action={setSilatLevel.bind(null, m.id)}
              success={t("saved")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("titles")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {terms && terms.length > 1 ? (
            <nav aria-label={t("term")} className="flex flex-wrap gap-2">
              {terms.map((term) => (
                <Link
                  key={term.id}
                  href={{ query: { term: term.id } }}
                  aria-current={term.id === termId ? "page" : undefined}
                  className={cn(
                    "flex h-9 items-center rounded-full border px-3 text-sm",
                    term.id === termId
                      ? "border-primary bg-primary/10 font-semibold text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  {term.name}
                </Link>
              ))}
            </nav>
          ) : null}

          {(assignments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noTitles")}</p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {(assignments ?? []).map((a) => {
                const title = byId.get(a.title_id);
                if (!title) return null;
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-1 pr-1 pl-4">
                    <span className="flex flex-col">
                      <span>{titleName(title)}</span>
                      <span className="text-sm text-muted-foreground">
                        {tl(title.permission_level)}
                      </span>
                    </span>
                    <ActionButton
                      action={removeTitle.bind(null, a.id, m.id)}
                      success={t("titleRemoved")}
                      variant="ghost"
                      size="icon"
                      aria-label={t("removeTitle", { title: titleName(title) })}
                      confirm={{
                        title: t("removeTitleConfirm"),
                        body: t("removeTitleBody", { title: titleName(title), name: m.full_name }),
                        label: t("remove"),
                      }}
                    >
                      <X aria-hidden />
                    </ActionButton>
                  </li>
                );
              })}
            </ul>
          )}

          {termId && m.status === "active" ? (
            <AddTitleForm titles={addable} action={assignTitle.bind(null, m.id, termId)} />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("details")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:gap-4"
              >
                <dt className="text-sm text-muted-foreground sm:w-40 sm:shrink-0">{label}</dt>
                <dd className="text-base break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
