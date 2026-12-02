import Image from "next/image";
import { getFormatter, getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Card, CardContent } from "@/components/ui/card";

// Phase 0 placeholder page. In Phase 1 this moves to app/(app)/page.tsx and
// becomes the announcement feed for signed-in members.
export default async function HelloPage() {
  const t = await getTranslations();
  const format = await getFormatter();
  const today = format.dateTime(new Date(), { dateStyle: "full" });

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <Image src="/logo.svg" alt="" width={96} height={96} priority />
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold">{t("Home.hello")}</h1>
            <p className="text-base">
              {t("Common.clubName")}
              <br />
              {t("Common.university")}
            </p>
          </div>
          <p className="text-sm text-muted-foreground">{t("Home.tagline")}</p>
          <p className="text-sm text-muted-foreground">{t("Home.today", { date: today })}</p>
        </CardContent>
      </Card>
      <LanguageToggle />
    </main>
  );
}
