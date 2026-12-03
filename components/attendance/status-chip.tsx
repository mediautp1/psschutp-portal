import { cn } from "@/lib/utils";

export type ChipStatus =
  "present" | "late" | "excused" | "absent" | "cancelled" | "open" | "scheduled" | "closed";

// Colours from the design system: green present, amber late, grey excused /
// cancelled, red absent.
const STYLES: Record<ChipStatus, string> = {
  present: "bg-success/10 text-success",
  late: "bg-warning/10 text-warning",
  excused: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
  absent: "bg-destructive/10 text-destructive",
  open: "bg-success/10 text-success",
  scheduled: "bg-muted text-muted-foreground",
  closed: "bg-muted text-foreground",
};

export function StatusChip({ status, label }: { status: ChipStatus; label: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold",
        STYLES[status],
      )}
    >
      {label}
    </span>
  );
}
