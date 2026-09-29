import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getProduct, type Product } from "@/data/catalog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { trackInteraction } from "@/lib/tracking";

export type CartLine = { productId: string; qty: number };

export type Stage = "placed" | "packed" | "picked_up" | "out_for_delivery" | "delivered";

export const STAGES: Stage[] = ["placed", "packed", "picked_up", "out_for_delivery", "delivered"];

export const stageLabel: Record<Stage, string> = {
  placed: "Order placed",
  packed: "Packed at the warehouse",
  picked_up: "Picked up by courier",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
};

export type Speed = "standard" | "express";

/** Seconds after placement each stage is reached, when nobody plays courier. */
export const schedules: Record<Speed, Record<Stage, number>> = {
  standard: { placed: 0, packed: 25, picked_up: 55, out_for_delivery: 90, delivered: 150 },
  express: { placed: 0, packed: 10, picked_up: 22, out_for_delivery: 40, delivered: 70 },
};

export type OrderItem = { productId: string; name: string; price: number; qty: number; image: string };

export type Order = {
  id: string;
  placedAt: number;
  speed: Speed;
  customer: { name: string; address: string; city: string };
  items: OrderItem[];
  total: number;
  /** Stage forced by a courier action; overrides the timer. */
  manualStage?: Stage;
  manualAt?: number;
  courier?: string | undefined;
  events: { stage: Stage; at: number; by: "auto" | "courier" }[];
};

const CART_KEY = "marketly.cart.v1";
const ORDERS_KEY = "marketly.orders.v1";
const WISH_KEY = "marketly.wishlist.v1";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

