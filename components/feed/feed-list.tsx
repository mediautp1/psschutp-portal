"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { loadMorePosts } from "@/app/(app)/posts/actions";
import { PostCard } from "@/components/feed/post-card";
import { Button } from "@/components/ui/button";
import type { FeedPost } from "@/lib/feed";

// Infinite scroll: the first page is rendered on the server; more pages (20 at a
// time) load when the bottom comes into view, or with the button.
export function FeedList({
  initial,
  cursor,
  canReact,
}: {
  initial: FeedPost[];
  cursor: string | null;
  canReact: boolean;
}) {
  const t = useTranslations("Feed");
  const [posts, setPosts] = useState(initial);
  const [next, setNext] = useState(cursor);
  const [pending, start] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);

  // A fresh server render (e.g. after publishing) replaces the list. Adjusting
  // state during render is React's recommended way to reset on new props.
  const [shown, setShown] = useState(initial);
  if (shown !== initial) {
    setShown(initial);
    setPosts(initial);
    setNext(cursor);
  }

  const more = () => {
    if (!next || pending) return;
    start(async () => {
      const page = await loadMorePosts(next);
      setPosts((p) => [...p, ...page.posts.filter((x) => !p.some((y) => y.id === x.id))]);
      setNext(page.nextCursor);
    });
  };

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !next) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && more(), {
      rootMargin: "600px",
    });
    io.observe(el);
    return () => io.disconnect();
  });

  return (
    <div className="flex flex-col gap-4">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} canReact={canReact} />
      ))}
      <div ref={sentinel} />
      {next ? (
        <Button variant="outline" onClick={more} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {t("loadMore")}
        </Button>
      ) : posts.length > 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">{t("end")}</p>
      ) : null}
    </div>
  );
}
