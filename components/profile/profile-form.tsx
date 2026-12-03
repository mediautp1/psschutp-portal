"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { ActionResult } from "@/lib/db-errors";
import { compressImage } from "@/lib/image";
import {
  checkPhoto,
  profileFormSchema,
  type ProfileFormInput,
  type ProfileFormOutput,
} from "@/lib/validation/profile";

type Props = {
  mode: "onboarding" | "edit";
  defaults: Partial<ProfileFormInput>;
  /** Current photo (signed URL or Google picture), shown until a new one is picked. */
  photoSrc: string | null;
  /** Server action: receives FormData with "data" (JSON) and optional "photo". */
  action: (formData: FormData) => Promise<ActionResult>;
  /** Where to go after saving. */
  doneHref: string;
};

export function ProfileForm({ mode, defaults, photoSrc, action, doneHref }: Props) {
  const t = useTranslations("ProfileForm");
  const tv = useTranslations("Validation");
  const te = useTranslations("Errors");
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(photoSrc);
  const [compressing, setCompressing] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const form = useForm<ProfileFormInput, unknown, ProfileFormOutput>({
    resolver: zodResolver(profileFormSchema(mode === "onboarding")),
    defaultValues: {
      full_name: "",
      student_id: "",
      programme: "",
      year_of_study: "",
      phone: "",
      show_phone: true,
      emergency_name: "",
      emergency_phone: "",
      pdpa_consent: false,
      ...defaults,
    },
  });
  const { errors } = form.formState;
  const fullName = useWatch({ control: form.control, name: "full_name" });

  // Free the preview's memory when it changes or the form closes.
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onPickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoError(null);
    setCompressing(true);
    try {
      const small = await compressImage(file, 512);
      const problem = checkPhoto(small);
      if (problem) {
        setPhotoError(te(problem));
        return;
      }
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      setPhotoError(te("photoType"));
    } finally {
      setCompressing(false);
    }
  }

  function onSubmit(values: ProfileFormOutput) {
    if (mode === "onboarding" && !photo && !photoSrc) {
      setPhotoError(te("photoRequired"));
      return;
    }
    const fd = new FormData();
    fd.set("data", JSON.stringify(values));
    if (photo) fd.set("photo", photo);

    startSaving(async () => {
      const result = await action(fd);
      if (!result.ok) {
        toast.error(te(result.error));
        return;
      }
      toast.success(t("saved"));
      router.replace(doneHref);
      router.refresh();
    });
  }

  // Error text under a field, translated from the zod error key.
  const err = (key?: string) =>
    key ? (
      <p className="text-sm text-destructive" role="alert">
        {tv(key)}
      </p>
    ) : null;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6" noValidate>
      {/* Photo */}
      <div className="flex items-center gap-4">
        <MemberAvatar name={fullName || "?"} src={preview} className="size-20 text-xl" />
        <div className="flex flex-col gap-1">
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            className="sr-only"
            id="photo"
            onChange={(e) => onPickPhoto(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => fileInput.current?.click()}
            disabled={compressing}
          >
            {compressing ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Camera aria-hidden />
            )}
            {preview ? t("changePhoto") : t("addPhoto")}
          </Button>
          <p className="text-sm text-muted-foreground">{t("photoHint")}</p>
          {photoError ? (
            <p className="text-sm text-destructive" role="alert">
              {photoError}
            </p>
          ) : null}
        </div>
      </div>

      <Field id="full_name" label={t("fullName")}>
        <Input
          id="full_name"
          autoComplete="name"
          {...form.register("full_name")}
          aria-invalid={!!errors.full_name}
        />
        {err(errors.full_name?.message)}
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="student_id" label={t("studentId")}>
          <Input
            id="student_id"
            autoCapitalize="characters"
            {...form.register("student_id")}
            aria-invalid={!!errors.student_id}
          />
          {err(errors.student_id?.message)}
        </Field>

        <Field id="year_of_study" label={t("yearOfStudy")}>
          <Controller
            control={form.control}
            name="year_of_study"
            render={({ field }) => (
              <Select value={field.value ? String(field.value) : ""} onValueChange={field.onChange}>
                <SelectTrigger
                  id="year_of_study"
                  className="w-full"
                  aria-invalid={!!errors.year_of_study}
                >
                  <SelectValue placeholder={t("choose")} />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6].map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {t("year", { year: y })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {err(errors.year_of_study?.message)}
        </Field>
      </div>

      <Field id="programme" label={t("programme")} hint={t("programmeHint")}>
        <Input id="programme" {...form.register("programme")} aria-invalid={!!errors.programme} />
        {err(errors.programme?.message)}
      </Field>

      <Field id="phone" label={t("phone")}>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="012-345 6789"
          {...form.register("phone")}
          aria-invalid={!!errors.phone}
        />
        {err(errors.phone?.message)}
      </Field>

      <Controller
        control={form.control}
        name="show_phone"
        render={({ field }) => (
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <Label htmlFor="show_phone">{t("showPhone")}</Label>
              <p className="text-sm text-muted-foreground">{t("showPhoneHint")}</p>
            </div>
            <Switch id="show_phone" checked={field.value} onCheckedChange={field.onChange} />
          </div>
        )}
      />

      <fieldset className="flex flex-col gap-4 rounded-xl border p-4">
        <legend className="px-1 text-sm font-semibold">{t("emergency")}</legend>
        <Field id="emergency_name" label={t("emergencyName")}>
          <Input
            id="emergency_name"
            {...form.register("emergency_name")}
            aria-invalid={!!errors.emergency_name}
          />
          {err(errors.emergency_name?.message)}
        </Field>
        <Field id="emergency_phone" label={t("emergencyPhone")}>
          <Input
            id="emergency_phone"
            type="tel"
            inputMode="tel"
            placeholder="012-345 6789"
            {...form.register("emergency_phone")}
            aria-invalid={!!errors.emergency_phone}
          />
          {err(errors.emergency_phone?.message)}
        </Field>
      </fieldset>

      {mode === "onboarding" ? (
        <div className="flex flex-col gap-3 rounded-xl border bg-muted/40 p-4">
          <h2 className="text-base font-semibold">{t("pdpaTitle")}</h2>
          <p className="text-sm">{t("pdpaBody")}</p>
          <ul className="list-disc pl-5 text-sm text-muted-foreground">
            <li>{t("pdpaWhat")}</li>
            <li>{t("pdpaWho")}</li>
            <li>{t("pdpaRights")}</li>
          </ul>
          <Controller
            control={form.control}
            name="pdpa_consent"
            render={({ field }) => (
              <div className="flex items-start gap-3">
                <Checkbox
                  id="pdpa_consent"
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                  aria-invalid={!!errors.pdpa_consent}
                  className="mt-0.5"
                />
                <Label htmlFor="pdpa_consent" className="leading-snug font-normal">
                  {t("pdpaAgree")}
                </Label>
              </div>
            )}
          />
          {err(errors.pdpa_consent?.message)}
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={saving || compressing}>
        {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {mode === "onboarding" ? t("finish") : t("save")}
      </Button>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
