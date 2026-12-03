import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { CommentForm } from "@/components/feed/comment-form";
import { PostCard } from "@/components/feed/post-card";
import { MemberAvatar } from "@/components/member-avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { photoUrls } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { loadPost } from "@/lib/feed";
import { atLeast } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { setCommentHidden } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Feed");
  return { title: t("post") };
}

export default async function PostPage({ params }: PageProps<"/posts/[id]">) {
  const member = await requireActiveMember();
  const { id } = await params;
  const post = await loadPost(id);
  if (!post) notFound();

  const [t, format, supabase] = await Promise.all([
    getTranslations("Feed"),
    getFormatter(),
    createClient(),
  ]);
  const { data: comments } = await supabase
    .from("post_comments")
    .select("id, profile_id, body, hidden, created_at")
    .eq("post_id", id)
    .order("created_at");
  const writerIds = [...new Set((comments ?? []).map((c) => c.profile_id))];
  const { data: writers } = writerIds.length
    ? await supabase.rpc("member_cards", { p_ids: writerIds })
    : { data: [] };
  const photos = await photoUrls(writers ?? []);
  const writerById = new Map(
    (writers ?? []).map((w) => [w.id, { name: w.full_name, photo: photos.get(w) ?? null }]),
  );

  const isExco = atLeast(member.permission, "exco");
  const canModerate = (writerId: string) =>
    writerId === member.id || isExco || post.author?.id === member.id;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/"
        className="flex h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("back")}
      </Link>

      <PostCard post={post} canReact={atLeast(member.permission, "member")} />

      <Card id="comments">
        <CardHeader>
          <CardTitle>
            {t("comments", { count: (comments ?? []).filter((c) => !c.hidden).length })}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {(comments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noComments")}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {(comments ?? []).map((c) => {
                const writer = writerById.get(c.profile_id);
                return (
                  <li key={c.id} className={c.hidden ? "flex gap-3 opacity-60" : "flex gap-3"}>
                    <MemberAvatar
                      name={writer?.name ?? "?"}
                      src={writer?.photo}
                      className="size-9"
                    />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex items-baseline gap-2">
                        <span className="truncate text-sm font-semibold">
                          {writer?.name ?? t("member")}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format.relativeTime(new Date(c.created_at))}
                        </span>
                      </div>
                      <p className="text-base break-words whitespace-pre-line">{c.body}</p>
                      {c.hidden ? (
                        <span className="text-xs text-muted-foreground">{t("hiddenComment")}</span>
                      ) : null}
                    </div>
                    {canModerate(c.profile_id) ? (
                      <ActionButton
                        action={setCommentHidden.bind(null, c.id, post.id, !c.hidden)}
                        success={c.hidden ? t("commentShown") : t("commentHidden")}
                        variant="ghost"
                        size="icon"
                        aria-label={c.hidden ? t("showComment") : t("hideComment")}
                      >
                        {c.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
                      </ActionButton>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          {atLeast(member.permission, "member") ? <CommentForm postId={post.id} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
