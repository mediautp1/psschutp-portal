import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

// Friendly placeholder for screens that arrive in a later phase.
export function ComingSoon({
  icon: Icon,
  title,
  body,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <Icon className="size-10 text-muted-foreground" aria-hidden />
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}
