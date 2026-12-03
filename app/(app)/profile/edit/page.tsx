import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { ProfileForm } from "@/components/profile/profile-form";
import { photoUrl } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { formatMyPhone } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";
import { updateProfile } from "../actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Profile");
  return { title: t("edit") };
}

export default async function EditProfilePage() {
  const member = await requireActiveMember();
  const t = await getTranslations("Profile");
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("profiles")
    .select(
      "full_name, student_id, programme, year_of_study, phone, show_phone, emergency_name, emergency_phone, photo_path, avatar_url",
    )
    .eq("id", member.id)
    .single();
  if (!p) return null;

  return (
    <div className="mx-auto w-full max-w-xl">
      <PageHeader title={t("edit")} />
      <ProfileForm
        mode="edit"
        defaults={{
          full_name: p.full_name,
          student_id: p.student_id ?? "",
          programme: p.programme ?? "",
          year_of_study: p.year_of_study ?? "",
          phone: p.phone ? formatMyPhone(p.phone) : "",
          show_phone: p.show_phone,
          emergency_name: p.emergency_name ?? "",
          emergency_phone: p.emergency_phone ? formatMyPhone(p.emergency_phone) : "",
        }}
        photoSrc={await photoUrl(p)}
        action={updateProfile}
        doneHref="/profile"
      />
    </div>
  );
}
