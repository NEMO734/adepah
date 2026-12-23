/**
 * =============================================================================
 * ADEPAH — Multi-Hub Warehouse, Proximity Dispatch, Chain-of-Custody,
 * Rerouting & In-Transit Cancellation (RTO) Domain Engine
 * =============================================================================
 */

export type Coordinates = {
  lat: number;
  lng: number;
};

export type Warehouse = {
  id: string;
  code: string;
  name: string;
  zone: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  active: boolean;
  capacity: number;
  activePackages: number;
  managerName: string;
  phone: string;
  isDummy?: boolean;
  createdAt: number;
};

export type ShipmentStatus =
  | "placed"
  | "at_warehouse"
  | "in_transit"
  | "out_for_delivery"
  | "rerouted"
  | "cancel_requested_rto"
  | "returned_to_origin"
  | "cancelled"
  | "delivered";

export const ACTIVE_PROGRESS_STAGES: ShipmentStatus[] = [
  "placed",
  "at_warehouse",
  "in_transit",
  "out_for_delivery",
  "delivered",
];

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  placed: "Order Created",
  at_warehouse: "Checked In at Warehouse",
  in_transit: "In Transit (Driver Custody)",
  out_for_delivery: "Out for Final Delivery",
  rerouted: "Rerouted Mid-Transit",
  cancel_requested_rto: "Cancel Requested — Return to Origin (RTO)",
  returned_to_origin: "Returned to Warehouse (RTO Complete)",
  cancelled: "Cancelled Before Dispatch",
  delivered: "Delivered",
};

export type CustodyActor = "system" | "customer" | "warehouse" | "driver" | "admin";

/**
 * Strictly append-only chain-of-custody record.
 * Never overwrite history — every scan, hub assignment, handoff, reroute, or RTO appends a new row.
 */
export type ShipmentEvent = {
  id: string;
  shipmentId: string;
  status: ShipmentStatus;
  warehouseId?: string | undefined;
  warehouseName?: string | undefined;
  driverId?: string | undefined;
  driverName?: string | undefined;
  lat?: number | undefined;
  lng?: number | undefined;
  timestamp: number;
  actor: CustodyActor;
  notes: string;
};

export type DeliveryDestination = {
  zoneId: string;
  label: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
};

export type RerouteAlert = {
  requestedAt: number;
  requestedBy: "customer" | "admin" | "driver";
  previousAddress: string;
  newDestination: DeliveryDestination;
  reason: string;
  acknowledgedByDriver?: boolean | undefined;
  acknowledgedAt?: number | undefined;
  recommendedHubId?: string | undefined;
  recommendedHubName?: string | undefined;
};

export type RtoAlert = {
  requestedAt: number;
  requestedBy: "customer" | "admin";
  reason: string;
  returnWarehouseId: string;
  returnWarehouseName: string;
  returnDistanceKm: number;
  completedAt?: number | undefined;
  completedByDriver?: string | undefined;
};

export type DeliveryZonePreset = {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
};

/** Common Ghana delivery zones with realistic GPS coordinates for instant proximity dispatch. */
export const DELIVERY_ZONES: DeliveryZonePreset[] = [
  { id: "upsa-madina", label: "UPSA / Madina Hostels", city: "Accra", lat: 5.6606, lng: -0.1656 },
  { id: "east-legon", label: "East Legon / Shiashie", city: "Accra", lat: 5.6358, lng: -0.1614 },
  { id: "legon-campus", label: "University of Ghana, Legon", city: "Accra", lat: 5.6506, lng: -0.1869 },
  { id: "airport-city", label: "Airport Residential / Dzorwulu", city: "Accra", lat: 5.6052, lng: -0.1717 },
  { id: "osu-central", label: "Osu / Accra Central", city: "Accra", lat: 5.556, lng: -0.182 },
  { id: "spintex", label: "Spintex Road / Baatsona", city: "Accra", lat: 5.6295, lng: -0.0985 },
  { id: "tema-c1", label: "Tema Community 1 / Harbour", city: "Tema", lat: 5.6698, lng: -0.0166 },
  { id: "kasoa", label: "Kasoa / Weija", city: "Central", lat: 5.5345, lng: -0.4168 },
  { id: "kumasi-adum", label: "Kumasi Adum / KNUST", city: "Kumasi", lat: 6.6885, lng: -1.6244 },
  { id: "takoradi", label: "Takoradi Market Circle", city: "Takoradi", lat: 4.8974, lng: -1.7554 },
];

