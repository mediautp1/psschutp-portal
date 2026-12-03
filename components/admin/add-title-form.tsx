"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ActionResult } from "@/lib/db-errors";

// Pick a title and give it to the member for the selected term.
export function AddTitleForm({
  titles,
  action,
}: {
  titles: { id: string; name: string }[];
  /** assignTitle with member and term bound; receives the title id. */
  action: (titleId: string) => Promise<ActionResult>;
}) {
  const t = useTranslations("MemberAdmin");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [titleId, setTitleId] = useState("");
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      const result = await action(titleId);
      if (result.ok) {
        toast.success(t("titleAdded"));
        setTitleId("");
        router.refresh();
      } else {
        toast.error(te(result.error));
      }
    });

  return (
    <div className="flex gap-2">
      <Select value={titleId} onValueChange={setTitleId}>
        <SelectTrigger className="w-full" aria-label={t("chooseTitle")}>
          <SelectValue placeholder={t("chooseTitle")} />
        </SelectTrigger>
        <SelectContent>
          {titles.map((title) => (
            <SelectItem key={title.id} value={title.id}>
              {title.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button onClick={add} disabled={!titleId || pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
        {t("addTitle")}
      </Button>
    </div>
  );
}
