import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";

import { getFirebaseDb, isFirebaseConfigured } from "@/integrations/firebase/config";
import { DEFAULT_DUMMY_WAREHOUSES, type ShipmentEvent, type Warehouse } from "@/lib/logistics";

/**
 * =============================================================================
 * ADEPAH — Unified Data Layer (Firebase Firestore + Instant Local Fallback)
 * =============================================================================
 * Every collection writes to Firebase Firestore when `VITE_FIREBASE_*` keys are
 * present, and falls back seamlessly to browser localStorage when testing
 * locally before keys are provisioned.
 */

export type AppRole = "shopper" | "seller" | "driver" | "admin";

export type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  roles: AppRole[];
  emailVerified: boolean;
  phoneVerified?: boolean | undefined;
  verifiedPhone?: string | undefined;
  assignedWarehouseId?: string | undefined;
  createdAt: number;
};

export type ShopRecord = {
  owner_id: string;
  name: string;
  tagline?: string | undefined;
  description: string;
  payout_method: string;
  payout_account: string;
  momo_network?: string | undefined;
  phone_verified?: boolean | undefined;
  verified_phone?: string | undefined;
  status: "pending" | "approved" | "suspended";
  created_at: string;
  updated_at?: string | undefined;
};

export type SellerProductRecord = {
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
  sponsored?: boolean | undefined;
  is_digital?: boolean | undefined;
  file_format?: string | undefined;
  file_size_label?: string | undefined;
  tier_id?: string | null | undefined;
  asset_url?: string | undefined;
  asset_file_name?: string | undefined;
};

export type CreatorTierRecord = {
  id: string;
  owner_id: string;
  name: string;
  price: number;
  description: string;
  perks: string[];
  badge: string;
  created_at?: string | undefined;
};

export type DisputeRecord = {
  id: string;
  order_id: string;
  user_id: string;
  reason: string;
  status: "pending" | "resolved";
  created_at: string;
};

const KEYS = {
  warehouses: "adepah.warehouses.v1",
  users: "adepah.users.v1",
  shops: "adepah.shops.v1",
  products: "adepah.seller_products.v1",
  tiers: "adepah.creator_tiers.v1",
  fees: "adepah.fee_settings.v1",
  scores: "adepah.category_scores.v1",
  disputes: "adepah.disputes.v1",
  carts: "adepah.carts.v1",
  orders: "adepah.orders.v2",
};

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded or private mode */
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean as T;
}

// =============================================================================
// 1. WAREHOUSES / DUMMY HUBS
// =============================================================================
export async function listWarehouses(): Promise<Warehouse[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "warehouses"));
      if (!snap.empty) {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, "id">) }));
        writeLS(KEYS.warehouses, list);
        return list.sort((a, b) => a.createdAt - b.createdAt);
      }
    } catch {
      /* fallback below */
    }
  }
  const local = readLS<Warehouse[] | null>(KEYS.warehouses, null);
  if (local && local.length > 0) return local;
  writeLS(KEYS.warehouses, DEFAULT_DUMMY_WAREHOUSES);
  return DEFAULT_DUMMY_WAREHOUSES;
}

export async function saveWarehouse(wh: Warehouse): Promise<Warehouse[]> {
  const current = await listWarehouses();
  const exists = current.some((w) => w.id === wh.id);
  const next = exists ? current.map((w) => (w.id === wh.id ? wh : w)) : [...current, wh];
  writeLS(KEYS.warehouses, next);

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "warehouses", wh.id), stripUndefined(wh as unknown as Record<string, unknown>), { merge: true });
    } catch {
      /* kept locally */
    }
  }
  return next;
}

export async function deleteWarehouse(id: string): Promise<Warehouse[]> {
  const current = await listWarehouses();
  const next = current.filter((w) => w.id !== id);
  writeLS(KEYS.warehouses, next);

  const db = getFirebaseDb();
  if (db) {
    try {
      await deleteDoc(doc(db, "warehouses", id));
    } catch {
      /* ignore */
    }
  }
  return next;
}

