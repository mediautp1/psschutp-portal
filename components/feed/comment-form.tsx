"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { addComment } from "@/app/(app)/posts/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function CommentForm({ postId }: { postId: string }) {
  const t = useTranslations("Feed");
  const te = useTranslations("Errors");
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [length, setLength] = useState(0);
  const [pending, start] = useTransition();

  return (
    <form
      ref={form}
      className="flex flex-col gap-2"
      action={(fd) =>
        start(async () => {
          const result = await addComment(postId, fd);
          if (result.ok) {
            form.current?.reset();
            setLength(0);
            router.refresh();
          } else {
            toast.error(te(result.error));
          }
        })
      }
    >
      <label htmlFor="comment" className="sr-only">
        {t("writeComment")}
      </label>
      <Textarea
        id="comment"
        name="body"
        required
        maxLength={1000}
        rows={2}
        placeholder={t("writeComment")}
        onChange={(e) => setLength(e.target.value.length)}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{length}/1000</span>
        <Button type="submit" disabled={pending || length === 0}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
          {t("send")}
        </Button>
      </div>
    </form>
  );
}
