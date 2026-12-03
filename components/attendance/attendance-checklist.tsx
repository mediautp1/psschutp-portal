"use client";

import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { markAttendance } from "@/app/(app)/attendance/actions";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Status = "present" | "late" | "excused" | "absent";
type Row = { id: string; name: string; photo: string | null; detail: string };

const BUTTONS: { status: Status; active: string }[] = [
  { status: "present", active: "bg-success text-success-foreground border-success" },
  { status: "late", active: "bg-warning text-warning-foreground border-warning" },
  { status: "excused", active: "bg-muted-foreground text-background border-muted-foreground" },
  { status: "absent", active: "bg-destructive text-white border-destructive" },
];

// Trainer marks attendance by hand: one row per active member, four buttons each.
// Each tap saves immediately (the database posts points / reversals).
export function AttendanceChecklist({
  sessionId,
  members,
  initial,
}: {
  sessionId: string;
  members: Row[];
  initial: Record<string, Status>;
}) {
  const t = useTranslations("Session");
  const ts = useTranslations("AttendanceStatus");
  const te = useTranslations("Errors");
  const [marks, setMarks] = useState<Record<string, Status>>(initial);
  const [q, setQ] = useState("");
  const [onlyUnmarked, setOnlyUnmarked] = useState(false);
  const [excuseFor, setExcuseFor] = useState<Row | null>(null);
  const [reason, setReason] = useState("");
  const [, start] = useTransition();

  const counts = useMemo(() => {
    const c = { present: 0, late: 0, excused: 0, absent: 0 };
    Object.values(marks).forEach((s) => c[s]++);
    return c;
  }, [marks]);

  const visible = members.filter(
    (m) =>
      (!q || m.name.toLowerCase().includes(q.toLowerCase())) && (!onlyUnmarked || !marks[m.id]),
  );

  function save(member: Row, status: Status, why?: string) {
    const previous = marks[member.id];
    setMarks((m) => ({ ...m, [member.id]: status }));
    start(async () => {
      const result = await markAttendance(sessionId, member.id, status, why);
      if (!result.ok) {
        setMarks((m) => {
          const next = { ...m };
          if (previous) next[member.id] = previous;
          else delete next[member.id];
          return next;
        });
        toast.error(`${member.name}: ${te(result.error)}`);
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t("counts", { ...counts, unmarked: members.length - Object.keys(marks).length })}
      </p>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="pl-10"
          />
        </div>
        <Button
          variant={onlyUnmarked ? "default" : "outline"}
          onClick={() => setOnlyUnmarked((v) => !v)}
        >
          {t("onlyUnmarked")}
        </Button>
      </div>

      <ul className="flex flex-col divide-y rounded-xl border bg-card">
        {visible.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <MemberAvatar name={m.name} src={m.photo} />
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{m.name}</span>
                <span className="truncate text-sm text-muted-foreground">{m.detail}</span>
              </div>
            </div>
            <div
              className="grid grid-cols-4 gap-1"
              role="group"
              aria-label={t("markFor", { name: m.name })}
            >
              {BUTTONS.map(({ status, active }) => {
                const selected = marks[m.id] === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      if (status === "excused") {
                        setReason("");
                        setExcuseFor(m);
                      } else if (!selected) {
                        save(m, status);
                      }
                    }}
                    className={cn(
                      "h-11 min-w-16 rounded-lg border px-2 text-xs font-semibold",
                      selected ? active : "bg-background text-foreground hover:bg-muted",
                    )}
                  >
                    {ts(status)}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
        {visible.length === 0 ? (
          <li className="p-6 text-center text-sm text-muted-foreground">{t("noMembers")}</li>
        ) : null}
      </ul>

      {/* Excused needs a reason */}
      <Dialog open={excuseFor !== null} onOpenChange={(open) => !open && setExcuseFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("excuseTitle", { name: excuseFor?.name ?? "" })}</DialogTitle>
            <DialogDescription>{t("excuseBody")}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (excuseFor && reason.trim()) save(excuseFor, "excused", reason.trim());
              setExcuseFor(null);
            }}
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="excuse-reason">{t("reason")}</Label>
              <Input
                id="excuse-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                required
                autoFocus
                placeholder={t("reasonPlaceholder")}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={!reason.trim()}>
                {t("saveExcuse")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
