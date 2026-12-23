import { useEffect, useState } from "react";

import { loadFeeSettings } from "@/integrations/firebase/db";

export type FeeMap = Record<string, number>; // category -> percent; "default" fallback

export const DEFAULT_FEE = 15;

export async function fetchFees(): Promise<FeeMap> {
  const map = await loadFeeSettings();
  return { default: DEFAULT_FEE, ...map };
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
