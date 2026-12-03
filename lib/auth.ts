import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { atLeast, type MemberStatus, type PermissionLevel } from "@/lib/permissions";

export type CurrentMember = {
  id: string;
  email: string;
  fullName: string;
  status: MemberStatus;
  /** Effective permission from the database (null unless active). */
  permission: PermissionLevel | null;
  onboarded: boolean;
  locale: "ms" | "en";
  photoPath: string | null;
  avatarUrl: string | null;
};

/**
 * The signed-in member, or null when signed out. Cached per request, so the
 * layout and the page can both call it and the database is queried once.
 */
export const getCurrentMember = cache(async (): Promise<CurrentMember | null> => {
  const supabase = await createClient();

  // getClaims() verifies the session token; never trust getSession() on the server.
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;

  const [{ data: profile }, { data: permission }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, status, pdpa_consent_at, locale, photo_path, avatar_url")
      .eq("id", userId)
      .single(),
    supabase.rpc("current_permission"),
  ]);
  if (!profile) return null;

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    status: profile.status,
    permission: permission ?? null,
    onboarded: profile.pdpa_consent_at !== null,
    locale: profile.locale === "en" ? "en" : "ms",
    photoPath: profile.photo_path,
    avatarUrl: profile.avatar_url,
  };
});

/**
 * For every page inside the signed-in app. Sends people to the right place:
 * signed out → /sign-in, not active → /pending, profile incomplete → /onboarding.
 */
export async function requireActiveMember(): Promise<
  CurrentMember & { permission: PermissionLevel }
> {
  const member = await getCurrentMember();
  if (!member) redirect("/sign-in");
  if (member.status !== "active" || !member.permission) redirect("/pending");
  if (!member.onboarded) redirect("/onboarding");
  return member as CurrentMember & { permission: PermissionLevel };
}

/** Like requireActiveMember, and also needs at least `min` level (else back home). */
export async function requirePermission(min: PermissionLevel) {
  const member = await requireActiveMember();
  if (!atLeast(member.permission, min)) redirect("/");
  return member;
}