type StoreValue = {
  hydrated: boolean;
  cart: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  cartDetailed: { product: Product; qty: number }[];
  addToCart: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  orders: Order[];
  placeOrder: (input: { customer: Order["customer"]; speed: Speed }) => Order | null;
  courierAction: (orderId: string, stage: Stage, courier: string) => void;
  now: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setCart(read<CartLine[]>(CART_KEY, []));
    setOrders(read<Order[]>(ORDERS_KEY, []));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (hydrated) localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders, hydrated]);

  // Ticker drives the delivery simulation clock.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Keep customer and courier tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ORDERS_KEY) setOrders(read<Order[]>(ORDERS_KEY, []));
      if (e.key === CART_KEY) setCart(read<CartLine[]>(CART_KEY, []));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // ---- Account sync: signed-in users keep cart + orders in the cloud ----
  const { user } = useAuth();
  const [synced, setSynced] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      setSynced(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const [{ data: dbCart }, { data: dbOrders }] = await Promise.all([
        supabase.from("cart_items").select("product_id, qty"),
        supabase.from("orders").select("data").order("created_at", { ascending: false }),
      ]);
      if (cancelled) return;
      // Merge the guest cart into the saved one.
      setCart((local) => {
        const merged = new Map<string, number>((dbCart ?? []).map((r) => [r.product_id, r.qty]));
        for (const l of local) merged.set(l.productId, Math.max(merged.get(l.productId) ?? 0, l.qty));
        return [...merged].map(([productId, qty]) => ({ productId, qty }));
      });
      setOrders((local) => {
        const remote = (dbOrders ?? []).map((r) => r.data as unknown as Order);
        const ids = new Set(remote.map((o) => o.id));
        const guest = local.filter((o) => !ids.has(o.id));
        if (guest.length)
          supabase.from("orders").upsert(guest.map((o) => ({ id: o.id, user_id: user.id, data: o as never }))).then();
        return [...guest, ...remote].sort((a, b) => b.placedAt - a.placedAt);
      });
      setSynced(user.id);
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, hydrated]);

  // Write cart changes through to the account.
  useEffect(() => {
    if (!user || synced !== user.id) return;
    const t = setTimeout(async () => {
      const ids = cart.map((l) => l.productId);
      if (cart.length)
        await supabase
          .from("cart_items")
          .upsert(cart.map((l) => ({ user_id: user.id, product_id: l.productId, qty: l.qty, updated_at: new Date().toISOString() })));
      let del = supabase.from("cart_items").delete().eq("user_id", user.id);
      if (ids.length) del = del.not("product_id", "in", `(${ids.map((i) => `"${i}"`).join(",")})`);
      await del;
    }, 400);
    return () => clearTimeout(t);
  }, [cart, user?.id, synced]);

  const saveOrder = useCallback(
    (o: Order) => {
      if (user) supabase.from("orders").upsert({ id: o.id, user_id: user.id, data: o as never }).then();
    },
    [user?.id],
  );

  // ---- Wishlist (device-local) ----
  const [wishlist, setWishlist] = useState<string[]>([]);
  useEffect(() => setWishlist(read<string[]>(WISH_KEY, [])), []);
  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) => {
      const has = prev.includes(productId);
      const next = has ? prev.filter((x) => x !== productId) : [...prev, productId];
      localStorage.setItem(WISH_KEY, JSON.stringify(next));
      if (!has) {
        const p = getProduct(productId);
        if (p) void trackInteraction(p.category, "wishlist");
      }
      return next;
    });
  }, []);

  const addToCart = useCallback((productId: string, qty = 1) => {
    const p = getProduct(productId);
    if (p) void trackInteraction(p.category, "cart");
    setCart((prev) => {
      const found = prev.find((l) => l.productId === productId);
      if (found)
        return prev.map((l) => (l.productId === productId ? { ...l, qty: l.qty + qty } : l));
      return [...prev, { productId, qty }];
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setCart((prev) =>
      qty <= 0
        ? prev.filter((l) => l.productId !== productId)
        : prev.map((l) => (l.productId === productId ? { ...l, qty } : l)),
    );
  }, []);

  const removeFromCart = useCallback(
    (productId: string) => setCart((prev) => prev.filter((l) => l.productId !== productId)),
    [],
  );

  const clearCart = useCallback(() => setCart([]), []);

  const cartDetailed = useMemo(
    () =>
      cart
        .map((l) => ({ product: getProduct(l.productId), qty: l.qty }))
        .filter((l): l is { product: Product; qty: number } => Boolean(l.product)),
    [cart],
  );

  const cartCount = cart.reduce((n, l) => n + l.qty, 0);
  const cartSubtotal = cartDetailed.reduce((n, l) => n + l.product.price * l.qty, 0);

  const placeOrder: StoreValue["placeOrder"] = useCallback(
    ({ customer, speed }) => {
      const lines = cart
        .map((l) => ({ product: getProduct(l.productId), qty: l.qty }))
        .filter((l): l is { product: Product; qty: number } => Boolean(l.product));
      if (lines.length === 0) return null;
      const shipping = speed === "express" ? 9.99 : 0;
      const order: Order = {
        id: `MK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        placedAt: Date.now(),
        speed,
        customer,
        items: lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          price: l.product.price,
          qty: l.qty,
          image: l.product.images[0]!,
        })),
        total: lines.reduce((n, l) => n + l.product.price * l.qty, 0) + shipping,
        events: [{ stage: "placed", at: Date.now(), by: "auto" }],
      };
      setOrders((prev) => [order, ...prev]);
      setCart([]);
      saveOrder(order);
      for (const c of new Set(lines.map((l) => l.product.category))) void trackInteraction(c, "purchase");
      return order;
    },
    [cart, saveOrder],
  );

  const courierAction: StoreValue["courierAction"] = useCallback((orderId, stage, courier) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              manualStage: stage,
              manualAt: Date.now(),
              courier: courier || o.courier,
              events: [...o.events, { stage, at: Date.now(), by: "courier" as const }],
            }
          : o,
      ),
    );
  }, []);

  // Persist courier updates for the signed-in owner.
  useEffect(() => {
    if (!user || synced !== user.id) return;
    const t = setTimeout(() => {
      const manual = orders.filter((o) => o.manualAt && Date.now() - o.manualAt < 3000);
      manual.forEach(saveOrder);
    }, 300);
    return () => clearTimeout(t);
  }, [orders]);

  const value: StoreValue = {
    hydrated,
    cart,
    cartCount,
    cartSubtotal,
    cartDetailed,
    addToCart,
    setQty,
    removeFromCart,
    clearCart,
    orders,
    placeOrder,
    courierAction,
    now,
    wishlist,
    toggleWishlist,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

/** Stage the order is in right now: the later of the timed stage and any courier action. */
export function currentStage(order: Order, now: number): Stage {
  const sched = schedules[order.speed];
  const elapsed = (now - order.placedAt) / 1000;
  let timed: Stage = "placed";
  for (const s of STAGES) if (elapsed >= sched[s]) timed = s;
  const manual = order.manualStage;
  if (!manual) return timed;
  return STAGES.indexOf(manual) >= STAGES.indexOf(timed) ? manual : timed;
}

export function progress(order: Order, now: number): number {
  const stage = currentStage(order, now);
  if (stage === "delivered") return 1;
  const sched = schedules[order.speed];
  const elapsed = (now - order.placedAt) / 1000;
  return Math.max(0, Math.min(0.97, elapsed / sched.delivered));
}

export function etaSeconds(order: Order, now: number): number {
  const sched = schedules[order.speed];
  const remaining = order.placedAt + sched.delivered * 1000 - now;
  return Math.max(0, Math.round(remaining / 1000));
}

export function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