export async function seedDummyWarehouses(): Promise<Warehouse[]> {
  writeLS(KEYS.warehouses, DEFAULT_DUMMY_WAREHOUSES);
  const db = getFirebaseDb();
  if (db) {
    await Promise.all(
      DEFAULT_DUMMY_WAREHOUSES.map((w) =>
        setDoc(doc(db, "warehouses", w.id), stripUndefined(w as unknown as Record<string, unknown>), { merge: true }).catch(() => {}),
      ),
    );
  }
  return DEFAULT_DUMMY_WAREHOUSES;
}

// =============================================================================
// 2. USERS & ROLES
// =============================================================================
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, "users", uid));
      if (snap.exists()) return snap.data() as UserProfile;
    } catch {
      /* fallback */
    }
  }
  const all = readLS<Record<string, UserProfile>>(KEYS.users, {});
  return all[uid] ?? null;
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const all = readLS<Record<string, UserProfile>>(KEYS.users, {});
  all[profile.uid] = profile;
  writeLS(KEYS.users, all);

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "users", profile.uid), stripUndefined(profile as unknown as Record<string, unknown>), { merge: true });
    } catch {
      /* ignore */
    }
  }
}

export async function checkAdminExists(): Promise<boolean> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(query(collection(db, "users"), where("roles", "array-contains", "admin")));
      if (!snap.empty) return true;
    } catch {
      /* fallback */
    }
  }
  const all = Object.values(readLS<Record<string, UserProfile>>(KEYS.users, {}));
  return all.some((u) => u.roles.includes("admin"));
}

export async function claimFirstAdmin(uid: string): Promise<boolean> {
  const profile = await getUserProfile(uid);
  if (!profile) return false;
  if (!profile.roles.includes("admin")) {
    await upsertUserProfile({ ...profile, roles: [...profile.roles, "admin"] });
  }
  return true;
}

// =============================================================================
// 3. SHOPS, SELLER PRODUCTS & CREATOR TIERS
// =============================================================================
export async function listShops(): Promise<ShopRecord[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "shops"));
      if (!snap.empty) {
        const rows = snap.docs.map((d) => d.data() as ShopRecord);
        writeLS(KEYS.shops, rows);
        return rows;
      }
    } catch {
      /* fallback */
    }
  }
  return readLS<ShopRecord[]>(KEYS.shops, []);
}

export async function getShopByOwner(ownerId: string): Promise<ShopRecord | null> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, "shops", ownerId));
      if (snap.exists()) return snap.data() as ShopRecord;
    } catch {
      /* fallback */
    }
  }
  return readLS<ShopRecord[]>(KEYS.shops, []).find((s) => s.owner_id === ownerId) ?? null;
}

export async function upsertShop(shop: ShopRecord): Promise<void> {
  const all = readLS<ShopRecord[]>(KEYS.shops, []);
  const next = all.some((s) => s.owner_id === shop.owner_id)
    ? all.map((s) => (s.owner_id === shop.owner_id ? shop : s))
    : [shop, ...all];
  writeLS(KEYS.shops, next);

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "shops", shop.owner_id), stripUndefined(shop as unknown as Record<string, unknown>), { merge: true });
    } catch {
      /* ignore */
    }
  }
}

export async function updateShopStatus(ownerId: string, status: ShopRecord["status"]): Promise<void> {
  const existing = await getShopByOwner(ownerId);
  if (existing) {
    await upsertShop({ ...existing, status, updated_at: new Date().toISOString() });
  }
}

