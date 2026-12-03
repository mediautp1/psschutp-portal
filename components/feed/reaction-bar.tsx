"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { setReaction } from "@/app/(app)/posts/actions";
import { cn } from "@/lib/utils";

type Reaction = "like" | "love" | "salute" | "fire";
const EMOJI: Record<Reaction, string> = { like: "👍", love: "❤️", salute: "🫡", fire: "🔥" };
const ORDER: Reaction[] = ["like", "love", "salute", "fire"];

// One reaction per member; tap another to change it, tap yours again to remove.
export function ReactionBar({
  postId,
  counts,
  mine,
  commentCount,
  canReact,
}: {
  postId: string;
  counts: Record<Reaction, number>;
  mine: Reaction | null;
  commentCount: number;
  canReact: boolean;
}) {
  const t = useTranslations("Feed");
  const te = useTranslations("Errors");
  const [state, setState] = useState({ counts, mine });
  const [, start] = useTransition();

  const choose = (type: Reaction) => {
    const previous = state;
    const next = state.mine === type ? null : type;
    const c = { ...state.counts };
    if (state.mine) c[state.mine]--;
    if (next) c[next]++;
    setState({ counts: c, mine: next });
    start(async () => {
      const result = await setReaction(postId, next);
      if (!result.ok) {
        setState(previous);
        toast.error(te(result.error));
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      {ORDER.map((type) => (
        <button
          key={type}
          type="button"
          disabled={!canReact}
          onClick={() => choose(type)}
          aria-pressed={state.mine === type}
          aria-label={t(`reaction.${type}`)}
          className={cn(
            "flex h-11 min-w-11 items-center justify-center gap-1 rounded-full border px-3 text-sm disabled:opacity-60",
            state.mine === type
              ? "border-primary bg-primary/10 font-semibold text-primary"
              : "hover:bg-muted",
          )}
        >
          <span aria-hidden>{EMOJI[type]}</span>
          {state.counts[type] > 0 ? state.counts[type] : null}
        </button>
      ))}
      <Link
        href={`/posts/${postId}#comments`}
        className="ml-auto flex h-11 items-center gap-2 rounded-full px-3 text-sm text-muted-foreground hover:bg-muted"
      >
        <MessageCircle className="size-5" aria-hidden />
        {t("comments", { count: commentCount })}
      </Link>
    </div>
  );
}
