import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { REGIONS, useLocale, type RegionCode } from "@/lib/locale";

export function LocationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { region, setRegion, t } = useLocale();
  const [country, setCountry] = useState<RegionCode>(region.country);
  const [zip, setZip] = useState(region.zip);
  const info = REGIONS[country];

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (o) {
          setCountry(region.country);
          setZip(region.zip);
        }
        onOpenChange(o);
      }}
    >
      <DialogContent className="font-sans sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">{t("chooseLocation")}</DialogTitle>
          <DialogDescription>{t("locationHint")}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setRegion({ country, zip: zip.trim().slice(0, 12) });
            onOpenChange(false);
          }}
        >
          <label className="block text-sm font-medium">
            {t("country")}
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as RegionCode)}
              className="mt-1 w-full rounded border border-border bg-background px-3 py-2"
            >
              {(Object.keys(REGIONS) as RegionCode[]).map((c) => (
                <option key={c} value={c}>{REGIONS[c].name}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            {t("zip")}
            <input
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              placeholder="e.g. 98101"
              className="mt-1 w-full rounded border border-border bg-background px-3 py-2"
            />
          </label>
          <p className="rounded bg-secondary p-3 text-xs text-muted-foreground">
            {t("arrives")} {info.days[0]}–{info.days[1]} {t("days")}.{" "}
            {info.intl ? "Only free-delivery items ship to this region." : "All items ship here."}
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => onOpenChange(false)} className="rounded-full border border-border px-4 py-2 text-sm">
              {t("cancel")}
            </button>
            <button type="submit" className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground">
              {t("apply")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
