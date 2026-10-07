import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

export type FeeMap = Record<string, number>; // category -> percent; "default" fallback

export const DEFAULT_FEE = 15;

export async function fetchFees(): Promise<FeeMap> {
  const { data } = await supabase.from("fee_settings").select("category, percent");
  const map: FeeMap = { default: DEFAULT_FEE };
  for (const r of data ?? []) map[r.category] = Number(r.percent);
  return map;
}

/** Fee as a fraction (0.15) for a category. */
export const feeRate = (fees: FeeMap, category?: string) =>
  ((category && fees[category] !== undefined ? fees[category] : fees["default"]) ?? DEFAULT_FEE) / 100;

export function useFees() {
  const [fees, setFees] = useState<FeeMap>({ default: DEFAULT_FEE });
  useEffect(() => {
    fetchFees().then(setFees).catch(() => {});
  }, []);
  return fees;
}
