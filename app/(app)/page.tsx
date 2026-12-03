import Link from "next/link";
import { Megaphone, PenSquare } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { FeedList } from "@/components/feed/feed-list";
import { Button } from "@/components/ui/button";
import { requireActiveMember } from "@/lib/auth";
import { loadFeedPage } from "@/lib/feed";
import { atLeast } from "@/lib/permissions";

// Home: the announcement feed (pinned first, then newest).
export default async function HomePage() {
  const member = await requireActiveMember();
  const [t, format, feed] = await Promise.all([
    getTranslations("Home"),
    getFormatter(),
    loadFeedPage(),
  ]);
  const firstName = member.fullName.split(/\s+/)[0] ?? "";
  const canPost = atLeast(member.permission, "exco");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">{t("welcome", { name: firstName })}</h1>
          <p className="text-sm text-muted-foreground">
            {format.dateTime(new Date(), { dateStyle: "full" })}
          </p>
        </div>
        {canPost ? (
          <Button asChild>
            <Link href="/admin/posts/new">
              <PenSquare aria-hidden />
              <span className="sr-only sm:not-sr-only">{t("newPost")}</span>
            </Link>
          </Button>
        ) : null}
      </div>

      {feed.posts.length === 0 ? (
        <ComingSoon icon={Megaphone} title={t("feedTitle")} body={t("feedEmpty")} />
      ) : (
        <FeedList
          initial={feed.posts}
          cursor={feed.nextCursor}
          canReact={atLeast(member.permission, "member")}
        />
      )}
    </div>
  );
}
