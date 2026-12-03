import type { Metadata } from "next";
import Image from "next/image";
import { BadgeCheck, CircleX } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Verify");
  return { title: t("title"), robots: { index: false } };
}

// Public page (no sign-in): confirms a points statement PDF is genuine.
// Shows only what the database function returns: name, term, totals, date,
// signer (D-042). Unknown or invalid ids say "not found".
export default async function VerifyPage({ params }: PageProps<"/verify/[id]">) {
  const { id } = await params;
  const [t, format, supabase] = await Promise.all([
    getTranslations("Verify"),
    getFormatter(),
    createClient(),
  ]);
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const { data } = valid
    ? await supabase.rpc("verify_points_statement", { p_id: id })
    : { data: null };
  const s = data?.[0];

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-md">
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <Image src="/logo.svg" alt="" width={64} height={64} />
          <p className="text-sm text-muted-foreground">{t("club")}</p>
          {s ? (
            <>
              <BadgeCheck className="size-12 text-success" aria-hidden />
              <h1 className="text-xl font-semibold">{t("genuine")}</h1>
              <dl className="w-full divide-y text-left">
                {[
                  [t("name"), s.member_name],
                  [t("term"), s.term_name ?? "-"],
                  [t("termTotal"), String(s.term_total)],
                  [t("lifetimeTotal"), String(s.lifetime_total)],
                  [t("entries"), String(s.entry_count)],
                  [t("signedBy"), s.signed_by ?? "-"],
                  [
                    t("generated"),
                    format.dateTime(new Date(s.generated_at), {
                      dateStyle: "long",
                      timeStyle: "short",
                    }),
                  ],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-2">
                    <dt className="text-sm text-muted-foreground">{k}</dt>
                    <dd className="text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted-foreground">{t("compare")}</p>
            </>
          ) : (
            <>
              <CircleX className="size-12 text-destructive" aria-hidden />
              <h1 className="text-xl font-semibold">{t("notFound")}</h1>
              <p className="text-sm text-muted-foreground">{t("notFoundBody")}</p>
            </>
          )}
        </CardContent>
      </Card>
      <LanguageToggle />
    </main>
  );
}
