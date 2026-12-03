import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProfileForm } from "@/components/profile/profile-form";
import { photoUrl } from "@/lib/avatars";
import { getCurrentMember } from "@/lib/auth";
import { completeOnboarding } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Onboarding");
  return { title: t("title") };
}

// First visit after approval: the member completes their profile and gives PDPA consent.
export default async function OnboardingPage() {
  const member = await getCurrentMember();
  if (!member) redirect("/sign-in");
  if (member.status !== "active" || !member.permission) redirect("/pending");
  if (member.onboarded) redirect("/");

  const t = await getTranslations("Onboarding");
  const photoSrc = await photoUrl({ photo_path: member.photoPath, avatar_url: null });

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 p-4 py-8 sm:p-6">
      <div className="flex items-center gap-4">
        <Image src="/logo.svg" alt="" width={48} height={48} />
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("intro")}</p>
        </div>
      </div>
      <ProfileForm
        mode="onboarding"
        defaults={{ full_name: member.fullName }}
        photoSrc={photoSrc}
        action={completeOnboarding}
        doneHref="/"
      />
    </main>
  );
}
