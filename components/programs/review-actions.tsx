import { getTranslations } from "next-intl/server";
import { Check, Undo2, X } from "lucide-react";
import { FormDialog } from "@/components/admin/form-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/db-errors";

// Approve / return / reject buttons for a submitted program or performance.
export async function ReviewActions({
  approve,
  returnIt,
  reject,
  ownSubmission,
}: {
  approve: (fd: FormData) => Promise<ActionResult>;
  returnIt: (fd: FormData) => Promise<ActionResult>;
  reject: (fd: FormData) => Promise<ActionResult>;
  ownSubmission: boolean;
}) {
  const t = await getTranslations("Approvals");
  const noteField = (required: boolean) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor="note">{required ? t("noteRequired") : t("noteOptional")}</Label>
      <Textarea id="note" name="note" required={required} maxLength={1000} />
    </div>
  );

  if (ownSubmission) return <p className="text-sm text-warning">{t("ownSubmission")}</p>;

  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <FormDialog
        trigger={
          <Button variant="destructive">
            <X aria-hidden />
            {t("reject")}
          </Button>
        }
        title={t("rejectTitle")}
        description={t("rejectBody")}
        submitLabel={t("reject")}
        success={t("rejected")}
        action={reject}
      >
        {noteField(true)}
      </FormDialog>
      <FormDialog
        trigger={
          <Button variant="outline">
            <Undo2 aria-hidden />
            {t("return")}
          </Button>
        }
        title={t("returnTitle")}
        description={t("returnBody")}
        submitLabel={t("return")}
        success={t("returned")}
        action={returnIt}
      >
        {noteField(true)}
      </FormDialog>
      <FormDialog
        trigger={
          <Button>
            <Check aria-hidden />
            {t("approve")}
          </Button>
        }
        title={t("approveTitle")}
        description={t("approveBody")}
        submitLabel={t("approve")}
        success={t("approved")}
        action={approve}
      >
        {noteField(false)}
      </FormDialog>
    </div>
  );
}
