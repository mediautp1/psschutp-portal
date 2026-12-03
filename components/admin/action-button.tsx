"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/lib/db-errors";

type Props = Omit<React.ComponentProps<typeof Button>, "onClick" | "action"> & {
  /** A server action with its arguments already bound, e.g. approveMember.bind(null, id). */
  action: () => Promise<ActionResult>;
  success: string;
  /** If given, asks "are you sure?" first. */
  confirm?: { title: string; body: string; label: string };
};

// Runs a server action from a button, with a spinner, a toast, and an optional
// confirmation dialog for actions that are hard to undo.
export function ActionButton({ action, success, confirm, children, ...buttonProps }: Props) {
  const te = useTranslations("Errors");
  const tc = useTranslations("Common");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);

  const run = () =>
    start(async () => {
      const result = await action();
      setOpen(false);
      if (result.ok) {
        toast.success(success);
        router.refresh();
      } else {
        toast.error(te(result.error));
      }
    });

  const button = (
    <Button
      {...buttonProps}
      disabled={pending || buttonProps.disabled}
      onClick={confirm ? () => setOpen(true) : run}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </Button>
  );

  if (!confirm) return button;

  return (
    <>
      {button}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm.title}</DialogTitle>
            <DialogDescription>{confirm.body}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">{tc("cancel")}</Button>
            </DialogClose>
            <Button variant={buttonProps.variant ?? "default"} onClick={run} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
              {confirm.label}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
