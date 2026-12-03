import type { Metadata } from "next";
import { Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { PageHeader } from "@/components/page-header";
import { requireActiveMember } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("club") };
}

// Placeholder until a later phase builds this tab.
export default async function ClubPage() {
  await requireActiveMember();
  const t = await getTranslations();
  return (
    <>
      <PageHeader title={t("Nav.club")} />
      <ComingSoon icon={Users} title={t("Soon.title")} body={t("Soon.club")} />
    </>
  );
}
