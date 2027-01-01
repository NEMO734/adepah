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
  type Unsubscribe,
} from "firebase/firestore";

import { getFirebaseDb, isFirebaseConfigured } from "@/integrations/firebase/config";
import {
  DEFAULT_DEMO_COURIERS,
  DEFAULT_DUMMY_WAREHOUSES,
  createSampleShipments,
  type CourierProfile,
  type Shipment,
  type ShipmentEvent,
  type Warehouse,
} from "@/lib/logistics";

/**
 * =============================================================================
 * COEUR LOGISTICS — Unified Firestore + Local Demo Fallback Repository
 * =============================================================================
 * Collections:
 *   - warehouses/{warehouseId}
 *   - shipments/{trackingId}
 *   - shipments/{trackingId}/events/{eventId}  (append-only chain of custody)
 *   - users/{uid}
 */

export type UserRole = "customer" | "driver" | "warehouse_manager" | "admin";

export type UserProfile = {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedWarehouseId?: string | undefined;
  createdAt: number;
};

const LS_KEYS = {
  warehouses: "coeur.warehouses.v1",
  shipments: "coeur.shipments.v1",
  users: "coeur.users.v1",
  couriers: "coeur.couriers.v1",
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
    /* ignore */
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
// 1. WAREHOUSES (Dummy & Live Hubs)
// =============================================================================
export async function listWarehouses(): Promise<Warehouse[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "warehouses"));
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, "id">) }))
          .sort((a, b) => a.createdAt - b.createdAt);
        writeLS(LS_KEYS.warehouses, list);
        return list;
      }
    } catch {
      /* fallback */
    }
  }
  const local = readLS<Warehouse[] | null>(LS_KEYS.warehouses, null);
  if (local && local.length > 0) return local;
  writeLS(LS_KEYS.warehouses, DEFAULT_DUMMY_WAREHOUSES);
  return DEFAULT_DUMMY_WAREHOUSES;
}

export async function saveWarehouse(wh: Warehouse): Promise<Warehouse[]> {
  const current = await listWarehouses();
  const next = current.some((w) => w.id === wh.id)
    ? current.map((w) => (w.id === wh.id ? wh : w))
    : [...current, wh];
  writeLS(LS_KEYS.warehouses, next);

  const db = getFirebaseDb();
  if (db) {
    await setDoc(doc(db, "warehouses", wh.id), stripUndefined(wh as unknown as Record<string, unknown>), {
      merge: true,
    }).catch(() => {});
  }
  return next;
}

export async function deleteWarehouse(id: string): Promise<Warehouse[]> {
  const current = await listWarehouses();
  const next = current.filter((w) => w.id !== id);
  writeLS(LS_KEYS.warehouses, next);

  const db = getFirebaseDb();
  if (db) {
    await deleteDoc(doc(db, "warehouses", id)).catch(() => {});
  }
  return next;
}

export async function seedDummyWarehouses(): Promise<Warehouse[]> {
  writeLS(LS_KEYS.warehouses, DEFAULT_DUMMY_WAREHOUSES);
  const db = getFirebaseDb();
  if (db) {
    await Promise.all(
      DEFAULT_DUMMY_WAREHOUSES.map((w) =>
        setDoc(doc(db, "warehouses", w.id), stripUndefined(w as unknown as Record<string, unknown>), {
          merge: true,
        }).catch(() => {}),
      ),
    );
  }
  return DEFAULT_DUMMY_WAREHOUSES;
}

// =============================================================================
// 2. SHIPMENTS & APPEND-ONLY CHAIN-OF-CUSTODY EVENTS
// =============================================================================
export async function listShipments(warehouses: Warehouse[]): Promise<Shipment[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(query(collection(db, "shipments"), orderBy("createdAt", "desc")));
      if (!snap.empty) {
        const list = snap.docs.map((d) => d.data() as Shipment);
        writeLS(LS_KEYS.shipments, list);
        return list;
      }
    } catch {
      /* fallback */
    }
  }
  const local = readLS<Shipment[] | null>(LS_KEYS.shipments, null);
  if (local !== null) return local;
  const seeded = createSampleShipments(warehouses);
  writeLS(LS_KEYS.shipments, seeded);
  return seeded;
}

