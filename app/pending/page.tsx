import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LanguageToggle } from "@/components/language-toggle";
import { SubmitButton } from "@/components/submit-button";
import { Card, CardContent } from "@/components/ui/card";
import { getCurrentMember } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Pending");
  return { title: t("title") };
}

// Shown to anyone signed in who can't use the portal yet (or any more):
// waiting for approval, suspended, or alumni.
export default async function PendingPage() {
  const member = await getCurrentMember();
  if (!member) redirect("/sign-in");
  if (member.status === "active" && member.permission) redirect("/");

  const t = await getTranslations("Pending");
  const key = member.status === "active" ? "pending" : member.status;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
      <Card className="w-full max-w-sm">
        <CardContent className="flex flex-col items-center gap-4 text-center">
          <Image src="/logo.svg" alt="" width={72} height={72} priority />
          <h1 className="text-xl font-semibold">{t(`${key}.title`)}</h1>
          <p className="text-base">{t(`${key}.body`)}</p>
          <p className="text-sm text-muted-foreground">
            {t("signedInAs", { email: member.email })}
          </p>
          <form action={signOut} className="w-full">
            <SubmitButton variant="outline" className="w-full">
              {t("signOut")}
            </SubmitButton>
          </form>
        </CardContent>
      </Card>
      <LanguageToggle />
    </main>
  );
}
