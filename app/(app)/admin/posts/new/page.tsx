import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Composer } from "@/components/posts/composer";
import { redirect } from "next/navigation";
import { requireActiveMember } from "@/lib/auth";
import { atLeast } from "@/lib/permissions";
import { postablePrograms } from "@/lib/post-programs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Composer");
  return { title: t("newTitle") };
}

export default async function NewPostPage({ searchParams }: PageProps<"/admin/posts/new">) {
  const member = await requireActiveMember();
  const canPostToAll = atLeast(member.permission, "exco");
  const programs = await postablePrograms(member.id, member.permission);
  if (!canPostToAll && programs.length === 0) redirect("/");
  const { program } = await searchParams;
  const preset = typeof program === "string" ? programs.find((p) => p.id === program) : undefined;
  const t = await getTranslations("Composer");
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title={t("newTitle")} />
      <Composer
        initial={{
          body: "",
          category: "makluman",
          audience: preset || !canPostToAll ? "program" : "all",
          programId: preset?.id ?? programs[0]?.id ?? null,
          pinned: false,
          status: "draft",
          publishAtLocal: "",
          photos: [],
        }}
        programs={programs}
        canPostToAll={canPostToAll}
      />
    </div>
  );
}
