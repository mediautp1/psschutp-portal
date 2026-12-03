"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  addPerformancePhotos,
  removePerformancePhoto,
} from "@/app/(app)/admin/performances/actions";
import { compressImage, imageSize } from "@/lib/image";

// Performance photos: pick several, they're shrunk in the browser and uploaded.
export function PhotosManager({
  performanceId,
  photos,
}: {
  performanceId: string;
  photos: { id: string; url: string }[];
}) {
  const t = useTranslations("Performances");
  const te = useTranslations("Errors");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const fd = new FormData();
      const sizes = [];
      for (const [i, original] of Array.from(files).slice(0, 10).entries()) {
        const file = await compressImage(original);
        sizes.push(await imageSize(file));
        fd.set(`photo_${i}`, file);
      }
      fd.set("sizes", JSON.stringify(sizes));
      const r = await addPerformancePhotos(performanceId, fd);
      if (!r.ok) toast.error(te(r.error));
      router.refresh();
    } catch {
      toast.error(te("photoType"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
      {photos.map((p, i) => (
        <li
          key={p.id}
          className="relative aspect-square overflow-hidden rounded-lg border bg-muted"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.url} alt="" className="size-full object-cover" />
          <button
            type="button"
            onClick={() =>
              start(async () => {
                const r = await removePerformancePhoto(performanceId, p.id);
                if (!r.ok) toast.error(te(r.error));
                router.refresh();
              })
            }
            className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
            aria-label={t("removePhoto", { n: i + 1 })}
          >
            <X className="size-4" aria-hidden />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted"
        >
          {busy ? (
            <Loader2 className="size-6 animate-spin" aria-hidden />
          ) : (
            <ImagePlus className="size-6" aria-hidden />
          )}
          {t("addPhotos")}
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            upload(e.target.files);
            e.target.value = "";
          }}
        />
      </li>
    </ul>
  );
}
