"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MemberPicker, type PickerMember } from "@/components/admin/member-picker";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/db-errors";

type Program = {
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  director_id: string;
};

// Create or edit a program (exco): name, dates, description and its Project Director.
export function ProgramFormDialog({
  trigger,
  title,
  members,
  initial,
  action,
  redirectToNew,
}: {
  trigger: React.ReactNode;
  title: string;
  members: PickerMember[];
  initial?: Program;
  action: (fd: FormData) => Promise<ActionResult & { id?: string }>;
  redirectToNew?: boolean;
}) {
  const t = useTranslations("Programs");
  const te = useTranslations("Errors");
  const tc = useTranslations("Common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [directorId, setDirectorId] = useState(initial?.director_id ?? "");
  const [pending, start] = useTransition();
  const director = members.find((m) => m.id === directorId);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(fd) => {
            if (!directorId) {
              toast.error(te("directorRequired"));
              return;
            }
            fd.set("director_id", directorId);
            start(async () => {
              const result = await action(fd);
              if (!result.ok) {
                toast.error(te(result.error));
                return;
              }
              toast.success(t("saved"));
              setOpen(false);
              if (redirectToNew && result.id) router.push(`/admin/programs/${result.id}`);
              else router.refresh();
            });
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">{t("name")}</Label>
            <Input id="name" name="name" required maxLength={120} defaultValue={initial?.name} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="start_date">{t("start")}</Label>
              <Input
                id="start_date"
                name="start_date"
                type="date"
                required
                defaultValue={initial?.start_date}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="end_date">{t("end")}</Label>
              <Input
                id="end_date"
                name="end_date"
                type="date"
                required
                defaultValue={initial?.end_date}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="description">{t("description")}</Label>
            <Textarea
              id="description"
              name="description"
              maxLength={2000}
              defaultValue={initial?.description}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("director")}</Label>
            {director ? (
              <div className="flex items-center gap-3 rounded-lg border p-2">
                <MemberAvatar name={director.name} src={director.photo} className="size-9" />
                <span className="flex-1 truncate font-semibold">{director.name}</span>
              </div>
            ) : null}
            <MemberPicker
              members={members}
              onPick={(m) => setDirectorId(m.id)}
              label={director ? t("changeDirector") : t("chooseDirector")}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