export async function listSellerProducts(ownerId?: string): Promise<SellerProductRecord[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const ref = collection(db, "sellerProducts");
      const q = ownerId ? query(ref, where("owner_id", "==", ownerId)) : ref;
      const snap = await getDocs(q);
      if (!snap.empty) {
        const rows = snap.docs.map((d) => d.data() as SellerProductRecord);
        if (!ownerId) writeLS(KEYS.products, rows);
        return rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      }
    } catch {
      /* fallback */
    }
  }
  const all = readLS<SellerProductRecord[]>(KEYS.products, []);
  return ownerId ? all.filter((p) => p.owner_id === ownerId) : all;
}

export async function insertSellerProducts(rows: SellerProductRecord[]): Promise<void> {
  const all = readLS<SellerProductRecord[]>(KEYS.products, []);
  const byId = new Map(all.map((p) => [p.id, p]));
  for (const r of rows) byId.set(r.id, r);
  writeLS(KEYS.products, [...byId.values()]);

  const db = getFirebaseDb();
  if (db) {
    await Promise.all(
      rows.map((r) =>
        setDoc(doc(db, "sellerProducts", r.id), stripUndefined(r as unknown as Record<string, unknown>), { merge: true }).catch(() => {}),
      ),
    );
  }
}

export async function updateSellerProduct(
  id: string,
  patch: Partial<SellerProductRecord>,
): Promise<void> {
  const all = readLS<SellerProductRecord[]>(KEYS.products, []);
  writeLS(
    KEYS.products,
    all.map((p) => (p.id === id ? { ...p, ...patch } : p)),
  );

  const db = getFirebaseDb();
  if (db) {
    try {
      await updateDoc(doc(db, "sellerProducts", id), stripUndefined(patch as Record<string, unknown>));
    } catch {
      /* ignore */
    }
  }
}

export async function deleteSellerProduct(id: string): Promise<void> {
  const all = readLS<SellerProductRecord[]>(KEYS.products, []);
  writeLS(
    KEYS.products,
    all.filter((p) => p.id !== id),
  );

  const db = getFirebaseDb();
  if (db) {
    try {
      await deleteDoc(doc(db, "sellerProducts", id));
    } catch {
      /* ignore */
    }
  }
}

export async function listCreatorTiers(ownerId: string): Promise<CreatorTierRecord[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(query(collection(db, "creatorTiers"), where("owner_id", "==", ownerId)));
      if (!snap.empty) {
        return snap.docs
          .map((d) => d.data() as CreatorTierRecord)
          .sort((a, b) => a.price - b.price);
      }
    } catch {
      /* fallback */
    }
  }
  return readLS<CreatorTierRecord[]>(KEYS.tiers, [])
    .filter((t) => t.owner_id === ownerId)
    .sort((a, b) => a.price - b.price);
}

export async function saveCreatorTier(tier: CreatorTierRecord): Promise<void> {
  const all = readLS<CreatorTierRecord[]>(KEYS.tiers, []);
  writeLS(KEYS.tiers, [...all.filter((t) => t.id !== tier.id), tier]);

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "creatorTiers", tier.id), stripUndefined(tier as unknown as Record<string, unknown>), { merge: true });
    } catch {
      /* ignore */
    }
  }
}

export async function removeCreatorTier(id: string): Promise<void> {
  const all = readLS<CreatorTierRecord[]>(KEYS.tiers, []);
  writeLS(
    KEYS.tiers,
    all.filter((t) => t.id !== id),
  );

  const db = getFirebaseDb();
  if (db) {
    try {
      await deleteDoc(doc(db, "creatorTiers", id));
    } catch {
      /* ignore */
    }
  }
}

// =============================================================================
// 4. ORDERS / SHIPMENTS & APPEND-ONLY CHAIN-OF-CUSTODY EVENTS
// =============================================================================
export async function saveOrderToCloud<T extends { id: string }>(order: T, userId?: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, "orders", order.id),
      stripUndefined({ ...(order as Record<string, unknown>), userId: userId ?? null, updatedAt: Date.now() }),
      { merge: true },
    );
  } catch {
    /* localStorage still persists */
  }
}

