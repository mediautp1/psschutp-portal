import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Megaphone, Pencil, Send, Trash2, Undo2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { ProgramFormDialog } from "@/components/programs/program-form-dialog";
import { ReviewStatusChip } from "@/components/programs/review-status-chip";
import { RolesEditor } from "@/components/programs/roles-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { activeMembersForPicker } from "@/lib/members";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { reverseProgram } from "../../approvals/actions";
import { deleteProgram, submitProgram, updateProgram } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Programs");
  return { title: t("program") };
}

export default async function ProgramPage({ params }: PageProps<"/admin/programs/[id]">) {
  const member = await requireActiveMember();
  const { id } = await params;
  const [t, ts, format, supabase] = await Promise.all([
    getTranslations("Programs"),
    getTranslations("ReviewStatus"),
    getFormatter(),
    createClient(),
  ]);

  const { data: program } = await supabase
    .from("programs")
    .select(
      "id, name, description, start_date, end_date, director_id, status, review_note, submitted_by",
    )
    .eq("id", id)
    .maybeSingle();
  if (!program) notFound();

  const isExco = atLeast(member.permission, "exco");
  const isDirector = program.director_id === member.id;
  if (!isExco && !isDirector) redirect("/");
  const editable = program.status === "planning" || program.status === "active";

  const [{ data: roles }, { data: rules }, members] = await Promise.all([
    supabase
      .from("program_roles")
      .select("id, profile_id, role_key, effort, note, computed_points")
      .eq("program_id", id)
      .order("created_at"),
    supabase
      .from("point_rules")
      .select("activity_key, points, min_adjust, max_adjust, label_ms, label_en")
      .eq("source", "program")
      .eq("active", true)
      .order("points", { ascending: false }),
    activeMembersForPicker((y) => t("year", { year: y })),
  ]);

  // Names for everyone listed (also anyone no longer in the directory).
  const ids = [...new Set((roles ?? []).map((r) => r.profile_id))];
  const missing = ids.filter((x) => !members.some((m) => m.id === x));
  const { data: cards } = missing.length
    ? await supabase.rpc("member_cards", { p_ids: missing })
    : { data: [] };
  const cardPhotos = await photoUrls(cards ?? []);
  const person = new Map([
    ...members.map((m) => [m.id, { name: m.name, photo: m.photo ?? null }] as const),
    ...(cards ?? []).map(
      (c) => [c.id, { name: c.full_name, photo: cardPhotos.get(c) ?? null }] as const,
    ),
  ]);
  const director = person.get(program.director_id);
  const date = (d: string) =>
    format.dateTime(new Date(`${d}T00:00:00+08:00`), { dateStyle: "medium" });

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/programs"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">{program.name}</h1>
              <p className="text-sm text-muted-foreground">
                {date(program.start_date)}
                {program.end_date !== program.start_date ? ` – ${date(program.end_date)}` : ""}
                {director ? ` · ${t("pd")}: ${director.name}` : ""}
              </p>
            </div>
            <ReviewStatusChip status={program.status} label={ts(program.status)} />
          </div>
          {program.description ? (
            <p className="text-base whitespace-pre-line">{program.description}</p>
          ) : null}
          {program.review_note ? (
            <p className="rounded-lg bg-muted p-3 text-sm">
              <span className="font-semibold">{t("reviewNote")}: </span>
              {program.review_note}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {editable ? (
              <ActionButton
                action={submitProgram.bind(null, program.id)}
                success={t("submitted")}
                confirm={{ title: t("submitTitle"), body: t("submitBody"), label: t("submit") }}
              >
                <Send aria-hidden />
                {t("submit")}
              </ActionButton>
            ) : null}
            {program.status === "submitted" && atLeast(member.permission, "exco_admin") ? (
              <Button asChild>
                <Link href={`/admin/approvals/program/${program.id}`}>
                  <ClipboardCheck aria-hidden />
                  {t("review")}
                </Link>
              </Button>
            ) : null}
            {program.status !== "rejected" ? (
              <Button asChild variant="outline">
                <Link href={`/admin/posts/new?program=${program.id}`}>
                  <Megaphone aria-hidden />
                  {t("postToProgram")}
                </Link>
              </Button>
            ) : null}
            {editable && isExco ? (
              <ProgramFormDialog
                trigger={
                  <Button variant="outline">
                    <Pencil aria-hidden />
                    {t("editDetails")}
                  </Button>
                }
                title={t("editDetails")}
                members={members}
                initial={{
                  name: program.name,
                  description: program.description ?? "",
                  start_date: program.start_date,
                  end_date: program.end_date,
                  director_id: program.director_id,
                }}
                action={updateProgram.bind(null, program.id)}
              />
            ) : null}
            {program.status === "approved" && atLeast(member.permission, "super_admin") ? (
              <FormDialog
                trigger={
                  <Button variant="destructive">
                    <Undo2 aria-hidden />
                    {t("reverse")}
                  </Button>
                }
                title={t("reverseTitle")}
                description={t("reverseBody")}
                submitLabel={t("reverse")}
                success={t("reversed")}
                action={reverseProgram.bind(null, program.id)}
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="reason">{t("reason")}</Label>
                  <Textarea id="reason" name="note" required maxLength={300} />
                </div>
              </FormDialog>
            ) : null}
            {program.status !== "approved" && atLeast(member.permission, "exco_admin") ? (
              <ActionButton
                action={deleteProgram.bind(null, program.id)}
                success={t("deleted")}
                variant="ghost"
                size="icon"
                aria-label={t("delete")}
                confirm={{ title: t("deleteTitle"), body: t("deleteBody"), label: t("delete") }}
              >
                <Trash2 aria-hidden />
              </ActionButton>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("contributors")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {editable ? (
            <p className="text-sm text-muted-foreground">{t("contributorsHint")}</p>
          ) : null}
          <RolesEditor
            programId={program.id}
            directorId={program.director_id}
            editable={editable}
            rules={rules ?? []}
            members={members}
            rows={(roles ?? []).map((r) => ({
              id: r.id,
              profileId: r.profile_id,
              name: person.get(r.profile_id)?.name ?? "?",
              photo: person.get(r.profile_id)?.photo ?? null,
              roleKey: r.role_key,
              effort: r.effort,
              note: r.note ?? "",
              computedPoints: r.computed_points,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}
