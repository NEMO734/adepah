import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getProduct, type Product } from "@/data/catalog";
import {
  appendShipmentEventToCloud,
  deleteWarehouse as dbDeleteWarehouse,
  listWarehouses as dbListWarehouses,
  loadCloudCart,
  saveCloudCart,
  saveOrderToCloud,
  saveWarehouse as dbSaveWarehouse,
  seedDummyWarehouses as dbSeedDummyWarehouses,
  subscribeToOrders,
} from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import {
  ACTIVE_PROGRESS_STAGES,
  DEFAULT_DUMMY_WAREHOUSES,
  SHIPMENT_STATUS_LABEL,
  assignNearestWarehouse,
  canInstantCancel,
  canRequestReroute,
  createCustodyEvent,
  isTerminalStatus,
  normalizeStatus,
  requiresRtoCancel,
  resolveDestination,
  selectRtoReturnHub,
  type DeliveryDestination,
  type RerouteAlert,
  type RtoAlert,
  type ShipmentEvent,
  type ShipmentStatus,
  type Warehouse,
} from "@/lib/logistics";
import { trackInteraction } from "@/lib/tracking";

export type CartLine = { productId: string; qty: number };

export type Stage = ShipmentStatus;

export const STAGES: Stage[] = ACTIVE_PROGRESS_STAGES;

export const stageLabel: Record<Stage, string> = SHIPMENT_STATUS_LABEL;

export type Speed = "standard" | "express";

/** Seconds after placement each physical stage is reached when no courier acts manually. */
export const schedules: Record<Speed, Record<"placed" | "at_warehouse" | "in_transit" | "out_for_delivery" | "delivered", number>> = {
  standard: { placed: 0, at_warehouse: 25, in_transit: 55, out_for_delivery: 95, delivered: 160 },
  express: { placed: 0, at_warehouse: 10, in_transit: 24, out_for_delivery: 45, delivered: 80 },
};

export type OrderItem = {
  productId: string;
  name: string;
  price: number;
  qty: number;
  image: string;
  isDigital?: boolean | undefined;
  fileFormat?: string | undefined;
  fileSizeLabel?: string | undefined;
};

export type PaymentStatus = "pending" | "pending_verification" | "paid" | "failed";
export type PaymentMethod = "paystack_momo" | "direct_momo";

export type Order = {
  id: string;
  userId?: string | undefined;
  placedAt: number;
  speed: Speed;
  customer: {
    name: string;
    email?: string | undefined;
    phone?: string | undefined;
    address: string;
    city: string;
    zoneId?: string | undefined;
  };
  items: OrderItem[];
  total: number;
  isDigitalOnly?: boolean | undefined;
  paymentMethod?: PaymentMethod | undefined;
  paymentStatus?: PaymentStatus | undefined;
  paymentReference?: string | undefined;
  momoNetwork?: "MTN" | "Telecel" | "AT" | undefined;
  momoPhone?: string | undefined;
  momoTxId?: string | undefined;
  paidAt?: number | undefined;

  // Multi-Hub Logistics & Chain-of-Custody fields
  originWarehouseId?: string | undefined;
  originWarehouseCode?: string | undefined;
  originWarehouseName?: string | undefined;
  dispatchDistanceKm?: number | undefined;
  originalDestination?: DeliveryDestination | undefined;
  activeDestination?: DeliveryDestination | undefined;
  rerouteAlert?: RerouteAlert | undefined;
  rtoAlert?: RtoAlert | undefined;
  proofOfDeliveryUrl?: string | undefined;
  proofOfDeliveryAt?: number | undefined;

  /** Stage forced by warehouse/courier/customer exception; overrides auto timer. */
  manualStage?: Stage | undefined;
  manualAt?: number | undefined;
  driverId?: string | undefined;
  courier?: string | undefined;
  /** Strictly append-only chain of custody audit log. */
  custodyEvents?: ShipmentEvent[] | undefined;
  /** Legacy lightweight events array kept for backwards compatibility. */
  events: { stage: Stage; at: number; by: "auto" | "courier" | "customer" | "warehouse" | "admin" | "driver" }[];
};