/** Default dummy warehouses so the multi-hub engine works before renting physical hubs. */
export const DEFAULT_DUMMY_WAREHOUSES: Warehouse[] = [
  {
    id: "wh-acc-north",
    code: "HUB-ACC-N",
    name: "Accra North Hub (Madina / UPSA)",
    zone: "North Accra & Campus Corridor",
    address: "Boundary Rd, Madina Junction",
    city: "Accra",
    lat: 5.6682,
    lng: -0.1674,
    active: true,
    capacity: 250,
    activePackages: 38,
    managerName: "Kwame Mensah (Ops Lead)",
    phone: "+233240100101",
    isDummy: true,
    createdAt: 1730000000000,
  },
  {
    id: "wh-acc-central",
    code: "HUB-ACC-C",
    name: "Accra Central Hub (Osu / Airport)",
    zone: "Central Accra & Ministries",
    address: "Liberation Rd, Ringway Estates",
    city: "Accra",
    lat: 5.5731,
    lng: -0.1802,
    active: true,
    capacity: 400,
    activePackages: 112,
    managerName: "Ama Boateng (Hub Manager)",
    phone: "+233240100202",
    isDummy: true,
    createdAt: 1730000001000,
  },
  {
    id: "wh-tema-east",
    code: "HUB-TMA-E",
    name: "Spintex & Tema East Hub",
    zone: "Spintex, Sakumono & Tema Port",
    address: "Spintex Motorway Industrial Link",
    city: "Tema",
    lat: 5.6414,
    lng: -0.0622,
    active: true,
    capacity: 500,
    activePackages: 94,
    managerName: "Kojo Asare (Dispatch Chief)",
    phone: "+233240100303",
    isDummy: true,
    createdAt: 1730000002000,
  },
  {
    id: "wh-ksi-adum",
    code: "HUB-KSI-1",
    name: "Kumasi Ashanti Hub (Adum / KNUST)",
    zone: "Greater Kumasi & Ashanti Region",
    address: "Harper Rd, Adum",
    city: "Kumasi",
    lat: 6.6912,
    lng: -1.6178,
    active: true,
    capacity: 300,
    activePackages: 51,
    managerName: "Yaw Owusu (Regional Lead)",
    phone: "+233240100404",
    isDummy: true,
    createdAt: 1730000003000,
  },
];

/** Haversine great-circle distance in kilometers between two GPS points. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 10) / 10;
}

/** Resolve GPS coordinates from a selected delivery zone or fuzzy city/address match. */
export function resolveDestination(input: {
  zoneId?: string | undefined;
  address: string;
  city: string;
  customLat?: number | undefined;
  customLng?: number | undefined;
}): DeliveryDestination {
  const preset =
    DELIVERY_ZONES.find((z) => z.id === input.zoneId) ??
    DELIVERY_ZONES.find((z) =>
      `${input.address} ${input.city}`.toLowerCase().includes(z.city.toLowerCase()),
    ) ??
    DELIVERY_ZONES[0]!;

  return {
    zoneId: preset.id,
    label: preset.label,
    address: input.address.trim() || preset.label,
    city: input.city.trim() || preset.city,
    lat: Number.isFinite(input.customLat) ? Number(input.customLat) : preset.lat,
    lng: Number.isFinite(input.customLng) ? Number(input.customLng) : preset.lng,
  };
}

/**
 * Nearest-Warehouse Proximity Dispatch:
 * Picks the closest ACTIVE warehouse that has spare capacity (`activePackages < capacity`).
 * Falls back to closest active warehouse if all are full.
 */
export function assignNearestWarehouse(
  dest: Coordinates,
  warehouses: Warehouse[],
): { warehouse: Warehouse; distanceKm: number } | null {
  const active = warehouses.filter((w) => w.active);
  if (active.length === 0) return null;

  const withCapacity = active.filter((w) => w.activePackages < w.capacity);
  const candidates = withCapacity.length > 0 ? withCapacity : active;

  let best = candidates[0]!;
  let bestDist = haversineKm(dest, best);

  for (let i = 1; i < candidates.length; i++) {
    const w = candidates[i]!;
    const dist = haversineKm(dest, w);
    if (dist < bestDist) {
      best = w;
      bestDist = dist;
    }
  }

  return { warehouse: best, distanceKm: bestDist };
}

/**
 * Finds the best return warehouse when an in-transit package triggers Return-to-Origin (RTO).
 * Prefers the closest active hub to the driver/active destination (or the originating hub if still closest/active).
 */
export function selectRtoReturnHub(
  currentPos: Coordinates,
  originWarehouseId: string | undefined,
  warehouses: Warehouse[],
): { warehouse: Warehouse; distanceKm: number } | null {
  const nearest = assignNearestWarehouse(currentPos, warehouses);
  if (nearest) return nearest;
  const origin = warehouses.find((w) => w.id === originWarehouseId);
  if (origin) return { warehouse: origin, distanceKm: haversineKm(currentPos, origin) };
  return null;
}

/** Normalize legacy demo stages ("packed", "picked_up") into the unified logistics state machine. */
export function normalizeStatus(raw: string | undefined): ShipmentStatus {
  if (!raw) return "placed";
  if (raw === "packed") return "at_warehouse";
  if (raw === "picked_up") return "in_transit";
  if (raw in SHIPMENT_STATUS_LABEL) return raw as ShipmentStatus;
  return "placed";
}

/** Strict state-machine rules for cancellations and reroutes. */
export function canInstantCancel(status: ShipmentStatus): boolean {
  return status === "placed" || status === "at_warehouse";
}

export function requiresRtoCancel(status: ShipmentStatus): boolean {
  return status === "in_transit" || status === "out_for_delivery" || status === "rerouted";
}

export function canRequestReroute(status: ShipmentStatus): boolean {
  return (
    status === "placed" ||
    status === "at_warehouse" ||
    status === "in_transit" ||
    status === "out_for_delivery" ||
    status === "rerouted"
  );
}

export function isTerminalStatus(status: ShipmentStatus): boolean {
  return status === "delivered" || status === "cancelled" || status === "returned_to_origin";
}

export function createCustodyEvent(input: Omit<ShipmentEvent, "id" | "timestamp"> & { timestamp?: number }): ShipmentEvent {
  return {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: input.timestamp ?? Date.now(),
    ...input,
  };
}