export async function getShipmentById(trackingId: string): Promise<Shipment | null> {
  const clean = trackingId.trim().toUpperCase();
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDoc(doc(db, "shipments", clean));
      if (snap.exists()) return snap.data() as Shipment;
    } catch {
      /* fallback */
    }
  }
  const local = readLS<Shipment[]>(LS_KEYS.shipments, []);
  return local.find((s) => s.trackingId.toUpperCase() === clean) ?? null;
}

export async function persistShipment(shipment: Shipment, newEvent?: ShipmentEvent): Promise<void> {
  const current = readLS<Shipment[]>(LS_KEYS.shipments, []);
  const next = current.some((s) => s.trackingId === shipment.trackingId)
    ? current.map((s) => (s.trackingId === shipment.trackingId ? shipment : s))
    : [shipment, ...current];
  writeLS(LS_KEYS.shipments, next);

  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, "shipments", shipment.trackingId),
      stripUndefined(shipment as unknown as Record<string, unknown>),
      { merge: true },
    );
    if (newEvent) {
      await setDoc(
        doc(db, "shipments", shipment.trackingId, "events", newEvent.id),
        stripUndefined(newEvent as unknown as Record<string, unknown>),
      );
    }
  } catch {
    /* localStorage stays up to date */
  }
}

export function subscribeShipments(onChange: (shipments: Shipment[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    return onSnapshot(
      query(collection(db, "shipments"), orderBy("createdAt", "desc")),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Shipment);
        writeLS(LS_KEYS.shipments, list);
        onChange(list);
      },
      () => {},
    );
  } catch {
    return null;
  }
}

export function subscribeWarehouses(onChange: (warehouses: Warehouse[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    return onSnapshot(
      collection(db, "warehouses"),
      (snap) => {
        if (snap.empty) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Warehouse, "id">) }))
          .sort((a, b) => a.createdAt - b.createdAt);
        writeLS(LS_KEYS.warehouses, list);
        onChange(list);
      },
      () => {},
    );
  } catch {
    return null;
  }
}

// =============================================================================
// 3. USERS & ROLES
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
  return readLS<Record<string, UserProfile>>(LS_KEYS.users, {})[uid] ?? null;
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const all = readLS<Record<string, UserProfile>>(LS_KEYS.users, {});
  all[profile.uid] = profile;
  writeLS(LS_KEYS.users, all);

  const db = getFirebaseDb();
  if (db) {
    await setDoc(doc(db, "users", profile.uid), stripUndefined(profile as unknown as Record<string, unknown>), {
      merge: true,
    }).catch(() => {});
  }
}

// =============================================================================
// 4. COURIERS (Applications, Approval, Live Online Availability)
// =============================================================================
export async function listCouriers(): Promise<CourierProfile[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "couriers"));
      if (!snap.empty) {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierProfile, "id">) }))
          .sort((a, b) => b.createdAt - a.createdAt);
        writeLS(LS_KEYS.couriers, list);
        return list;
      }
    } catch {
      /* fallback */
    }
  }
  const local = readLS<CourierProfile[] | null>(LS_KEYS.couriers, null);
  if (local && local.length > 0) return local;
  writeLS(LS_KEYS.couriers, DEFAULT_DEMO_COURIERS);
  return DEFAULT_DEMO_COURIERS;
}

export async function saveCourier(courier: CourierProfile): Promise<CourierProfile[]> {
  const current = await listCouriers();
  const next = current.some((c) => c.id === courier.id)
    ? current.map((c) => (c.id === courier.id ? courier : c))
    : [courier, ...current];
  writeLS(LS_KEYS.couriers, next);

  const db = getFirebaseDb();
  if (db) {
    await setDoc(
      doc(db, "couriers", courier.id),
      stripUndefined(courier as unknown as Record<string, unknown>),
      { merge: true },
    ).catch(() => {});
  }
  return next;
}

export function subscribeCouriers(onChange: (couriers: CourierProfile[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    return onSnapshot(
      collection(db, "couriers"),
      (snap) => {
        if (snap.empty) return;
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CourierProfile, "id">) }))
          .sort((a, b) => b.createdAt - a.createdAt);
        writeLS(LS_KEYS.couriers, list);
        onChange(list);
      },
      () => {},
    );
  } catch {
    return null;
  }
}

export function getBackendStatusLabel(): string {
  return isFirebaseConfigured ? "Live Firebase Firestore" : "Local Demo Mode";
}
