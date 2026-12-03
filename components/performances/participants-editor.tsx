"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  addParticipant,
  removeParticipant,
  updateParticipant,
} from "@/app/(app)/admin/performances/actions";
import { MemberPicker, type PickerMember } from "@/components/admin/member-picker";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { performancePoints, type Part, type Rule } from "@/lib/points";

export type ParticipantRow = {
  id: string;
  profileId: string;
  name: string;
  photo: string | null;
  part: Part;
  computedPoints: number | null;
};
const PARTS: Part[] = ["lead", "performer", "reserve", "crew"];

// Who performed and in which part, with each person's points (placing bonus
// included for lead and performers).
export function ParticipantsEditor({
  performanceId,
  placing,
  rows,
  rules,
  members,
  editable,
}: {
  performanceId: string;
  placing: number | null;
  rows: ParticipantRow[];
  rules: Rule[];
  members: PickerMember[];
  editable: boolean;
}) {
  const t = useTranslations("Performances");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [, start] = useTransition();
  const byKey = new Map(rules.map((r) => [r.activity_key, r]));

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(te(r.error ?? "failed"));
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noParticipants")}</p>
      ) : null}
      <ul className="flex flex-col divide-y rounded-xl border bg-card empty:hidden">
        {rows.map((r) => {
          const pts = r.computedPoints ?? performancePoints(r.part, placing, byKey).total;
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
              <MemberAvatar name={r.name} src={r.photo} className="size-9" />
              <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
              <Select
                value={r.part}
                disabled={!editable}
                onValueChange={(v) => run(() => updateParticipant(performanceId, r.id, v))}
              >
                <SelectTrigger className="w-36" aria-label={t("partFor", { name: r.name })}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PARTS.map((p) => (
                    <SelectItem key={p} value={p}>
                      {t(`part.${p}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="w-12 text-right font-semibold text-primary">+{pts}</span>
              {editable ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("remove", { name: r.name })}
                  onClick={() => run(() => removeParticipant(performanceId, r.id))}
                >
                  <Trash2 aria-hidden />
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {editable ? (
        <MemberPicker
          members={members}
          exclude={rows.map((r) => r.profileId)}
          label={t("addParticipant")}
          onPick={(m) => run(() => addParticipant(performanceId, m.id, "performer"))}
        />
      ) : null}
    </div>
  );
}
