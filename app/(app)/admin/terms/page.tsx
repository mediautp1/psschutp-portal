import type { Metadata } from "next";
import { Pencil, Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { FormDialog } from "@/components/admin/form-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createTerm, setCurrentTerm, updateTerm } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Nav");
  return { title: t("terms") };
}

type Term = { id: string; name: string; start_date: string; end_date: string };

async function TermFields({ term }: { term?: Term }) {
  const t = await getTranslations("TermsAdmin");
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">{t("name")}</Label>
        <Input
          id="name"
          name="name"
          required
          maxLength={60}
          defaultValue={term?.name}
          placeholder="Sesi 2027/2028"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="start_date">{t("start")}</Label>
          <Input
            id="start_date"
            name="start_date"
            type="date"
            required
            defaultValue={term?.start_date}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="end_date">{t("end")}</Label>
          <Input id="end_date" name="end_date" type="date" required defaultValue={term?.end_date} />
        </div>
      </div>
    </>
  );
}

export default async function TermsAdminPage() {
  await requirePermission("exco_admin");
  const [t, format, supabase] = await Promise.all([
    getTranslations("TermsAdmin"),
    getFormatter(),
    createClient(),
  ]);
  const { data: terms } = await supabase
    .from("terms")
    .select("id, name, start_date, end_date, is_current")
    .order("start_date", { ascending: false });

  const date = (d: string) =>
    format.dateTime(new Date(`${d}T00:00:00+08:00`), { dateStyle: "medium" });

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
            action={createTerm}
          >
            <TermFields />
          </FormDialog>
        }
      />

      <Card className="py-0">
        <ul className="divide-y">
          {(terms ?? []).map((term) => (
            <li key={term.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex items-center gap-2 font-semibold">
                  {term.name}
                  {term.is_current ? <Badge>{t("current")}</Badge> : null}
                </span>
                <span className="text-sm text-muted-foreground">
                  {date(term.start_date)} – {date(term.end_date)}
                </span>
              </div>
              <div className="flex gap-2">
                {!term.is_current ? (
                  <ActionButton
                    action={setCurrentTerm.bind(null, term.id)}
                    success={t("madeCurrent")}
                    variant="outline"
                    confirm={{
                      title: t("makeCurrentTitle", { name: term.name }),
                      body: t("makeCurrentBody"),
                      label: t("makeCurrent"),
                    }}
                  >
                    {t("makeCurrent")}
                  </ActionButton>
                ) : null}
                <FormDialog
                  trigger={
                    <Button variant="ghost" size="icon" aria-label={t("edit", { name: term.name })}>
                      <Pencil aria-hidden />
                    </Button>
                  }
                  title={t("edit", { name: term.name })}
                  submitLabel={t("save")}
                  success={t("saved")}
                  action={updateTerm.bind(null, term.id)}
                >
                  <TermFields term={term} />
                </FormDialog>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
