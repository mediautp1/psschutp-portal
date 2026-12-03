"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { Pencil, Pin, Users } from "lucide-react";
import { ImageGrid } from "@/components/feed/image-grid";
import { Markdown } from "@/components/feed/markdown";
import { ReactionBar } from "@/components/feed/reaction-bar";
import { MemberAvatar } from "@/components/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { FeedPost } from "@/lib/feed";

export function PostCard({ post, canReact }: { post: FeedPost; canReact: boolean }) {
  const t = useTranslations("Feed");
  const tc = useTranslations("PostCategory");
  const format = useFormatter();

  return (
    <Card>
      <CardContent className="flex flex-col gap-4">
        <header className="flex items-start gap-3">
          <MemberAvatar name={post.author?.name ?? "PSSCHUTP"} src={post.author?.photo} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-semibold">{post.author?.name ?? t("club")}</span>
            <span className="text-sm text-muted-foreground">
              <Link href={`/posts/${post.id}`} className="hover:underline">
                <time dateTime={post.publishedAt}>
                  {format.relativeTime(new Date(post.publishedAt))}
                </time>
              </Link>
            </span>
          </div>
          {post.canEdit ? (
            <Link
              href={`/admin/posts/${post.id}`}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              aria-label={t("edit")}
            >
              <Pencil className="size-5" aria-hidden />
            </Link>
          ) : null}
        </header>

        <div className="flex flex-wrap gap-2">
          {post.pinned ? (
            <Badge variant="outline" className="gap-1">
              <Pin aria-hidden />
              {t("pinned")}
            </Badge>
          ) : null}
          <Badge variant="secondary">{tc(post.category)}</Badge>
          {post.audience !== "all" ? (
            <Badge variant="outline" className="gap-1">
              <Users aria-hidden />
              {t(`audience.${post.audience}`)}
            </Badge>
          ) : null}
        </div>

        <Markdown>{post.body}</Markdown>
        <ImageGrid photos={post.media} />
        <ReactionBar
          postId={post.id}
          counts={post.reactions}
          mine={post.myReaction}
          commentCount={post.commentCount}
          canReact={canReact}
        />
      </CardContent>
    </Card>
  );
}
