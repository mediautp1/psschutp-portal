import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { FormDialog } from "@/components/admin/form-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { requirePermission } from "@/lib/auth";
import { grantableLevels, rank, type PermissionLevel } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { createTitle, updateTitle } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("titles") };
}

type Title = {
  id: string;
  name_ms: string;
  name_en: string;
  permission_level: PermissionLevel;
  bureau: string | null;
  parent_title_id: string | null;
  display_order: number;
  active: boolean;
};

/** Titles in org-chart order: each parent followed by its children, with depth. */
function treeOrder(titles: Title[]): { title: Title; depth: number }[] {
  const children = new Map<string | null, Title[]>();
  for (const x of titles) {
    const key =
      x.parent_title_id && titles.some((p) => p.id === x.parent_title_id)
        ? x.parent_title_id
        : null;
    children.set(key, [...(children.get(key) ?? []), x]);
  }
  const out: { title: Title; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const x of (children.get(parent) ?? []).sort(
      (a, b) => a.display_order - b.display_order,
    )) {
      if (seen.has(x.id)) continue; // guards against accidental loops
      seen.add(x.id);
      out.push({ title: x, depth });
      walk(x.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** A title and everything under it (can't be chosen as its own parent). */
function subtreeIds(titles: Title[], rootId: string): Set<string> {
  const ids = new Set([rootId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const x of titles) {
      if (x.parent_title_id && ids.has(x.parent_title_id) && !ids.has(x.id)) {
        ids.add(x.id);
        grew = true;
      }
    }
  }
  return ids;
}

export default async function TitlesAdminPage() {
  const me = await requirePermission("exco_admin");
  const [t, tl, locale, supabase] = await Promise.all([
    getTranslations("TitlesAdmin"),
    getTranslations("Levels"),
    getLocale(),
    createClient(),
  ]);
  const { data } = await supabase
    .from("titles")
    .select(
      "id, name_ms, name_en, permission_level, bureau, parent_title_id, display_order, active",
    );
  const titles = (data ?? []) as Title[];
  const ordered = treeOrder(titles);
  const name = (x: Title) => (locale === "en" ? x.name_en : x.name_ms);

  const fields = (title?: Title) => {
    const excluded = title ? subtreeIds(titles, title.id) : new Set<string>();
    const levels = grantableLevels(me.permission);
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name_ms">{t("nameMs")}</Label>
            <Input
              id="name_ms"
              name="name_ms"
              required
              maxLength={80}
              defaultValue={title?.name_ms}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name_en">{t("nameEn")}</Label>
            <Input
              id="name_en"
              name="name_en"
              required
              maxLength={80}
              defaultValue={title?.name_en}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="permission_level">{t("level")}</Label>
            <Select name="permission_level" defaultValue={title?.permission_level ?? "member"}>
              <SelectTrigger id="permission_level" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {levels.map((l) => (
                  <SelectItem key={l} value={l}>
                    {tl(l)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="bureau">{t("bureau")}</Label>
            <Input id="bureau" name="bureau" maxLength={80} defaultValue={title?.bureau ?? ""} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="parent_title_id">{t("parent")}</Label>
            <Select name="parent_title_id" defaultValue={title?.parent_title_id ?? "none"}>
              <SelectTrigger id="parent_title_id" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("noParent")}</SelectItem>
                {ordered
                  .filter(({ title: x }) => !excluded.has(x.id))
                  .map(({ title: x }) => (
                    <SelectItem key={x.id} value={x.id}>
                      {name(x)}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="display_order">{t("order")}</Label>
            <Input
              id="display_order"
              name="display_order"
              type="number"
              min={0}
              max={9999}
              required
              defaultValue={title?.display_order ?? 100}
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="active">{t("active")}</Label>
            <p className="text-sm text-muted-foreground">{t("activeHint")}</p>
          </div>
          <Switch id="active" name="active" defaultChecked={title?.active ?? true} />
        </div>
      </>
    );
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <FormDialog
            trigger={
              <Button>
                <Plus aria-hidden />
                {t("new")}
              </Button>
            }
            title={t("new")}
            submitLabel={t("create")}
            success={t("created")}
            action={createTitle}
          >
            {fields()}
          </FormDialog>
        }
      />

      <Card className="py-0">
        <ul className="divide-y">
          {ordered.map(({ title, depth }) => {
            const editable = rank(title.permission_level) <= rank(me.permission);
            return (
              <li
                key={title.id}
                className="flex items-center gap-3 py-3 pr-2"
                style={{ paddingLeft: `${16 + depth * 20}px` }}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span
                    className={
                      title.active
                        ? "font-semibold"
                        : "font-semibold text-muted-foreground line-through"
                    }
                  >
                    {name(title)}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <Badge variant="outline">{tl(title.permission_level)}</Badge>
                    {title.bureau ? <span>{title.bureau}</span> : null}
                    {!title.active ? <span>{t("inactive")}</span> : null}
                  </span>
                </div>
                {editable ? (
                  <FormDialog
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("edit", { name: name(title) })}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    }
                    title={t("edit", { name: name(title) })}
                    submitLabel={t("save")}
                    success={t("saved")}
                    action={updateTitle.bind(null, title.id)}
                  >
                    {fields(title)}
                  </FormDialog>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
