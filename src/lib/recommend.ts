import { products, type Product } from "@/data/catalog";

export type FeedSource = "recommended" | "top" | "new" | "discover";
export type FeedItem = { product: Product; source: FeedSource };

/** Splits `total` slots 40/30/15/15, rounding so the parts always add up. */
export function slotSplit(total: number) {
  const rec = Math.round(total * 0.4);
  const top = Math.round(total * 0.3);
  const fresh = Math.round(total * 0.15);
  const discover = total - rec - top - fresh;
  return { rec, top, fresh, discover };
}

function shuffle<T>(arr: T[], seed: number) {
  const a = [...arr];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Popularity: rating weighted by review volume. */
const popularity = (p: Product) => p.rating * Math.log10(p.reviews + 10);

/** Catalogue order = arrival order, so the last entries are the newest. */

export function buildFeed(scores: Record<string, number>, total = 20, seed = Date.now()): FeedItem[] {
  const arrivalIndex = new Map(products.map((p, i) => [p.id, i]));
  const n = Math.min(total, products.length);
  const split = slotSplit(n);
  const used = new Set<string>();
  const out: FeedItem[] = [];
  const take = (list: Product[], count: number, source: FeedSource) => {
    for (const p of list) {
      if (count <= 0) break;
      if (used.has(p.id)) continue;
      used.add(p.id);
      out.push({ product: p, source });
      count--;
    }
    return count;
  };

  const ranked = Object.entries(scores).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  const interacted = new Set(ranked.map(([c]) => c));

  // 40% — top interacted categories, weighted by score.
  const rank = new Map(ranked.map(([c, s]) => [c, s]));
  const recPool = products
    .filter((p) => interacted.has(p.category))
    .sort((a, b) => (rank.get(b.category)! - rank.get(a.category)!) || popularity(b) - popularity(a));
  let leftover = take(recPool, split.rec, "recommended");

  // 30% — best rated / best selling overall.
  leftover = take([...products].sort((a, b) => popularity(b) - popularity(a)), split.top + leftover, "top");

  // 15% — newest arrivals.
  leftover = take(
    [...products].sort((a, b) => arrivalIndex.get(b.id)! - arrivalIndex.get(a.id)!),
    split.fresh + leftover,
    "new",
  );

  // 15% — random items from categories the user hasn't touched.
  const unexplored = shuffle(products.filter((p) => !interacted.has(p.category)), seed);
  leftover = take(unexplored, split.discover + leftover, "discover");
  if (leftover > 0) take(shuffle(products, seed + 1), leftover, "discover");

  return out;
}
