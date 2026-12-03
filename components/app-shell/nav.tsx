"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Award,
  CalendarCheck,
  House,
  type LucideIcon,
  Shield,
  User,
  Users,
  UserCog,
  CalendarRange,
  CalendarClock,
  Megaphone,
} from "lucide-react";
import { can, type PermissionLevel } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type Item = { href: string; key: string; icon: LucideIcon };
type AdminItem = Item & { allowed: (p: PermissionLevel | null) => boolean };

// The five main tabs (CLAUDE.md § 9). Labels live in messages/*.json under "Nav".
const MAIN: Item[] = [
  { href: "/", key: "home", icon: House },
  { href: "/attendance", key: "attendance", icon: CalendarCheck },
  { href: "/points", key: "points", icon: Award },
  { href: "/club", key: "club", icon: Users },
  { href: "/profile", key: "profile", icon: User },
];

// Admin pages, each shown only to those who can use it (the pages check again,
// and the database enforces it). Later phases add programs, approvals, etc.
const ADMIN: AdminItem[] = [
  { href: "/admin/posts", key: "posts", icon: Megaphone, allowed: can.post },
  { href: "/admin/sessions", key: "sessions", icon: CalendarClock, allowed: can.runSessions },
  { href: "/admin/members", key: "members", icon: UserCog, allowed: can.manageMembers },
  { href: "/admin/titles", key: "titles", icon: Shield, allowed: can.manageTitles },
  { href: "/admin/terms", key: "terms", icon: CalendarRange, allowed: can.manageTerms },
];

export function adminItems(permission: PermissionLevel | null) {
  return ADMIN.filter((item) => item.allowed(permission));
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Fixed bottom tab bar, phones and tablets only (hidden from 1024 px). */
export function BottomNav() {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  return (
    <nav
      aria-label={t("main")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {MAIN.map(({ href, key, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs",
                  active ? "font-semibold text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Left sidebar links, desktop only. */
export function SidebarNav({ permission }: { permission: PermissionLevel | null }) {
  const pathname = usePathname();
  const t = useTranslations("Nav");

  const link = ({ href, key, icon: Icon }: Item) => {
    const active = isActive(pathname, href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex h-11 items-center gap-3 rounded-lg px-3 text-sm",
            active ? "bg-primary/10 font-semibold text-primary" : "text-foreground hover:bg-muted",
          )}
        >
          <Icon className="size-5" aria-hidden />
          {t(key)}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label={t("main")} className="flex flex-col gap-6">
      <ul className="flex flex-col gap-1">{MAIN.map(link)}</ul>
      {adminItems(permission).length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("admin")}
          </p>
          <ul className="flex flex-col gap-1">{adminItems(permission).map(link)}</ul>
        </div>
      ) : null}
    </nav>
  );
}

/** Admin links as a list of cards (used on the profile page for phone users). */
export function AdminLinks({ permission }: { permission: PermissionLevel | null }) {
  const t = useTranslations("Nav");
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {adminItems(permission).map(({ href, key, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            className="flex h-12 items-center gap-3 rounded-lg border bg-card px-3 text-sm hover:bg-muted"
          >
            <Icon className="size-5 text-primary" aria-hidden />
            {t(key)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
