"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ActionResult } from "@/lib/db-errors";

type Props = {
  id: string;
  label: string;
  hint?: string;
  value: string;
  options: { value: string; label: string }[];
  /** Server action with the member already bound; receives the new value. */
  action: (value: string) => Promise<ActionResult>;
  success: string;
  disabled?: boolean;
};

// A dropdown that saves as soon as a new value is picked.
export function SelectAction({
  id,
  label,
  hint,
  value,
  options,
  action,
  success,
  disabled,
}: Props) {
  const te = useTranslations("Errors");
  const router = useRouter();
  const [current, setCurrent] = useState(value);
  const [pending, start] = useTransition();

  const onChange = (next: string) => {
    const previous = current;
    setCurrent(next);
    start(async () => {
      const result = await action(next);
      if (result.ok) {
        toast.success(success);
        router.refresh();
      } else {
        setCurrent(previous);
        toast.error(te(result.error));
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="flex items-center gap-2">
        {label}
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      </Label>
      <Select value={current} onValueChange={onChange} disabled={disabled || pending}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
