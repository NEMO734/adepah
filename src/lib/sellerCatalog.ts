import { listSellerProducts, type SellerProductRecord } from "@/integrations/firebase/db";
import { products, type CategorySlug, type Product } from "@/data/catalog";

export type SellerRow = SellerProductRecord;

const FALLBACK_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#eee"/><text x="50" y="55" font-size="10" text-anchor="middle" fill="#888">No image</text></svg>',
  );

export function rowToProduct(r: SellerRow): Product {
  const isDigital = Boolean(r.is_digital || r.category === "digital-packs");
  return {
    id: r.id,
    name: r.title,
    brand: r.shop_name,
    shop: r.shop_name,
    ownerId: r.owner_id,
    category: r.category as CategorySlug,
    price: Number(r.price),
    rating: 0,
    reviews: 0,
    images: [r.image || FALLBACK_IMG],
    bullets: [
      ...(isDigital ? ["⚡ Instant digital pack — unlocks immediately after payment confirmation"] : []),
      ...(r.file_format ? [`Format: ${r.file_format}`] : []),
      ...(r.file_size_label ? [`Download size: ${r.file_size_label}`] : []),
      ...(r.sponsored ? ["Sponsored listing"] : []),
      isDigital ? `Created by ${r.shop_name}` : `Sold and shipped by ${r.shop_name}`,
    ],
    description: isDigital
      ? `${r.title} — digital editing pack by ${r.shop_name}. Download link unlocks automatically after Mobile Money confirmation.`
      : `${r.title} — listed by ${r.shop_name} on Adepah.`,
    stock: isDigital ? 9999 : r.stock,
    prime: isDigital,
    isDigital,
    fileFormat: r.file_format || undefined,
    fileSizeLabel: r.file_size_label || undefined,
    tierId: r.tier_id ?? null,
    ...(r.regions?.length ? { regions: r.regions } : {}),
  };
}

/** Replace seller listings in the shared catalogue array. */
export function mergeSellerProducts(rows: SellerRow[]) {
  for (let i = products.length - 1; i >= 0; i--) if (products[i]?.shop) products.splice(i, 1);
  for (const r of [...rows].sort((a, b) => Number(!!b.sponsored) - Number(!!a.sponsored))) {
    products.push(rowToProduct(r));
  }
}

export function upsertLocal(row: SellerRow) {
  const i = products.findIndex((p) => p.id === row.id);
  if (i >= 0) products[i] = rowToProduct(row);
  else products.push(rowToProduct(row));
}

export async function loadSellerProducts() {
  try {
    const rows = await listSellerProducts();
    if (rows.length > 0) mergeSellerProducts(rows);
  } catch {
    /* catalogue still works with built-in products */
  }
  return null;
}
