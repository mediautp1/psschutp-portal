"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, UserPlus } from "lucide-react";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export type PickerMember = { id: string; name: string; detail?: string; photo?: string | null };

// Searchable list of members in a dialog; calls onPick with the chosen member.
export function MemberPicker({
  members,
  exclude = [],
  onPick,
  label,
  disabled,
}: {
  members: PickerMember[];
  exclude?: string[];
  onPick: (member: PickerMember) => void;
  label: string;
  disabled?: boolean;
}) {
  const t = useTranslations("MemberPicker");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const visible = members
    .filter((m) => !exclude.includes(m.id))
    .filter(
      (m) =>
        !needle ||
        m.name.toLowerCase().includes(needle) ||
        (m.detail ?? "").toLowerCase().includes(needle),
    )
    .slice(0, 50);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <UserPlus aria-hidden />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[85dvh] flex-col">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search
            className="absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="pl-10"
            autoFocus
          />
        </div>
        <ul className="-mx-2 flex-1 overflow-y-auto">
          {visible.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(m);
                  setOpen(false);
                  setQ("");
                }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted"
              >
                <MemberAvatar name={m.name} src={m.photo} className="size-9" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold">{m.name}</span>
                  {m.detail ? (
                    <span className="truncate text-sm text-muted-foreground">{m.detail}</span>
                  ) : null}
                </span>
              </button>
            </li>
          ))}
          {visible.length === 0 ? (
            <li className="p-4 text-center text-sm text-muted-foreground">{t("none")}</li>
          ) : null}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
