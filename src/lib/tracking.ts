import { incrementCategoryScore, loadCategoryScores } from "@/integrations/firebase/db";

/** Points per interaction type. */
export const POINTS = { view: 1, cart: 3, wishlist: 3, purchase: 5 } as const;
export type Interaction = keyof typeof POINTS;

export const SCORES_EVENT = "adepah:scores-changed";

/** Adds points to a category for the active user (or guest key). */
export async function trackInteraction(category: string, type: Interaction, uid?: string) {
  const targetUid = uid || "guest";
  await incrementCategoryScore(targetUid, category, POINTS[type]);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SCORES_EVENT));
  }
}

export async function fetchCategoryScores(uid?: string): Promise<Record<string, number>> {
  return loadCategoryScores(uid || "guest");
}
