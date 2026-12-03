"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Photo = { id: string; url: string; width: number; height: number };

// Facebook-style grid: 1 photo full width, 2 side by side, 3 = one big + two,
// 4+ = 2×2 with "+N" on the last tile. Tap → full-screen viewer you can swipe.
export function ImageGrid({ photos }: { photos: Photo[] }) {
  const t = useTranslations("Feed");
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length === 0) return null;

  const shown = photos.slice(0, 4);
  const extra = photos.length - shown.length;

  const tile = (p: Photo, i: number, className: string) => (
    <button
      key={p.id}
      type="button"
      onClick={() => setOpen(i)}
      className={cn("relative overflow-hidden bg-muted", className)}
      aria-label={t("openPhoto", { n: i + 1, total: photos.length })}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- signed URLs, already compressed WebP */}
      <img
        src={p.url}
        alt=""
        width={p.width}
        height={p.height}
        loading="lazy"
        className="size-full object-cover"
      />
      {i === 3 && extra > 0 ? (
        <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-2xl font-semibold text-white">
          +{extra}
        </span>
      ) : null}
    </button>
  );

  return (
    <>
      {photos.length === 1 ? (
        <div className="overflow-hidden rounded-lg">
          {tile(photos[0], 0, "block max-h-[32rem] w-full [&_img]:h-auto [&_img]:max-h-[32rem]")}
        </div>
      ) : photos.length === 2 ? (
        <div className="grid aspect-[2/1] grid-cols-2 gap-1 overflow-hidden rounded-lg">
          {shown.map((p, i) => tile(p, i, "h-full"))}
        </div>
      ) : photos.length === 3 ? (
        <div className="grid aspect-square grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-lg">
          {tile(shown[0], 0, "row-span-2 h-full")}
          {tile(shown[1], 1, "h-full")}
          {tile(shown[2], 2, "h-full")}
        </div>
      ) : (
        <div className="grid aspect-square grid-cols-2 grid-rows-2 gap-1 overflow-hidden rounded-lg">
          {shown.map((p, i) => tile(p, i, "h-full"))}
        </div>
      )}

      <PhotoViewer photos={photos} index={open} onClose={() => setOpen(null)} />
    </>
  );
}

function PhotoViewer({
  photos,
  index,
  onClose,
}: {
  photos: Photo[];
  index: number | null;
  onClose: () => void;
}) {
  const t = useTranslations("Feed");
  const strip = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(index ?? 0);

  // Opening on another photo: show its number straight away (set during render,
  // React's recommended way to react to a prop change)...
  const [openedAt, setOpenedAt] = useState(index);
  if (openedAt !== index) {
    setOpenedAt(index);
    if (index !== null) setCurrent(index);
  }
  // ...and scroll the strip to it.
  useEffect(() => {
    if (index === null) return;
    requestAnimationFrame(() => {
      const el = strip.current;
      if (el) el.scrollTo({ left: index * el.clientWidth, behavior: "instant" as ScrollBehavior });
    });
  }, [index]);

  const go = (i: number) => {
    const el = strip.current;
    if (!el) return;
    const next = Math.max(0, Math.min(photos.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <Dialog open={index !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="h-[100dvh] max-h-none w-screen max-w-none rounded-none border-0 bg-black p-0 sm:max-w-none"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(current + 1);
          if (e.key === "ArrowLeft") go(current - 1);
        }}
      >
        <DialogTitle className="sr-only">
          {t("photoOf", { n: current + 1, total: photos.length })}
        </DialogTitle>
        {/* Swipe: native horizontal scroll with snap points. */}
        <div
          ref={strip}
          className="flex h-full snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-contain"
          onScroll={(e) => {
            const el = e.currentTarget;
            setCurrent(Math.round(el.scrollLeft / el.clientWidth));
          }}
        >
          {photos.map((p) => (
            <div
              key={p.id}
              className="flex h-full w-full shrink-0 snap-center items-center justify-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt=""
                width={p.width}
                height={p.height}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 flex size-11 items-center justify-center rounded-full bg-black/60 text-white"
          aria-label={t("closePhoto")}
        >
          <X className="size-6" aria-hidden />
        </button>
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(current - 1)}
              disabled={current === 0}
              className="absolute top-1/2 left-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-30 sm:flex"
              aria-label={t("previous")}
            >
              <ChevronLeft className="size-6" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => go(current + 1)}
              disabled={current === photos.length - 1}
              className="absolute top-1/2 right-2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white disabled:opacity-30 sm:flex"
              aria-label={t("next")}
            >
              <ChevronRight className="size-6" aria-hidden />
            </button>
            <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">
              {current + 1} / {photos.length}
            </p>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
