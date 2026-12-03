import { z } from "zod";
import { normalizeMyPhone } from "@/lib/phone";

// Error messages are keys under "Validation" in messages/*.json, so the form can
// show them in the member's language.

const phone = z
  .string()
  .trim()
  .min(1, { error: "required" })
  .refine((v) => normalizeMyPhone(v) !== null, { error: "phone" });

/** Fields a member fills in during onboarding and can edit later on their profile. */
export const profileSchema = z.object({
  full_name: z.string().trim().min(2, { error: "required" }).max(120, { error: "tooLong" }),
  student_id: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{3,20}$/, { error: "studentId" }),
  programme: z.string().trim().min(2, { error: "required" }).max(120, { error: "tooLong" }),
  year_of_study: z.coerce.number().int().min(1, { error: "year" }).max(6, { error: "year" }),
  phone,
  show_phone: z.boolean(),
  emergency_name: z.string().trim().min(2, { error: "required" }).max(120, { error: "tooLong" }),
  emergency_phone: phone,
});

/**
 * The form used for onboarding and for "Edit profile". Onboarding requires the
 * PDPA consent tick; editing doesn't show it.
 */
export function profileFormSchema(requireConsent: boolean) {
  return profileSchema
    .extend({ pdpa_consent: z.boolean() })
    .refine((v) => !requireConsent || v.pdpa_consent, { path: ["pdpa_consent"], error: "consent" });
}

export type ProfileFormInput = z.input<ReturnType<typeof profileFormSchema>>;
export type ProfileFormOutput = z.output<ReturnType<typeof profileFormSchema>>;

// Profile photos: compressed in the browser to WebP before upload, but checked
// again on the server because the browser can't be trusted.
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export function checkPhoto(file: File): "photoType" | "photoSize" | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(file.type)) return "photoType";
  if (file.size > PHOTO_MAX_BYTES) return "photoSize";
  return null;
}
