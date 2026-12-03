"use server";

import { saveOwnProfile } from "@/lib/profile-save";

export async function updateProfile(formData: FormData) {
  return saveOwnProfile(formData, "edit");
}
