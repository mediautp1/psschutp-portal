"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { reviewSetEffort } from "@/app/(app)/admin/approvals/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// The approver changes someone's effort during review (including the director's).
export function ReviewEffort({
  programId,
  roleId,
  effort,
  disabled,
  label,
}: {
  programId: string;
  roleId: string;
  effort: "below" | "met" | "exceeded";
  disabled: boolean;
  label: string;
}) {
  const t = useTranslations("Programs");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Select
      value={effort}
      disabled={disabled || pending}
      onValueChange={(v) =>
        start(async () => {
          const r = await reviewSetEffort(programId, roleId, v);
          if (!r.ok) toast.error(te(r.error));
          router.refresh();
        })
      }
    >
      <SelectTrigger className="w-40" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["below", "met", "exceeded"] as const).map((e) => (
          <SelectItem key={e} value={e}>
            {t(`effortLevel.${e}`)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
