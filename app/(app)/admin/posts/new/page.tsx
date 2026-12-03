import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { Composer } from "@/components/posts/composer";
import { requirePermission } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Composer");
  return { title: t("newTitle") };
}

export default async function NewPostPage() {
  await requirePermission("exco");
  const t = await getTranslations("Composer");
  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader title={t("newTitle")} />
      <Composer
        initial={{
          body: "",
          category: "makluman",
          audience: "all",
          pinned: false,
          status: "draft",
          publishAtLocal: "",
          photos: [],
        }}
      />
    </div>
  );
}
