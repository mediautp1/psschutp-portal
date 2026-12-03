import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckInScanner } from "@/components/attendance/check-in-scanner";
import { PageHeader } from "@/components/page-header";
import { requireActiveMember } from "@/lib/auth";
import { extractPayload } from "@/lib/qr";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Attendance");
  return { title: t("scan") };
}

// Opened from the Attendance tab, or directly by a phone camera reading the QR
// link (?c=<payload>), in which case the check-in happens straight away.
export default async function ScanPage({ searchParams }: PageProps<"/attendance/scan">) {
  await requireActiveMember();
  const t = await getTranslations("Attendance");
  const { c } = await searchParams;
  const initialPayload = typeof c === "string" ? extractPayload(c) : null;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <PageHeader title={t("scan")} description={t("scanHint")} />
      <CheckInScanner initialPayload={initialPayload} />
    </div>
  );
}
