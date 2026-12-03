"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { setLeaderboardOptOut } from "@/app/(app)/points/actions";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function OptOutSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations("Leaderboard");
  const te = useTranslations("Errors");
  const [hidden, setHidden] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="opt-out">{t("hideMe")}</Label>
        <p className="text-sm text-muted-foreground">{t("hideMeHint")}</p>
      </div>
      <Switch
        id="opt-out"
        checked={hidden}
        disabled={pending}
        onCheckedChange={(v) => {
          setHidden(v);
          start(async () => {
            const r = await setLeaderboardOptOut(v);
            if (!r.ok) {
              setHidden(!v);
              toast.error(te(r.error));
            }
          });
        }}
      />
    </div>
  );
}
