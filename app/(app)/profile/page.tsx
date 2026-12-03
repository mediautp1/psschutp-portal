import type { Metadata } from "next";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { AdminLinks } from "@/components/app-shell/nav";
import { LanguageToggle } from "@/components/language-toggle";
import { MemberAvatar } from "@/components/member-avatar";
import { NotificationsCard } from "@/components/pwa/notifications-card";
import { SubmitButton } from "@/components/submit-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { photoUrl } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import { can } from "@/lib/permissions";
import { directsOpenProgram } from "@/lib/programs";
import { formatMyPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("profile") };
}

export default async function ProfilePage() {
  const member = await requireActiveMember();
  const [t, tl, format, locale, supabase] = await Promise.all([
    getTranslations("Profile"),
    getTranslations("Levels"),
    getFormatter(),
    getLocale(),
    createClient(),
  ]);

  const [{ data: p }, { data: titles }, { data: programRoles }, { data: performed }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "full_name, email, student_id, programme, year_of_study, phone, show_phone, emergency_name, emergency_phone, photo_path, avatar_url, joined_at, silat_levels(name)",
        )
        .eq("id", member.id)
        .single(),
      supabase
        .from("title_assignments")
        .select("titles(name_ms, name_en, display_order), terms!inner(is_current)")
        .eq("profile_id", member.id)
        .eq("terms.is_current", true),
      // Contributions: approved programs and performances.
      supabase
        .from("program_roles")
        .select("id, role_key, computed_points, programs!inner(name, start_date, status)")
        .eq("profile_id", member.id)
        .eq("programs.status", "approved"),
      supabase
        .from("performance_participants")
        .select("id, part, computed_points, performances!inner(name, date, status, placing)")
        .eq("profile_id", member.id)
        .eq("performances.status", "approved"),
    ]);
  const contributions = [
    ...(programRoles ?? []).map((r) => ({
      id: r.id,
      name: r.programs.name,
      date: r.programs.start_date,
      what: t("contribProgram"),
      points: r.computed_points ?? 0,
    })),
    ...(performed ?? []).map((r) => ({
      id: r.id,
      name: r.performances.name,
      date: r.performances.date,
      what: r.performances.placing
        ? t("contribPlacing", { place: r.performances.placing })
        : t("contribPerformance"),
      points: r.computed_points ?? 0,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  if (!p) return null;
  const isDirector = await directsOpenProgram(member.id);

  const photo = await photoUrl(p);
  const titleNames = (titles ?? [])
    .map((a) => a.titles)
    .filter((x) => x !== null)
    .sort((a, b) => a.display_order - b.display_order)
    .map((x) => (locale === "en" ? x.name_en : x.name_ms));

  const rows: [string, string][] = [
    [t("studentId"), p.student_id ?? "—"],
    [t("programme"), p.programme ?? "—"],
    [t("yearOfStudy"), p.year_of_study ? String(p.year_of_study) : "—"],
    [t("silatLevel"), p.silat_levels?.name ?? "—"],
    [
      t("phone"),
      p.phone ? `${formatMyPhone(p.phone)}${p.show_phone ? "" : ` (${t("phoneHidden")})`}` : "—",
    ],
    [
      t("emergency"),
      p.emergency_name && p.emergency_phone
        ? `${p.emergency_name}, ${formatMyPhone(p.emergency_phone)}`
        : "—",
    ],
    [
      t("memberSince"),
      p.joined_at ? format.dateTime(new Date(p.joined_at), { dateStyle: "medium" }) : "—",
    ],
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardContent className="flex flex-col items-center gap-3 text-center">
          <MemberAvatar name={p.full_name} src={photo} className="size-24 text-2xl" />
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold">{p.full_name}</h1>
            <p className="text-sm text-muted-foreground">{p.email}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {titleNames.map((name) => (
              <Badge key={name}>{name}</Badge>
            ))}
            <Badge variant="outline">{tl(member.permission)}</Badge>
          </div>
          <Button asChild className="mt-2">
            <Link href="/profile/edit">
              <Pencil aria-hidden />
              {t("edit")}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <dl className="divide-y">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:gap-4"
              >
                <dt className="text-sm text-muted-foreground sm:w-40 sm:shrink-0">{label}</dt>
                <dd className="text-base">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">{t("contributions")}</h2>
          {contributions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noContributions")}</p>
          ) : (
            <ul className="flex flex-col divide-y">
              {contributions.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate">{c.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {c.what} ·{" "}
                      {format.dateTime(new Date(`${c.date}T00:00:00+08:00`), {
                        dateStyle: "medium",
                      })}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold text-primary">+{c.points}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <NotificationsCard />

      {can.seeAdmin(member.permission) || isDirector ? (
        <section className="flex flex-col gap-3 lg:hidden">
          <h2 className="text-base font-semibold">{t("admin")}</h2>
          <AdminLinks permission={member.permission} isDirector={isDirector} />
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LanguageToggle />
        <form action={signOut}>
          <SubmitButton variant="outline">{t("signOut")}</SubmitButton>
        </form>
      </div>
    </div>
  );
}
