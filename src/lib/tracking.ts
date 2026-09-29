import { supabase } from "@/integrations/supabase/client";

/** Points per interaction type. */
export const POINTS = { view: 1, cart: 3, wishlist: 3, purchase: 5 } as const;
export type Interaction = keyof typeof POINTS;

export const SCORES_EVENT = "marketly:scores-changed";

/** Adds points to a category for the signed-in user. No-op when signed out. */
export async function trackInteraction(category: string, type: Interaction) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return;
  await supabase.rpc("track_interaction", { _category: category, _points: POINTS[type] });
  window.dispatchEvent(new Event(SCORES_EVENT));
}

export async function fetchCategoryScores(): Promise<Record<string, number>> {
  const { data } = await supabase.from("category_scores").select("category, score");
  return Object.fromEntries((data ?? []).map((r) => [r.category, r.score]));
}
