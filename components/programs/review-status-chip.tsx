import { cn } from "@/lib/utils";

type Status = "planning" | "active" | "submitted" | "approved" | "rejected";

const STYLES: Record<Status, string> = {
  planning: "bg-muted text-muted-foreground",
  active: "bg-muted text-foreground",
  submitted: "bg-warning/10 text-warning",
  approved: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

export function ReviewStatusChip({ status, label }: { status: Status; label: string }) {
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
