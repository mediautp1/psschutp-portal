import { getTranslations } from "next-intl/server";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Perf = {
  name: string;
  date: string;
  venue: string | null;
  organiser: string | null;
  type: string;
  placing: number | null;
};

// Form fields for creating / editing a performance (used inside FormDialog).
export async function PerformanceFields({ perf }: { perf?: Perf }) {
  const t = await getTranslations("Performances");
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">{t("name")}</Label>
        <Input id="name" name="name" required maxLength={120} defaultValue={perf?.name} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="date">{t("date")}</Label>
          <Input id="date" name="date" type="date" required defaultValue={perf?.date} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="type">{t("type")}</Label>
          <Select name="type" defaultValue={perf?.type ?? "demonstrasi"}>
            <SelectTrigger id="type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(["rasmi", "pertandingan", "demonstrasi", "kebudayaan"] as const).map((x) => (
                <SelectItem key={x} value={x}>
                  {t(`typeName.${x}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="venue">{t("venue")}</Label>
          <Input id="venue" name="venue" maxLength={120} defaultValue={perf?.venue ?? ""} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="organiser">{t("organiser")}</Label>
          <Input
            id="organiser"
            name="organiser"
            maxLength={120}
            defaultValue={perf?.organiser ?? ""}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="placing">{t("placing")}</Label>
        <Select name="placing" defaultValue={perf?.placing ? String(perf.placing) : "none"}>
          <SelectTrigger id="placing" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t("noPlacing")}</SelectItem>
            {[1, 2, 3].map((n) => (
              <SelectItem key={n} value={String(n)}>
                {t(`place.${n}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
