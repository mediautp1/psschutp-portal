import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ClipboardCheck } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("approvals") };
}

// exco_admin: programs and performances waiting for approval.
export default async function ApprovalsPage() {
  await requirePermission("exco_admin");
  const [t, format, supabase] = await Promise.all([
    getTranslations("Approvals"),
    getFormatter(),
    createClient(),
  ]);
  const [{ data: programs }, { data: performances }] = await Promise.all([
    supabase
      .from("programs")
      .select("id, name, submitted_at")
      .eq("status", "submitted")
      .order("submitted_at"),
    supabase
      .from("performances")
      .select("id, name, submitted_at")
      .eq("status", "submitted")
      .order("submitted_at"),
  ]);
  const items = [
    ...(programs ?? []).map((p) => ({ ...p, kind: "program" as const })),
    ...(performances ?? []).map((p) => ({ ...p, kind: "performance" as const })),
  ].sort((a, b) => (a.submitted_at ?? "").localeCompare(b.submitted_at ?? ""));

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {items.length === 0 ? (
        <ComingSoon icon={ClipboardCheck} title={t("emptyTitle")} body={t("emptyBody")} />
      ) : (
        <Card className="py-0">
          <ul className="divide-y">
            {items.map((i) => (
              <li key={i.id}>
                <Link
                  href={`/admin/approvals/${i.kind}/${i.id}`}
                  className="flex items-center gap-3 p-4 hover:bg-muted/50"
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-semibold">{i.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {t(`kind.${i.kind}`)}
                      {i.submitted_at
                        ? ` · ${t("submittedAt", { date: format.dateTime(new Date(i.submitted_at), { dateStyle: "medium" }) })}`
                        : ""}
                    </span>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
