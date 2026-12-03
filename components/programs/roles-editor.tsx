"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addRole, removeRole, updateRole } from "@/app/(app)/admin/programs/actions";
import { MemberPicker, type PickerMember } from "@/components/admin/member-picker";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { programRolePoints, type Effort, type Rule } from "@/lib/points";

export type RoleRow = {
  id: string;
  profileId: string;
  name: string;
  photo: string | null;
  roleKey: string;
  effort: Effort;
  note: string;
  computedPoints: number | null;
};
type ProgramRule = Rule & { label_ms: string; label_en: string };

// Project Director's screen: who helped, in which role, how much effort, with a
// live preview of each person's points. Every change saves straight away.
export function RolesEditor({
  programId,
  directorId,
  rows,
  rules,
  members,
  editable,
}: {
  programId: string;
  directorId: string;
  rows: RoleRow[];
  rules: ProgramRule[];
  members: PickerMember[];
  editable: boolean;
}) {
  const t = useTranslations("Programs");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const [, start] = useTransition();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const byKey = new Map(rules.map((r) => [r.activity_key, r]));
  const label = (r: ProgramRule) => (locale === "en" ? r.label_en : r.label_ms);
  const total = rows.reduce(
    (sum, r) => sum + (r.computedPoints ?? programRolePoints(byKey.get(r.roleKey), r.effort)),
    0,
  );

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const result = await fn();
      if (!result.ok) toast.error(te(result.error ?? "failed"));
      router.refresh();
    });

  const save = (r: RoleRow, patch: Partial<Pick<RoleRow, "roleKey" | "effort" | "note">>) =>
    run(() =>
      updateRole(
        programId,
        r.id,
        patch.roleKey ?? r.roleKey,
        patch.effort ?? r.effort,
        patch.note ?? r.note,
      ),
    );

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {rows.map((r) => {
          const isDirector = r.profileId === directorId;
          const locked = !editable || isDirector;
          const points = r.computedPoints ?? programRolePoints(byKey.get(r.roleKey), r.effort);
          return (
            <li key={r.id} className="flex flex-col gap-3 p-3">
              <div className="flex items-center gap-3">
                <MemberAvatar name={r.name} src={r.photo} className="size-9" />
                <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                <span
                  className="shrink-0 font-semibold text-primary"
                  aria-label={t("pointsFor", { name: r.name })}
                >
                  {points > 0 ? `+${points}` : points}
                </span>
                {editable && !isDirector ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("remove", { name: r.name })}
                    onClick={() => run(() => removeRole(programId, r.id))}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
                <Select
                  value={r.roleKey}
                  disabled={locked}
                  onValueChange={(v) => save(r, { roleKey: v })}
                >
                  <SelectTrigger className="w-full" aria-label={t("role")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {rules
                      .filter((x) => isDirector || x.activity_key !== "prog_director")
                      .map((x) => (
                        <SelectItem key={x.activity_key} value={x.activity_key}>
                          {label(x)} ({x.points})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Select
                  value={r.effort}
                  disabled={locked}
                  onValueChange={(v) => save(r, { effort: v as Effort })}
                >
                  <SelectTrigger className="w-full" aria-label={t("effort")}>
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
              </div>
              {isDirector ? (
                <p className="text-xs text-muted-foreground">{t("directorRowHint")}</p>
              ) : editable ? (
                <Input
                  aria-label={t("note")}
                  placeholder={t("notePlaceholder")}
                  maxLength={300}
                  value={notes[r.id] ?? r.note}
                  onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                  onBlur={(e) => e.target.value !== r.note && save(r, { note: e.target.value })}
                />
              ) : r.note ? (
                <p className="text-sm text-muted-foreground">{r.note}</p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t("total", { count: rows.length, points: total })}
        </p>
        {editable ? (
          <MemberPicker
            members={members}
            exclude={rows.map((r) => r.profileId)}
            label={t("addPerson")}
            onPick={(m) => run(() => addRole(programId, m.id, "prog_committee"))}
          />
        ) : null}
      </div>
    </div>
  );
}
