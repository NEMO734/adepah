import { useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { REGIONS, useLocale, type RegionCode } from "@/lib/locale";
import { RansomText } from "@/components/p5/RansomText";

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
      <DialogContent className="p5-panel border-4 border-white bg-[#0d0b0e] font-sans text-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle asChild>
            <div>
              <RansomText text={t("chooseLocation")} size="sm" />
            </div>
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs text-white/75">
            {t("locationHint")}
          </DialogDescription>
        </DialogHeader>
        <form
          className="mt-2 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setRegion({ country, zip: zip.trim().slice(0, 12) });
            onOpenChange(false);
          }}
        >
          <label className="block font-display text-xs uppercase tracking-wider text-[#ffe600]">
            {t("country")}
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value as RegionCode)}
              className="p5-input mt-1 w-full"
            >
              {(Object.keys(REGIONS) as RegionCode[]).map((c) => (
                <option key={c} value={c} className="bg-[#080808] text-white">
                  {REGIONS[c].name}
                </option>
              ))}
            </select>
          </label>
          <label className="block font-display text-xs uppercase tracking-wider text-[#ffe600]">
            {t("zip")}
            <input
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              placeholder="e.g. 98101"
              className="p5-input mt-1 w-full"
            />
          </label>
          <p className="border-l-4 border-[#ffe600] bg-[#181418] p-3 text-xs text-white/85">
            <strong className="font-display uppercase tracking-wider text-[#ffe600]">
              {t("arrives")} {info.days[0]}–{info.days[1]} {t("days")}.
            </strong>{" "}
            {info.intl ? "Only free-delivery items ship to this region." : "All items ship here."}
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="p5-btn-secondary text-xs"
            >
              {t("cancel")}
            </button>
            <button type="submit" className="p5-btn-primary text-xs">
              ▶ {t("apply")}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