const CART_KEY = "adepah.cart.v1";
const ORDERS_KEY = "adepah.orders.v2";
const LEGACY_ORDERS_KEY = "marketly.orders.v1";
const WISH_KEY = "adepah.wishlist.v1";

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function hydrateOrder(raw: Order): Order {
  const manualStage = raw.manualStage ? normalizeStatus(raw.manualStage) : undefined;
  const events = (raw.events ?? []).map((ev) => ({
    ...ev,
    stage: normalizeStatus(ev.stage),
  }));
  const custodyEvents: ShipmentEvent[] =
    raw.custodyEvents && raw.custodyEvents.length > 0
      ? raw.custodyEvents
      : events.map((ev, i) =>
          createCustodyEvent({
            shipmentId: raw.id,
            status: ev.stage,
            warehouseId: raw.originWarehouseId,
            warehouseName: raw.originWarehouseName,
            driverName: raw.courier,
            actor: ev.by === "courier" ? "driver" : "system",
            timestamp: ev.at + i,
            notes: SHIPMENT_STATUS_LABEL[ev.stage],
          }),
        );

  return {
    ...raw,
    manualStage,
    events,
    custodyEvents,
  };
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

  // Warehouses (Dummy & Live Hubs)
  warehouses: Warehouse[];
  addOrUpdateWarehouse: (wh: Warehouse) => Promise<void>;
  removeWarehouse: (id: string) => Promise<void>;
  resetDummyWarehouses: () => Promise<void>;

  // Orders & Multi-Hub Logistics Actions
  orders: Order[];
  placeOrder: (input: {
    id?: string | undefined;
    customer: Order["customer"];
    speed: Speed;
    paymentMethod?: PaymentMethod | undefined;
    paymentStatus?: PaymentStatus | undefined;
    paymentReference?: string | undefined;
    momoNetwork?: "MTN" | "Telecel" | "AT" | undefined;
    momoPhone?: string | undefined;
    momoTxId?: string | undefined;
  }) => Order | null;
  confirmOrderPayment: (orderId: string, reference?: string) => void;
  courierAction: (
    orderId: string,
    stage: Stage,
    courier: string,
    options?: {
      driverId?: string | undefined;
      warehouseId?: string | undefined;
      notes?: string | undefined;
      podUrl?: string | undefined;
    },
  ) => void;
  requestReroute: (
    orderId: string,
    input: { zoneId: string; address: string; city: string; reason: string; actor: "customer" | "admin" | "driver" },
  ) => { ok: boolean; message: string };
  acknowledgeReroute: (orderId: string, courier: string, driverId?: string, dropAtHub?: boolean) => void;
  cancelOrRequestRto: (
    orderId: string,
    input: { reason: string; actor: "customer" | "admin" },
  ) => { ok: boolean; mode: "cancelled" | "rto" | "blocked"; message: string };
  completeRtoReturn: (orderId: string, courier: string, driverId?: string, notes?: string) => void;
  reassignWarehouse: (orderId: string, warehouseId: string, actor?: "admin" | "warehouse") => void;

  now: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, roles } = useAuth();
  const [hydrated, setHydrated] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>(DEFAULT_DUMMY_WAREHOUSES);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setCart(readLS<CartLine[]>(CART_KEY, readLS<CartLine[]>("marketly.cart.v1", [])));
    const storedOrders = readLS<Order[]>(ORDERS_KEY, readLS<Order[]>(LEGACY_ORDERS_KEY, []));
    setOrders(storedOrders.map(hydrateOrder));
    dbListWarehouses().then(setWarehouses).catch(() => {});
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  useEffect(() => {
    if (hydrated) localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders, hydrated]);

  // Delivery simulation clock
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Cross-tab sync (Customer tab <-> Courier tab <-> Admin/Warehouse tab)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ORDERS_KEY) setOrders(readLS<Order[]>(ORDERS_KEY, []).map(hydrateOrder));
      if (e.key === CART_KEY) setCart(readLS<CartLine[]>(CART_KEY, []));
      if (e.key === "adepah.warehouses.v1") dbListWarehouses().then(setWarehouses).catch(() => {});
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // ---- Firebase Cloud Sync (real-time onSnapshot when Firebase keys are configured) ----
  const [syncedUid, setSyncedUid] = useState<string | null>(null);

  useEffect(() => {
    if (!hydrated || !user) {
      setSyncedUid(null);
      return;
    }

    let cancelled = false;
    loadCloudCart(user.id).then((dbCart) => {
      if (cancelled) return;
      if (dbCart.length > 0) {
        setCart((local) => {
          const merged = new Map<string, number>(dbCart.map((r) => [r.productId, r.qty]));
          for (const l of local) merged.set(l.productId, Math.max(merged.get(l.productId) ?? 0, l.qty));
          return [...merged].map(([productId, qty]) => ({ productId, qty }));
        });
      }
      setSyncedUid(user.id);
    });

    const canSeeAll = roles.includes("admin") || roles.includes("driver");
    const unsub = subscribeToOrders<Order>(user.id, canSeeAll, (cloudOrders) => {
      if (cancelled || cloudOrders.length === 0) return;
      setOrders((local) => {
        const byId = new Map<string, Order>();
        for (const l of local) byId.set(l.id, l);
        for (const c of cloudOrders) byId.set(c.id, hydrateOrder(c));
        return [...byId.values()].sort((a, b) => b.placedAt - a.placedAt);
      });
    });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [user?.id, roles.join(","), hydrated]);

  useEffect(() => {
    if (!user || syncedUid !== user.id) return;
    const t = setTimeout(() => {
      void saveCloudCart(user.id, cart);
    }, 400);
    return () => clearTimeout(t);
  }, [cart, user?.id, syncedUid]);

  const persistOrder = useCallback(
    (order: Order, newEvent?: ShipmentEvent) => {
      void saveOrderToCloud(order, user?.id);
      if (newEvent) void appendShipmentEventToCloud(newEvent);
    },
    [user?.id],
  );

  // ---- Warehouse Management ----
  const addOrUpdateWarehouse = useCallback(async (wh: Warehouse) => {
    const next = await dbSaveWarehouse(wh);
    setWarehouses(next);
  }, []);

  const removeWarehouse = useCallback(async (id: string) => {
    const next = await dbDeleteWarehouse(id);
    setWarehouses(next);
  }, []);

  const resetDummyWarehouses = useCallback(async () => {
    const next = await dbSeedDummyWarehouses();
    setWarehouses(next);
  }, []);

  // ---- Wishlist ----
  const [wishlist, setWishlist] = useState<string[]>([]);
  useEffect(() => setWishlist(readLS<string[]>(WISH_KEY, readLS<string[]>("marketly.wishlist.v1", []))), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const has = prev.includes(productId);
        const next = has ? prev.filter((x) => x !== productId) : [...prev, productId];
        localStorage.setItem(WISH_KEY, JSON.stringify(next));
        if (!has) {
          const p = getProduct(productId);
          if (p) void trackInteraction(p.category, "wishlist", user?.id);
        }
        return next;
      });
    },
    [user?.id],
  );

  const addToCart = useCallback(
    (productId: string, qty = 1) => {
      const p = getProduct(productId);
      if (p) void trackInteraction(p.category, "cart", user?.id);
      setCart((prev) => {
        const found = prev.find((l) => l.productId === productId);
        if (found) return prev.map((l) => (l.productId === productId ? { ...l, qty: l.qty + qty } : l));
        return [...prev, { productId, qty }];
      });
    },
    [user?.id],
  );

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

  // ---- Order Creation with Automatic Nearest-Warehouse Proximity Dispatch ----
  const placeOrder: StoreValue["placeOrder"] = useCallback(
    ({ id, customer, speed, paymentMethod, paymentStatus, paymentReference, momoNetwork, momoPhone, momoTxId }) => {
      const lines = cart
        .map((l) => ({ product: getProduct(l.productId), qty: l.qty }))
        .filter((l): l is { product: Product; qty: number } => Boolean(l.product));
      if (lines.length === 0) return null;

      const isDigitalOnly = lines.every((l) => Boolean(l.product.isDigital || l.product.category === "digital-packs"));
      const shipping = isDigitalOnly ? 0 : speed === "express" ? 9.99 : 0;
      const status: PaymentStatus = paymentStatus ?? "pending";
      const nowTs = Date.now();
      const orderId = id || `ADP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      // Proximity dispatch for physical deliveries
      const dest = isDigitalOnly
        ? undefined
        : resolveDestination({
            zoneId: customer.zoneId,
            address: customer.address,
            city: customer.city,
          });
      const assigned = dest ? assignNearestWarehouse(dest, warehouses) : null;

      const initialStage: Stage = isDigitalOnly && status === "paid" ? "delivered" : "placed";
      const initialEvent = createCustodyEvent({
        shipmentId: orderId,
        status: initialStage,
        warehouseId: assigned?.warehouse.id,
        warehouseName: assigned?.warehouse.name,
        lat: assigned?.warehouse.lat ?? dest?.lat,
        lng: assigned?.warehouse.lng ?? dest?.lng,
        actor: "system",
        timestamp: nowTs,
        notes: isDigitalOnly
          ? "Digital pack order created."
          : assigned
            ? `Auto-dispatched to nearest hub: ${assigned.warehouse.name} (${assigned.warehouse.code}, ${assigned.distanceKm} km from ${dest?.label}).`
            : "Order created awaiting manual warehouse assignment.",
      });

      const order: Order = {
        id: orderId,
        userId: user?.id,
        placedAt: nowTs,
        speed,
        customer,
        items: lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          price: l.product.price,
          qty: l.qty,
          image: l.product.images[0]!,
          isDigital: Boolean(l.product.isDigital || l.product.category === "digital-packs"),
          fileFormat: l.product.fileFormat,
          fileSizeLabel: l.product.fileSizeLabel,
        })),
        total: lines.reduce((n, l) => n + l.product.price * l.qty, 0) + shipping,
        isDigitalOnly,
        paymentMethod: paymentMethod ?? "paystack_momo",
        paymentStatus: status,
        paymentReference,
        momoNetwork,
        momoPhone,
        momoTxId,
        paidAt: status === "paid" ? nowTs : undefined,

        originWarehouseId: assigned?.warehouse.id,
        originWarehouseCode: assigned?.warehouse.code,
        originWarehouseName: assigned?.warehouse.name,
        dispatchDistanceKm: assigned?.distanceKm,
        originalDestination: dest,
        activeDestination: dest,

        manualStage: isDigitalOnly && status === "paid" ? "delivered" : undefined,
        manualAt: isDigitalOnly && status === "paid" ? nowTs : undefined,
        custodyEvents: [initialEvent],
        events: [{ stage: initialStage, at: nowTs, by: "auto" }],
      };

      setOrders((prev) => [order, ...prev]);
      setCart([]);
      persistOrder(order, initialEvent);

      // Increment activePackages counter on the assigned warehouse
      if (assigned) {
        void addOrUpdateWarehouse({
          ...assigned.warehouse,
          activePackages: assigned.warehouse.activePackages + 1,
        });
      }

      for (const c of new Set(lines.map((l) => l.product.category))) {
        void trackInteraction(c, "purchase", user?.id);
      }
      return order;
    },
    [cart, warehouses, user?.id, persistOrder, addOrUpdateWarehouse],
  );

  const confirmOrderPayment: StoreValue["confirmOrderPayment"] = useCallback(
    (orderId, reference) => {
      const nowTs = Date.now();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const ev = o.isDigitalOnly
            ? createCustodyEvent({
                shipmentId: o.id,
                status: "delivered",
                actor: "system",
                timestamp: nowTs,
                notes: `MoMo payment confirmed (${reference || o.paymentReference || "verified"}). Digital vault unlocked.`,
              })
            : undefined;
          const updated: Order = {
            ...o,
            paymentStatus: "paid",
            paymentReference: reference || o.paymentReference,
            paidAt: nowTs,
            ...(ev
              ? {
                  manualStage: "delivered",
                  manualAt: nowTs,
                  custodyEvents: [...(o.custodyEvents ?? []), ev],
                  events: [...o.events, { stage: "delivered", at: nowTs, by: "auto" as const }],
                }
              : {}),
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );
    },
    [persistOrder],
  );

  const courierAction: StoreValue["courierAction"] = useCallback(
    (orderId, stage, courier, options) => {
      const nowTs = Date.now();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const wh = warehouses.find((w) => w.id === (options?.warehouseId || o.originWarehouseId));
          const ev = createCustodyEvent({
            shipmentId: o.id,
            status: stage,
            warehouseId: wh?.id ?? o.originWarehouseId,
            warehouseName: wh?.name ?? o.originWarehouseName,
            driverId: options?.driverId || o.driverId || "DRV-01",
            driverName: courier || o.courier,
            lat: stage === "delivered" ? o.activeDestination?.lat : wh?.lat,
            lng: stage === "delivered" ? o.activeDestination?.lng : wh?.lng,
            actor: stage === "at_warehouse" ? "warehouse" : "driver",
            timestamp: nowTs,
            notes:
              options?.notes ||
              `${SHIPMENT_STATUS_LABEL[stage]} — custody verified by ${courier || "Courier"}${options?.podUrl ? " (Proof of Delivery photo uploaded to Cloudflare R2)" : ""}.`,
          });

          const updated: Order = {
            ...o,
            manualStage: stage,
            manualAt: nowTs,
            driverId: options?.driverId || o.driverId || "DRV-01",
            courier: courier || o.courier,
            proofOfDeliveryUrl: options?.podUrl || o.proofOfDeliveryUrl,
            proofOfDeliveryAt: options?.podUrl ? nowTs : o.proofOfDeliveryAt,
            custodyEvents: [...(o.custodyEvents ?? []), ev],
            events: [...o.events, { stage, at: nowTs, by: "courier" as const }],
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );
    },
    [warehouses, persistOrder],
  );

  // ---- Mid-Transit Rerouting Engine (Append-Only History!) ----
  const requestReroute: StoreValue["requestReroute"] = useCallback(
    (orderId, { zoneId, address, city, reason, actor }) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, message: "Order not found." };

      const liveStage = currentStage(target, Date.now());
      if (!canRequestReroute(liveStage)) {
        return {
          ok: false,
          message: `Cannot reroute a shipment currently in "${SHIPMENT_STATUS_LABEL[liveStage]}".`,
        };
      }

      const newDest = resolveDestination({ zoneId, address, city });
      const recHub = assignNearestWarehouse(newDest, warehouses);
      const nowTs = Date.now();
      const prevAddr = `${target.activeDestination?.address ?? target.customer.address}, ${target.activeDestination?.city ?? target.customer.city}`;

      const rerouteAlert: RerouteAlert = {
        requestedAt: nowTs,
        requestedBy: actor,
        previousAddress: prevAddr,
        newDestination: newDest,
        reason: reason.trim() || "Customer requested drop-off address change",
        acknowledgedByDriver: false,
        recommendedHubId: recHub?.warehouse.id,
        recommendedHubName: recHub?.warehouse.name,
      };

      const nextStage: Stage =
        liveStage === "placed" || liveStage === "at_warehouse" ? liveStage : "rerouted";

      const ev = createCustodyEvent({
        shipmentId: orderId,
        status: "rerouted",
        warehouseId: recHub?.warehouse.id ?? target.originWarehouseId,
        warehouseName: recHub?.warehouse.name ?? target.originWarehouseName,
        driverId: target.driverId,
        driverName: target.courier,
        lat: newDest.lat,
        lng: newDest.lng,
        actor,
        timestamp: nowTs,
        notes: `REROUTED from "${prevAddr}" to "${newDest.address}, ${newDest.city}" (${newDest.label}). Reason: ${rerouteAlert.reason}. Nearest hub: ${recHub?.warehouse.name ?? "Current Hub"} (${recHub?.distanceKm ?? 0} km).`,
      });

      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const updated: Order = {
            ...o,
            originalDestination: o.originalDestination ?? resolveDestination({ address: o.customer.address, city: o.customer.city, zoneId: o.customer.zoneId }),
            activeDestination: newDest,
            customer: { ...o.customer, address: newDest.address, city: newDest.city, zoneId: newDest.zoneId },
            // If not yet picked up by driver, auto-reassign to closer warehouse immediately
            ...(liveStage === "placed" || liveStage === "at_warehouse"
              ? {
                  originWarehouseId: recHub?.warehouse.id ?? o.originWarehouseId,
                  originWarehouseCode: recHub?.warehouse.code ?? o.originWarehouseCode,
                  originWarehouseName: recHub?.warehouse.name ?? o.originWarehouseName,
                  dispatchDistanceKm: recHub?.distanceKm ?? o.dispatchDistanceKm,
                }
              : {
                  manualStage: nextStage,
                  manualAt: nowTs,
                  rerouteAlert,
                }),
            custodyEvents: [...(o.custodyEvents ?? []), ev],
            events: [...o.events, { stage: "rerouted", at: nowTs, by: actor }],
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );

      return {
        ok: true,
        message:
          liveStage === "placed" || liveStage === "at_warehouse"
            ? `Destination updated & reassigned to ${recHub?.warehouse.name ?? "nearest hub"} before dispatch.`
            : `Live REROUTE alert pushed to driver! New destination: ${newDest.address}, ${newDest.city}.`,
      };
    },
    [orders, warehouses, persistOrder],
  );

  const acknowledgeReroute: StoreValue["acknowledgeReroute"] = useCallback(
    (orderId, courier, driverId, dropAtHub) => {
      const nowTs = Date.now();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId || !o.rerouteAlert) return o;
          const nextStage: Stage = dropAtHub ? "at_warehouse" : "out_for_delivery";
          const targetHubId = dropAtHub ? o.rerouteAlert.recommendedHubId || o.originWarehouseId : o.originWarehouseId;
          const targetHubName = dropAtHub ? o.rerouteAlert.recommendedHubName || o.originWarehouseName : o.originWarehouseName;

          const ev = createCustodyEvent({
            shipmentId: o.id,
            status: nextStage,
            warehouseId: targetHubId,
            warehouseName: targetHubName,
            driverId: driverId || o.driverId || "DRV-01",
            driverName: courier,
            lat: o.activeDestination?.lat,
            lng: o.activeDestination?.lng,
            actor: "driver",
            timestamp: nowTs,
            notes: dropAtHub
              ? `Driver ${courier} dropped rerouted package at ${targetHubName} for re-sorting.`
              : `Driver ${courier} accepted reroute and is en route to new destination: ${o.activeDestination?.address}, ${o.activeDestination?.city}.`,
          });

          const updated: Order = {
            ...o,
            originWarehouseId: targetHubId,
            originWarehouseName: targetHubName,
            manualStage: nextStage,
            manualAt: nowTs,
            driverId: driverId || o.driverId || "DRV-01",
            courier,
            rerouteAlert: {
              ...o.rerouteAlert,
              acknowledgedByDriver: true,
              acknowledgedAt: nowTs,
            },
            custodyEvents: [...(o.custodyEvents ?? []), ev],
            events: [...o.events, { stage: nextStage, at: nowTs, by: "courier" }],
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );
    },
    [persistOrder],
  );

  // ---- In-Transit Cancellation State Machine (Instant Cancel vs CANCELLED_RTO) ----
  const cancelOrRequestRto: StoreValue["cancelOrRequestRto"] = useCallback(
    (orderId, { reason, actor }) => {
      const target = orders.find((o) => o.id === orderId);
      if (!target) return { ok: false, mode: "blocked", message: "Order not found." };

      const liveStage = currentStage(target, Date.now());
      const nowTs = Date.now();

      // Case 1: Still at warehouse / not yet with driver -> Instant Cancel
      if (canInstantCancel(liveStage)) {
        const ev = createCustodyEvent({
          shipmentId: orderId,
          status: "cancelled",
          warehouseId: target.originWarehouseId,
          warehouseName: target.originWarehouseName,
          actor,
          timestamp: nowTs,
          notes: `INSTANT CANCEL before driver pickup. Restocked at ${target.originWarehouseName ?? "Origin Hub"}. Reason: ${reason || "Customer cancelled"}.`,
        });

        setOrders((prev) =>
          prev.map((o) => {
            if (o.id !== orderId) return o;
            const updated: Order = {
              ...o,
              manualStage: "cancelled",
              manualAt: nowTs,
              custodyEvents: [...(o.custodyEvents ?? []), ev],
              events: [...o.events, { stage: "cancelled", at: nowTs, by: actor }],
            };
            persistOrder(updated, ev);
            return updated;
          }),
        );

        return {
          ok: true,
          mode: "cancelled",
          message: "Order cancelled instantly before driver pickup. Inventory released at hub.",
        };
      }

      // Case 2: Already in transit with driver -> Trigger Return-to-Origin (RTO) alert!
      if (requiresRtoCancel(liveStage)) {
        const pos = target.activeDestination ?? { lat: 5.6037, lng: -0.187 };
        const returnHub = selectRtoReturnHub(pos, target.originWarehouseId, warehouses);
        const rtoAlert: RtoAlert = {
          requestedAt: nowTs,
          requestedBy: actor,
          reason: reason.trim() || "Customer cancelled order while in transit",
          returnWarehouseId: returnHub?.warehouse.id ?? target.originWarehouseId ?? "wh-acc-central",
          returnWarehouseName: returnHub?.warehouse.name ?? target.originWarehouseName ?? "Origin Warehouse",
          returnDistanceKm: returnHub?.distanceKm ?? 0,
        };

        const ev = createCustodyEvent({
          shipmentId: orderId,
          status: "cancel_requested_rto",
          warehouseId: rtoAlert.returnWarehouseId,
          warehouseName: rtoAlert.returnWarehouseName,
          driverId: target.driverId,
          driverName: target.courier,
          lat: pos.lat,
          lng: pos.lng,
          actor,
          timestamp: nowTs,
          notes: `CANCELLED_RTO TRIGGERED IN TRANSIT — Driver ${target.courier || "(Assigned Courier)"} instructed to return package to ${rtoAlert.returnWarehouseName} (${rtoAlert.returnDistanceKm} km). Reason: ${rtoAlert.reason}.`,
        });

        setOrders((prev) =>
          prev.map((o) => {
            if (o.id !== orderId) return o;
            const updated: Order = {
              ...o,
              manualStage: "cancel_requested_rto",
              manualAt: nowTs,
              rtoAlert,
              custodyEvents: [...(o.custodyEvents ?? []), ev],
              events: [...o.events, { stage: "cancel_requested_rto", at: nowTs, by: actor }],
            };
            persistOrder(updated, ev);
            return updated;
          }),
        );

        return {
          ok: true,
          mode: "rto",
          message: `Package is already with a driver! Triggered Return-to-Origin (RTO) alert — driver instructed to return parcel to ${rtoAlert.returnWarehouseName}.`,
        };
      }

      return {
        ok: false,
        mode: "blocked",
        message: `Order cannot be cancelled in "${SHIPMENT_STATUS_LABEL[liveStage]}" state.`,
      };
    },
    [orders, warehouses, persistOrder],
  );

  const completeRtoReturn: StoreValue["completeRtoReturn"] = useCallback(
    (orderId, courier, driverId, notes) => {
      const nowTs = Date.now();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const hubId = o.rtoAlert?.returnWarehouseId ?? o.originWarehouseId;
          const hubName = o.rtoAlert?.returnWarehouseName ?? o.originWarehouseName ?? "Warehouse Hub";
          const ev = createCustodyEvent({
            shipmentId: o.id,
            status: "returned_to_origin",
            warehouseId: hubId,
            warehouseName: hubName,
            driverId: driverId || o.driverId || "DRV-01",
            driverName: courier,
            actor: "driver",
            timestamp: nowTs,
            notes:
              notes?.trim() ||
              `RTO COMPLETE — Driver ${courier} handed cancelled package back to ${hubName}. Chain of custody closed cleanly.`,
          });

          const updated: Order = {
            ...o,
            manualStage: "returned_to_origin",
            manualAt: nowTs,
            driverId: driverId || o.driverId || "DRV-01",
            courier,
            rtoAlert: o.rtoAlert
              ? { ...o.rtoAlert, completedAt: nowTs, completedByDriver: courier }
              : undefined,
            custodyEvents: [...(o.custodyEvents ?? []), ev],
            events: [...o.events, { stage: "returned_to_origin", at: nowTs, by: "courier" }],
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );
    },
    [persistOrder],
  );

  const reassignWarehouse: StoreValue["reassignWarehouse"] = useCallback(
    (orderId, warehouseId, actor = "admin") => {
      const hub = warehouses.find((w) => w.id === warehouseId);
      if (!hub) return;
      const nowTs = Date.now();
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          const ev = createCustodyEvent({
            shipmentId: o.id,
            status: currentStage(o, nowTs),
            warehouseId: hub.id,
            warehouseName: hub.name,
            lat: hub.lat,
            lng: hub.lng,
            actor,
            timestamp: nowTs,
            notes: `Dispatcher reassigned origin hub to ${hub.name} (${hub.code}).`,
          });
          const updated: Order = {
            ...o,
            originWarehouseId: hub.id,
            originWarehouseCode: hub.code,
            originWarehouseName: hub.name,
            custodyEvents: [...(o.custodyEvents ?? []), ev],
          };
          persistOrder(updated, ev);
          return updated;
        }),
      );
    },
    [warehouses, persistOrder],
  );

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
    warehouses,
    addOrUpdateWarehouse,
    removeWarehouse,
    resetDummyWarehouses,
    orders,
    placeOrder,
    confirmOrderPayment,
    courierAction,
    requestReroute,
    acknowledgeReroute,
    cancelOrRequestRto,
    completeRtoReturn,
    reassignWarehouse,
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

/**
 * Computes the live shipment status.
 * Exception/terminal manual states (cancelled, cancel_requested_rto, returned_to_origin, rerouted)
 * freeze the auto-simulation timer so packages NEVER silently auto-deliver while cancelled or rerouting!
 */
export function currentStage(order: Order, now: number): Stage {
  const manual = order.manualStage ? normalizeStatus(order.manualStage) : undefined;
  if (
    manual &&
    (isTerminalStatus(manual) || manual === "cancel_requested_rto" || manual === "rerouted")
  ) {
    return manual;
  }

  const sched = schedules[order.speed];
  const elapsed = (now - order.placedAt) / 1000;
  let timed: Stage = "placed";
  for (const s of ACTIVE_PROGRESS_STAGES) {
    if (s in sched && elapsed >= sched[s as keyof typeof sched]) {
      timed = s;
    }
  }
  if (!manual) return timed;
  return ACTIVE_PROGRESS_STAGES.indexOf(manual) >= ACTIVE_PROGRESS_STAGES.indexOf(timed)
    ? manual
    : timed;
}

export function progress(order: Order, now: number): number {
  const stage = currentStage(order, now);
  if (stage === "delivered") return 1;
  if (stage === "cancelled" || stage === "returned_to_origin") return 0;
  if (stage === "cancel_requested_rto") return 0.5;
  if (stage === "rerouted") return 0.65;
  const sched = schedules[order.speed];
  const elapsed = (now - order.placedAt) / 1000;
  return Math.max(0, Math.min(0.97, elapsed / sched.delivered));
}

export function etaSeconds(order: Order, now: number): number {
  const stage = currentStage(order, now);
  if (isTerminalStatus(stage) || stage === "cancel_requested_rto") return 0;
  const sched = schedules[order.speed];
  const remaining = order.placedAt + sched.delivered * 1000 - now;
  return Math.max(0, Math.round(remaining / 1000));
}

export function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
