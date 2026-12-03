"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Eye,
  ImagePlus,
  Loader2,
  Pencil,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { savePost } from "@/app/(app)/admin/posts/actions";
import { Markdown } from "@/components/feed/markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { compressImage, imageSize } from "@/lib/image";
import { cn } from "@/lib/utils";

const CATEGORIES = ["makluman", "latihan", "program", "persembahan", "pencapaian"] as const;
const MAX_PHOTOS = 10;

type Photo =
  | { key: string; kind: "existing"; id: string; url: string }
  | {
      key: string;
      kind: "new";
      file: File | null;
      url: string | null;
      width: number;
      height: number;
      progress: number;
    };

export type ComposerInitial = {
  id?: string;
  body: string;
  category: (typeof CATEGORIES)[number];
  audience: "all" | "exco" | "program";
  programId: string | null;
  pinned: boolean;
  status: "draft" | "scheduled" | "published";
  /** "YYYY-MM-DDTHH:mm" in Malaysia time, for scheduled posts. */
  publishAtLocal: string;
  photos: { id: string; url: string }[];
};

/** "2026-12-24T21:30" typed in Malaysia time → ISO with +08:00. */
const mytToIso = (local: string) => `${local}:00+08:00`;

// Announcement composer: markdown text with preview, up to 10 photos
// (compressed in the browser, reorder, remove), category, audience, pin, and
// save as draft / schedule / publish.
export function Composer({
  initial,
  programs,
  canPostToAll,
}: {
  initial: ComposerInitial;
  /** Programs this person may post to (exco: all open ones; director: their own). */
  programs: { id: string; name: string }[];
  /** Exco and above may post to everyone / exco; a director only to their program. */
  canPostToAll: boolean;
}) {
  const t = useTranslations("Composer");
  const tc = useTranslations("PostCategory");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [body, setBody] = useState(initial.body);
  const [category, setCategory] = useState(initial.category);
  const [audience, setAudience] = useState(initial.audience);
  const [programId, setProgramId] = useState(initial.programId ?? programs[0]?.id ?? "");
  const [pinned, setPinned] = useState(initial.pinned);
  const [publishAt, setPublishAt] = useState(initial.publishAtLocal);
  const [preview, setPreview] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>(
    initial.photos.map((p) => ({ key: p.id, kind: "existing", id: p.id, url: p.url })),
  );
  const [saving, start] = useTransition();
  const fileInput = useRef<HTMLInputElement>(null);
  const compressing = photos.some((p) => p.kind === "new" && !p.file);

  async function addFiles(files: FileList | null) {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(files).slice(0, room);
    if (files.length > room) toast.error(te("tooManyPhotos"));

    for (const original of picked) {
      const key = crypto.randomUUID();
      setPhotos((p) => [
        ...p,
        { key, kind: "new", file: null, url: null, width: 0, height: 0, progress: 0 },
      ]);
      try {
        const file = await compressImage(original, 1600, (progress) =>
          setPhotos((p) =>
            p.map((x) => (x.key === key && x.kind === "new" ? { ...x, progress } : x)),
          ),
        );
        const { width, height } = await imageSize(file);
        const url = URL.createObjectURL(file);
        setPhotos((p) =>
          p.map((x) =>
            x.key === key ? { key, kind: "new", file, url, width, height, progress: 100 } : x,
          ),
        );
      } catch {
        setPhotos((p) => p.filter((x) => x.key !== key));
        toast.error(te("photoType"));
      }
    }
  }

  const move = (i: number, by: number) =>
    setPhotos((p) => {
      const next = [...p];
      const j = i + by;
      if (j < 0 || j >= next.length) return p;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const remove = (key: string) =>
    setPhotos((p) => {
      const gone = p.find((x) => x.key === key);
      if (gone?.kind === "new" && gone.url) URL.revokeObjectURL(gone.url);
      return p.filter((x) => x.key !== key);
    });

  function submit(action: "draft" | "publish" | "schedule") {
    if (!body.trim()) {
      toast.error(te("postEmpty"));
      return;
    }
    if (action === "schedule" && !publishAt) {
      toast.error(te("scheduleInPast"));
      return;
    }
    const fd = new FormData();
    let fileIndex = 0;
    const items = photos.map((p) => {
      if (p.kind === "existing") return { kind: "existing", id: p.id };
      fd.set(`photo_${fileIndex}`, p.file!);
      return { kind: "new", file: fileIndex++, width: p.width, height: p.height };
    });
    fd.set(
      "data",
      JSON.stringify({
        id: initial.id,
        body,
        category,
        audience,
        programId: audience === "program" ? programId : undefined,
        pinned,
        action,
        publishAt: action === "schedule" ? mytToIso(publishAt) : undefined,
        photos: items,
      }),
    );

    start(async () => {
      const result = await savePost(fd);
      if (!result.ok) {
        toast.error(te(result.error));
        return;
      }
      toast.success(t(`done.${action}`));
      router.push(action === "publish" ? "/" : "/admin/posts");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Text with preview */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="body">{t("text")}</Label>
          <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((v) => !v)}>
            {preview ? <Pencil aria-hidden /> : <Eye aria-hidden />}
            {preview ? t("write") : t("preview")}
          </Button>
        </div>
        {preview ? (
          <div className="min-h-40 rounded-lg border p-3">
            <Markdown>{body || t("nothing")}</Markdown>
          </div>
        ) : (
          <Textarea
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={5000}
            rows={8}
            placeholder={t("placeholder")}
          />
        )}
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>{t("markdownHint")}</span>
          <span>{body.length}/5000</span>
        </p>
      </div>

      {/* Photos */}
      <div className="flex flex-col gap-2">
        <Label>{t("photos", { count: photos.length, max: MAX_PHOTOS })}</Label>
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((p, i) => (
            <li
              key={p.key}
              className="relative aspect-square overflow-hidden rounded-lg border bg-muted"
            >
              {p.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.url} alt="" className="size-full object-cover" />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                  {p.kind === "new" ? `${Math.round(p.progress)}%` : null}
                </div>
              )}
              <button
                type="button"
                onClick={() => remove(p.key)}
                className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
                aria-label={t("removePhoto", { n: i + 1 })}
              >
                <X className="size-4" aria-hidden />
              </button>
              <div className="absolute inset-x-1 bottom-1 flex justify-between">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  className="flex size-8 items-center justify-center rounded-full bg-black/60 text-white disabled:invisible"
                  aria-label={t("moveLeft", { n: i + 1 })}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === photos.length - 1}
                  className="flex size-8 items-center justify-center rounded-full bg-black/60 text-white disabled:invisible"
                  aria-label={t("moveRight", { n: i + 1 })}
                >
                  <ArrowRight className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <li>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted"
              >
                <ImagePlus className="size-6" aria-hidden />
                {t("addPhotos")}
              </button>
            </li>
          ) : null}
        </ul>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="text-xs text-muted-foreground">{t("photoHint")}</p>
      </div>

      {/* Settings */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">{t("category")}</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
            <SelectTrigger id="category" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {tc(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="audience">{t("audience")}</Label>
          <Select value={audience} onValueChange={(v) => setAudience(v as typeof audience)}>
            <SelectTrigger id="audience" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {canPostToAll ? (
                <>
                  <SelectItem value="all">{t("audienceAll")}</SelectItem>
                  <SelectItem value="exco">{t("audienceExco")}</SelectItem>
                </>
              ) : null}
              {programs.length ? (
                <SelectItem value="program">{t("audienceProgram")}</SelectItem>
              ) : null}
            </SelectContent>
          </Select>
        </div>
      </div>

      {audience === "program" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="program">{t("program")}</Label>
          <Select value={programId} onValueChange={setProgramId}>
            <SelectTrigger id="program" className="w-full">
              <SelectValue placeholder={t("chooseProgram")} />
            </SelectTrigger>
            <SelectContent>
              {programs.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Label htmlFor="pinned">{t("pin")}</Label>
          <p className="text-sm text-muted-foreground">{t("pinHint")}</p>
        </div>
        <Switch id="pinned" checked={pinned} onCheckedChange={setPinned} />
      </div>

      {initial.status !== "published" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="publish_at">{t("schedule")}</Label>
          <Input
            id="publish_at"
            type="datetime-local"
            value={publishAt}
            onChange={(e) => setPublishAt(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t("scheduleHint")}</p>
        </div>
      ) : null}

      {/* Actions: one primary */}
      <div className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end")}>
        {initial.status !== "published" ? (
          <Button
            variant="outline"
            onClick={() => submit("draft")}
            disabled={saving || compressing}
          >
            {t("saveDraft")}
          </Button>
        ) : null}
        {initial.status !== "published" && publishAt ? (
          <Button
            variant="outline"
            onClick={() => submit("schedule")}
            disabled={saving || compressing}
          >
            <CalendarClock aria-hidden />
            {t("scheduleButton")}
          </Button>
        ) : null}
        <Button onClick={() => submit("publish")} disabled={saving || compressing}>
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
          {initial.status === "published" ? t("saveChanges") : t("publish")}
        </Button>
      </div>
    </div>
  );
}
