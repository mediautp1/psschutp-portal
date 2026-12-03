import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { PageHeader } from "@/components/page-header";
import { Composer } from "@/components/posts/composer";
import { requireActiveMember } from "@/lib/auth";
import { atLeast } from "@/lib/permissions";
import { postablePrograms } from "@/lib/post-programs";
import { toMytLocalInput } from "@/lib/text";
import { createClient } from "@/lib/supabase/server";
import { deletePost, setPostHidden } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Composer");
  return { title: t("editTitle") };
}

export default async function EditPostPage({ params }: PageProps<"/admin/posts/[id]">) {
  const member = await requireActiveMember();
  const { id } = await params;
  const [t, supabase] = await Promise.all([getTranslations("Composer"), createClient()]);

  const [{ data: post }, { data: canEdit }] = await Promise.all([
    supabase
      .from("posts")
      .select("id, body, category, audience, program_id, pinned, status, publish_at, hidden")
      .eq("id", id)
      .maybeSingle(),
    supabase.rpc("can_edit_post", { p_post_id: id }),
  ]);
  if (!post || !canEdit) notFound();
  const programs = await postablePrograms(member.id, member.permission);

  const { data: media } = await supabase
    .from("post_media")
    .select("id, storage_path")
    .eq("post_id", id)
    .order("display_order");
  const { data: signed } = media?.length
    ? await supabase.storage.from("post-media").createSignedUrls(
        media.map((m) => m.storage_path),
        3600,
      )
    : { data: [] };
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  return (
    <div className="mx-auto w-full max-w-2xl">
      <PageHeader
        title={t("editTitle")}
        action={
          <div className="flex gap-2">
            <ActionButton
              action={setPostHidden.bind(null, post.id, !post.hidden)}
              success={post.hidden ? t("unhidden") : t("hidden")}
              variant="outline"
              size="icon"
              aria-label={post.hidden ? t("unhide") : t("hide")}
            >
              {post.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
            </ActionButton>
            <ActionButton
              action={deletePost.bind(null, post.id)}
              success={t("deleted")}
              variant="destructive"
              size="icon"
              aria-label={t("delete")}
              confirm={{ title: t("deleteTitle"), body: t("deleteBody"), label: t("delete") }}
            >
              <Trash2 aria-hidden />
            </ActionButton>
          </div>
        }
      />
      {post.hidden ? <p className="mb-4 text-sm text-warning">{t("isHidden")}</p> : null}
      <Composer
        initial={{
          id: post.id,
          body: post.body,
          category: post.category,
          audience: post.audience,
          programId: post.program_id,
          pinned: post.pinned,
          status: post.status,
          publishAtLocal: toMytLocalInput(post.publish_at),
          photos: (media ?? []).flatMap((m) => {
            const url = urlByPath.get(m.storage_path);
            return url ? [{ id: m.id, url }] : [];
          }),
        }}
        programs={programs}
        canPostToAll={atLeast(member.permission, "exco")}
      />
    </div>
  );
}
