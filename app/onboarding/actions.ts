"use server";

import { saveOwnProfile } from "@/lib/profile-save";

export async function completeOnboarding(formData: FormData) {
  return saveOwnProfile(formData, "onboarding");
}
