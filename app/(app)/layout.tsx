import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BottomNav, SidebarNav } from "@/components/app-shell/nav";
import { MemberAvatar } from "@/components/member-avatar";
import { photoUrl } from "@/lib/avatars";
import { requireActiveMember } from "@/lib/auth";
import { directsOpenProgram } from "@/lib/programs";

// Layout for every signed-in page: sidebar on desktop, bottom tabs on phones.
// requireActiveMember() sends signed-out, pending and not-yet-onboarded users away.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const member = await requireActiveMember();
  const t = await getTranslations();
  const [photo, isDirector] = await Promise.all([
    photoUrl({ photo_path: member.photoPath, avatar_url: member.avatarUrl }),
    directsOpenProgram(member.id),
  ]);

  return (
    <div className="flex min-h-full flex-1">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3"
      >
        {t("Nav.skip")}
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-8 border-r bg-card p-4 lg:flex">
        <Link href="/" className="flex items-center gap-3 px-2">
          <Image src="/logo.svg" alt="" width={36} height={36} />
          <span className="font-semibold">{t("Common.clubShort")}</span>
        </Link>
        <SidebarNav permission={member.permission} isDirector={isDirector} />
        <Link
          href="/profile"
          className="mt-auto flex items-center gap-3 rounded-lg p-2 hover:bg-muted"
        >
          <MemberAvatar name={member.fullName} src={photo} className="size-9" />
          <span className="min-w-0 truncate text-sm">{member.fullName}</span>
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Phone top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur lg:hidden">
          <Image src="/logo.svg" alt="" width={28} height={28} />
          <span className="font-semibold">{t("Common.clubShort")}</span>
        </header>

        <main id="main" className="mx-auto w-full max-w-3xl flex-1 p-4 pb-24 sm:p-6 lg:pb-6">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
