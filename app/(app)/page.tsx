import { Megaphone } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { requireActiveMember } from "@/lib/auth";

// Home. Becomes the announcement feed in Phase 3.
export default async function HomePage() {
  const member = await requireActiveMember();
  const t = await getTranslations("Home");
  const format = await getFormatter();
  const firstName = member.fullName.split(/\s+/)[0] ?? "";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t("welcome", { name: firstName })}</h1>
        <p className="text-sm text-muted-foreground">
          {format.dateTime(new Date(), { dateStyle: "full" })}
        </p>
      </div>
      <ComingSoon icon={Megaphone} title={t("feedTitle")} body={t("feedSoon")} />
    </div>
  );
}
