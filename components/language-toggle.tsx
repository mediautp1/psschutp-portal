"use client";

import { useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setLocale } from "@/lib/i18n/actions";

// Switches between Bahasa Melayu and English. The choice is saved in a cookie.
export function LanguageToggle() {
  const locale = useLocale();
  const t = useTranslations("Language");
  const [isPending, startTransition] = useTransition();
  const next = locale === "ms" ? "en" : "ms";

  return (
    <Button
      variant="ghost"
      disabled={isPending}
      onClick={() => startTransition(() => setLocale(next))}
      aria-label={`${t("label")}: ${t("switchTo")}`}
    >
      <Languages aria-hidden />
      {t("switchTo")}
    </Button>
  );
}
