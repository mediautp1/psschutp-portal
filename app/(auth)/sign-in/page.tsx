import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { GoogleButton } from "@/components/google-button";
import { LanguageToggle } from "@/components/language-toggle";
import { Card, CardContent } from "@/components/ui/card";
import { signInWithGoogle } from "@/lib/auth-actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  return { title: t("title") };
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const t = await getTranslations();
  const { error } = await searchParams;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-6 text-center">
          <Image src="/logo.svg" alt="" width={88} height={88} priority />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{t("Common.appName")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("Common.clubName")}
              <br />
              {t("Common.university")}
            </p>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {t("SignIn.error")}
            </p>
          ) : null}

          <form action={signInWithGoogle} className="w-full">
            <GoogleButton label={t("SignIn.google")} />
          </form>

          <p className="text-sm text-muted-foreground">{t("SignIn.note")}</p>
        </CardContent>
      </Card>
      <LanguageToggle />
    </main>
  );
}