export async function appendShipmentEventToCloud(event: ShipmentEvent): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, "orders", event.shipmentId, "shipmentEvents", event.id),
      stripUndefined(event as unknown as Record<string, unknown>),
    );
  } catch {
    /* embedded events array in order doc remains intact */
  }
}

export function subscribeToOrders<T>(
  userId: string | null,
  includeAll: boolean,
  onChange: (orders: T[]) => void,
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db || (!includeAll && !userId)) return null;
  try {
    const col = collection(db, "orders");
    const q = includeAll
      ? query(col, orderBy("placedAt", "desc"))
      : query(col, where("userId", "==", userId));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as T);
        onChange(list);
      },
      () => {
        /* ignore offline/permission fallback */
      },
    );
  } catch {
    return null;
  }
}

// =============================================================================
// 5. CART, CATEGORY SCORES, FEES & DISPUTES
// =============================================================================
export async function loadCloudCart(uid: string): Promise<{ productId: string; qty: number }[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDoc(doc(db, "carts", uid));
    if (snap.exists()) {
      const data = snap.data() as { items?: { productId: string; qty: number }[] };
      return Array.isArray(data.items) ? data.items : [];
    }
  } catch {
    /* ignore */
  }
  return [];
}

export async function saveCloudCart(uid: string, items: { productId: string; qty: number }[]): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(doc(db, "carts", uid), { items, updatedAt: Date.now() }, { merge: true });
  } catch {
    /* ignore */
  }
}

export async function incrementCategoryScore(uid: string, category: string, points: number): Promise<void> {
  const scoresByUser = readLS<Record<string, Record<string, number>>>(KEYS.scores, {});
  const mine = scoresByUser[uid] ?? {};
  mine[category] = (mine[category] ?? 0) + points;
  scoresByUser[uid] = mine;
  writeLS(KEYS.scores, scoresByUser);

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "categoryScores", uid), { scores: mine, updatedAt: Date.now() }, { merge: true });
    } catch {
      /* ignore */
    }
  }
}

export async function loadCategoryScores(uid: string): Promise<Record<string, number>> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, "categoryScores", uid));
      if (snap.exists()) {
        const data = snap.data() as { scores?: Record<string, number> };
        if (data.scores) return data.scores;
      }
    } catch {
      /* fallback */
    }
  }
  return readLS<Record<string, Record<string, number>>>(KEYS.scores, {})[uid] ?? {};
}

export async function loadFeeSettings(): Promise<Record<string, number>> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "feeSettings"));
      if (!snap.empty) {
        const map: Record<string, number> = { default: 15 };
        for (const d of snap.docs) {
          const val = (d.data() as { percent?: number }).percent;
          if (typeof val === "number") map[d.id] = val;
        }
        writeLS(KEYS.fees, map);
        return map;
      }
    } catch {
      /* fallback */
    }
  }
  return readLS<Record<string, number>>(KEYS.fees, { default: 15 });
}

export async function saveFeeSettings(map: Record<string, number>, clearedKeys: string[]): Promise<void> {
  writeLS(KEYS.fees, map);
  const db = getFirebaseDb();
  if (!db) return;
  await Promise.all([
    ...Object.entries(map).map(([cat, percent]) =>
      setDoc(doc(db, "feeSettings", cat), { category: cat, percent, updatedAt: Date.now() }, { merge: true }).catch(() => {}),
    ),
    ...clearedKeys.map((cat) => deleteDoc(doc(db, "feeSettings", cat)).catch(() => {})),
  ]);
}

export async function countPendingDisputes(): Promise<number> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(query(collection(db, "disputes"), where("status", "==", "pending")));
      return snap.size;
    } catch {
      /* fallback */
    }
  }
  return readLS<DisputeRecord[]>(KEYS.disputes, []).filter((d) => d.status === "pending").length;
}

export function getBackendStatusLabel(): string {
  return isFirebaseConfigured ? "LIVE FIREBASE FIRESTORE" : "LOCAL / DUMMY HUB DEMO MODE";
}
