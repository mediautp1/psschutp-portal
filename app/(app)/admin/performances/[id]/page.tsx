import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Pencil, Send, Trash2, Undo2 } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { ParticipantsEditor } from "@/components/performances/participants-editor";
import { PerformanceFields } from "@/components/performances/performance-fields";
import { PhotosManager } from "@/components/performances/photos-manager";
import { ReviewStatusChip } from "@/components/programs/review-status-chip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requirePermission } from "@/lib/auth";
import { activeMembersForPicker } from "@/lib/members";
import { loadPerformanceDetails } from "@/lib/performance-data";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { reversePerformance } from "../../approvals/actions";
import { deletePerformance, submitPerformance, updatePerformance } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Performances");
  return { title: t("performance") };
}

export default async function PerformancePage({ params }: PageProps<"/admin/performances/[id]">) {
  const member = await requirePermission("trainer");
  const { id } = await params;
  const [t, ts, format, supabase] = await Promise.all([
    getTranslations("Performances"),
    getTranslations("ReviewStatus"),
    getFormatter(),
    createClient(),
  ]);
  const { data: perf } = await supabase
    .from("performances")
    .select("id, name, date, venue, organiser, type, placing, status, review_note")
    .eq("id", id)
    .maybeSingle();
  if (!perf) notFound();

  const editable = perf.status === "planning" || perf.status === "active";
  const [{ participants, photos }, { data: rules }, members] = await Promise.all([
    loadPerformanceDetails(id),
    supabase.from("point_rules").select("activity_key, points, min_adjust, max_adjust"),
    editable ? activeMembersForPicker((y) => t("year", { year: y })) : Promise.resolve([]),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/performances"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">{perf.name}</h1>
              <p className="text-sm text-muted-foreground">
                {format.dateTime(new Date(`${perf.date}T00:00:00+08:00`), { dateStyle: "medium" })}{" "}
                · {t(`typeName.${perf.type}`)}
                {perf.venue ? ` · ${perf.venue}` : ""}
                {perf.organiser ? ` · ${perf.organiser}` : ""}
              </p>
              {perf.placing ? (
                <p className="font-semibold text-gold">{t(`place.${perf.placing}`)}</p>
              ) : null}
            </div>
            <ReviewStatusChip status={perf.status} label={ts(perf.status)} />
          </div>
          {perf.review_note ? (
            <p className="rounded-lg bg-muted p-3 text-sm">
              <span className="font-semibold">{t("reviewNote")}: </span>
              {perf.review_note}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {editable ? (
              <>
                <ActionButton
                  action={submitPerformance.bind(null, perf.id)}
                  success={t("submitted")}
                  confirm={{ title: t("submitTitle"), body: t("submitBody"), label: t("submit") }}
                >
                  <Send aria-hidden />
                  {t("submit")}
                </ActionButton>
                <FormDialog
                  trigger={
                    <Button variant="outline">
                      <Pencil aria-hidden />
                      {t("edit")}
                    </Button>
                  }
                  title={t("edit")}
                  submitLabel={t("save")}
                  success={t("saved")}
                  action={updatePerformance.bind(null, perf.id)}
                >
                  <PerformanceFields perf={perf} />
                </FormDialog>
              </>
            ) : null}
            {perf.status === "submitted" && atLeast(member.permission, "exco_admin") ? (
              <Button asChild>
                <Link href={`/admin/approvals/performance/${perf.id}`}>
                  <ClipboardCheck aria-hidden />
                  {t("review")}
                </Link>
              </Button>
            ) : null}
            {perf.status === "approved" && atLeast(member.permission, "super_admin") ? (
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
                action={reversePerformance.bind(null, perf.id)}
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="reason">{t("reason")}</Label>
                  <Textarea id="reason" name="note" required maxLength={300} />
                </div>
              </FormDialog>
            ) : null}
            {perf.status !== "approved" && atLeast(member.permission, "exco_admin") ? (
              <ActionButton
                action={deletePerformance.bind(null, perf.id)}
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
          <CardTitle>{t("participants")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ParticipantsEditor
            performanceId={perf.id}
            placing={perf.placing}
            rows={participants}
            rules={rules ?? []}
            members={members}
            editable={editable}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("photos")}</CardTitle>
        </CardHeader>
        <CardContent>
          <PhotosManager performanceId={perf.id} photos={photos} />
        </CardContent>
      </Card>
    </div>
  );
}
