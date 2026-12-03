import "server-only";
import { revalidatePath } from "next/cache";
import { getCurrentMember } from "@/lib/auth";
import { normalizeMyPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { checkPhoto, profileFormSchema } from "@/lib/validation/profile";
import type { ActionResult } from "@/lib/db-errors";

/**
 * Saves the member's own profile (onboarding or edit). The form sends:
 *   data  = JSON of the fields (validated again here; the browser can't be trusted)
 *   photo = optional compressed image file
 * Row-Level Security limits the update to the member's own row and allowed columns.
 */
export async function saveOwnProfile(
  formData: FormData,
  mode: "onboarding" | "edit",
): Promise<ActionResult> {
  const member = await getCurrentMember();
  if (!member || member.status !== "active") return { ok: false, error: "notAllowed" };
  if (mode === "edit" && !member.onboarded) return { ok: false, error: "notAllowed" };

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("data") ?? ""));
  } catch {
    return { ok: false, error: "invalid" };
  }
  const parsed = profileFormSchema(mode === "onboarding").safeParse(raw);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const v = parsed.data;

  const photo = formData.get("photo");
  const hasNewPhoto = photo instanceof File && photo.size > 0;
  if (mode === "onboarding" && !hasNewPhoto && !member.photoPath) {
    return { ok: false, error: "photoRequired" };
  }

  const supabase = await createClient();

  // Upload the new photo into the member's own folder: avatars/<user id>/<time>.webp
  let newPhotoPath: string | null = null;
  if (hasNewPhoto) {
    const problem = checkPhoto(photo);
    if (problem) return { ok: false, error: problem };
    const ext = photo.type === "image/webp" ? "webp" : photo.type === "image/png" ? "png" : "jpg";
    newPhotoPath = `${member.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("avatars")
      .upload(newPhotoPath, photo, { contentType: photo.type, upsert: false });
    if (error) return { ok: false, error: "photoUpload" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: v.full_name,
      student_id: v.student_id.toUpperCase(),
      programme: v.programme,
      year_of_study: v.year_of_study,
      phone: normalizeMyPhone(v.phone),
      show_phone: v.show_phone,
      emergency_name: v.emergency_name,
      emergency_phone: normalizeMyPhone(v.emergency_phone),
      ...(newPhotoPath ? { photo_path: newPhotoPath } : {}),
      ...(mode === "onboarding" ? { pdpa_consent_at: new Date().toISOString() } : {}),
    })
    .eq("id", member.id);

  if (error) {
    // Don't leave an orphan file behind if the profile didn't save.
    if (newPhotoPath) await supabase.storage.from("avatars").remove([newPhotoPath]);
    return { ok: false, error: error.code === "23505" ? "studentIdTaken" : "failed" };
  }

  // The old photo is no longer used: delete it to save storage.
  if (newPhotoPath && member.photoPath) {
    await supabase.storage.from("avatars").remove([member.photoPath]);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
