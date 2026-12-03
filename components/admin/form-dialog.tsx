"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/db-errors";

type Props = {
  /** The button that opens the dialog. */
  trigger: React.ReactNode;
  title: string;
  description?: string;
  submitLabel: string;
  success: string;
  /** Server action that receives the form's FormData. */
  action: (formData: FormData) => Promise<ActionResult>;
  /** Plain form fields (inputs with `name`), rendered by the page. */
  children: React.ReactNode;
};

// A small form in a dialog (create / edit). Closes and refreshes the page on success.
export function FormDialog({
  trigger,
  title,
  description,
  submitLabel,
  success,
  action,
  children,
}: Props) {
  const te = useTranslations("Errors");
  const tc = useTranslations("Common");
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function submit(formData: FormData) {
    const result = await action(formData);
    if (result.ok) {
      toast.success(success);
      setOpen(false);
      router.refresh();
    } else {
      toast.error(te(result.error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form action={submit} className="flex flex-col gap-4">
          {children}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {tc("cancel")}
              </Button>
            </DialogClose>
            <SubmitButton>{submitLabel}</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
