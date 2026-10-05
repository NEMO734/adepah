import { supabase } from "@/integrations/supabase/client";
import { products, type CategorySlug, type Product } from "@/data/catalog";

export type SellerRow = {
  id: string;
  owner_id: string;
  shop_name: string;
  title: string;
  category: string;
  price: number;
  stock: number;
  regions: string[];
  image: string;
  created_at: string;
  sponsored?: boolean;
};

const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#eee"/><text x="50" y="55" font-size="10" text-anchor="middle" fill="#888">No image</text></svg>',
  );

export function rowToProduct(r: SellerRow): Product {
  return {
    id: r.id,
    name: r.title,
    brand: r.shop_name,
    shop: r.shop_name,
    category: r.category as CategorySlug,
    price: Number(r.price),
    rating: 0,
    reviews: 0,
    images: [r.image || FALLBACK_IMG],
    bullets: [...(r.sponsored ? ["Sponsored listing"] : []), `Sold and shipped by ${r.shop_name}`],
    description: `${r.title} — listed by ${r.shop_name} on the marketplace.`,
    stock: r.stock,
    prime: false,
    ...(r.regions?.length ? { regions: r.regions } : {}),
  };
}

/** Replace seller listings in the shared catalogue array. */
export function mergeSellerProducts(rows: SellerRow[]) {
  for (let i = products.length - 1; i >= 0; i--) if (products[i]?.shop) products.splice(i, 1);
  for (const r of [...rows].sort((a, b) => Number(!!b.sponsored) - Number(!!a.sponsored))) products.push(rowToProduct(r));
}

export function upsertLocal(row: SellerRow) {
  const i = products.findIndex((p) => p.id === row.id);
  if (i >= 0) products[i] = rowToProduct(row);
  else products.push(rowToProduct(row));
}

export async function loadSellerProducts() {
  try {
    const { data, error } = await supabase
      .from("seller_products")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(500);
    if (!error && data) mergeSellerProducts(data as unknown as SellerRow[]);
  } catch {
    /* catalogue still works with built-in products */
  }
  return null;
}
