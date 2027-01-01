/**
 * =============================================================================
 * COEUR LOGISTICS — Multi-Hub Warehouse, Proximity Dispatch, Chain-of-Custody,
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
  | "CREATED"
  | "AT_WAREHOUSE"
  | "IN_TRANSIT"
  | "OUT_FOR_DELIVERY"
  | "REROUTED"
  | "CANCEL_REQUESTED_RTO"
  | "RETURNED_TO_ORIGIN"
  | "CANCELLED"
  | "DELIVERED";

export const STANDARD_FLOW: ShipmentStatus[] = [
  "CREATED",
  "AT_WAREHOUSE",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const STATUS_META: Record<
  ShipmentStatus,
  { label: string; shortLabel: string; badgeClass: string; dotClass: string }
> = {
  CREATED: {
    label: "Created",
    shortLabel: "Created",
    badgeClass: "border-slate-500/40 bg-slate-500/15 text-slate-200",
    dotClass: "bg-slate-400",
  },
  AT_WAREHOUSE: {
    label: "At Warehouse",
    shortLabel: "At Hub",
    badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
  },
  IN_TRANSIT: {
    label: "In Transit",
    shortLabel: "In Transit",
    badgeClass: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for Delivery",
    shortLabel: "Out for Delivery",
    badgeClass: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
    dotClass: "bg-cyan-400",
  },
  REROUTED: {
    label: "Rerouted Mid-Transit",
    shortLabel: "Rerouted",
    badgeClass: "border-amber-500/50 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
  },
  CANCEL_REQUESTED_RTO: {
    label: "Cancel Requested (RTO)",
    shortLabel: "RTO Active",
    badgeClass: "border-rose-500/50 bg-rose-500/20 text-rose-300",
    dotClass: "bg-rose-500",
  },
  RETURNED_TO_ORIGIN: {
    label: "Returned to Warehouse",
    shortLabel: "RTO Closed",
    badgeClass: "border-orange-500/40 bg-orange-500/15 text-orange-300",
    dotClass: "bg-orange-400",
  },
  CANCELLED: {
    label: "Cancelled Pre-Dispatch",
    shortLabel: "Cancelled",
    badgeClass: "border-slate-600/50 bg-slate-700/30 text-slate-400",
    dotClass: "bg-slate-500",
  },
  DELIVERED: {
    label: "Delivered",
    shortLabel: "Delivered",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400",
  },
};

export type CustodyActor = "system" | "customer" | "warehouse" | "driver" | "admin";

/**
 * Strictly append-only chain-of-custody record.
 * Never overwrite history — every intake, hub dispatch, scan, reroute, or RTO appends a new event.
 */
export type ShipmentEvent = {
  id: string;
  trackingId: string;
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

export type CourierApprovalStatus = "pending" | "approved" | "suspended";

export type CourierVehicleType = "motorcycle" | "car" | "van";

export type CourierProfile = {
  id: string;
  uid?: string | undefined;
  code: string;
  fullName: string;
  email: string;
  phone: string;
  vehicleType: CourierVehicleType;
  vehiclePlate: string;
  city: string;
  zoneId: string;
  lat: number;
  lng: number;
  experience: string;
  approvalStatus: CourierApprovalStatus;
  isOnline: boolean;
  busyTrackingId?: string | undefined;
  rating: number;
  completedDeliveries: number;
  earningsGhs: number;
  licensePhotoUrl?: string | undefined;
  createdAt: number;
  updatedAt: number;
};

export const DEFAULT_DEMO_COURIERS: CourierProfile[] = [
  {
    id: "cour-1b77a455",
    uid: "demo-courier-eric",
    code: "1B77A455",
    fullName: "Eric Mensah",
    email: "eric.rider@coeur.logistics",
    phone: "024 411 2233",
    vehicleType: "motorcycle",
    vehiclePlate: "M-24-8821",
    city: "Accra",
    zoneId: "upsa-madina",
    lat: 5.6542,
    lng: -0.1691,
    experience: "3+ years",
    approvalStatus: "approved",
    isOnline: true,
    rating: 4.9,
    completedDeliveries: 148,
    earningsGhs: 4120,
    createdAt: 1730000100000,
    updatedAt: 1730000100000,
  },
  {
    id: "cour-1d4ed760",
    uid: "demo-courier-ama",
    code: "1D4ED760",
    fullName: "Ama Serwaa",
    email: "ama.driver@coeur.logistics",
    phone: "055 882 1044",
    vehicleType: "car",
    vehiclePlate: "GR 4812-24",
    city: "Accra",
    zoneId: "airport-city",
    lat: 5.6124,
    lng: -0.1755,
    experience: "1–3 years",
    approvalStatus: "approved",
    isOnline: true,
    rating: 4.8,
    completedDeliveries: 92,
    earningsGhs: 5640,
    createdAt: 1730000200000,
    updatedAt: 1730000200000,
  },
  {
    id: "cour-9f32c118",
    uid: "demo-courier-kwesi",
    code: "9F32C118",
    fullName: "Kwesi Appiah",
    email: "kwesi.van@coeur.logistics",
    phone: "020 773 9120",
    vehicleType: "van",
    vehiclePlate: "GT 9031-23",
    city: "Accra",
    zoneId: "spintex",
    lat: 5.6318,
    lng: -0.1142,
    experience: "3+ years",
    approvalStatus: "approved",
    isOnline: true,
    rating: 4.9,
    completedDeliveries: 64,
    earningsGhs: 7850,
    createdAt: 1730000300000,
    updatedAt: 1730000300000,
  },
  {
    id: "cour-5a81e209",
    uid: "demo-courier-kofi",
    code: "5A81E209",
    fullName: "Kofi Boateng",
    email: "kofi.apply@coeur.logistics",
    phone: "054 309 4412",
    vehicleType: "motorcycle",
    vehiclePlate: "M-25-1104",
    city: "Accra",
    zoneId: "east-legon",
    lat: 5.6365,
    lng: -0.1588,
    experience: "1–3 years",
    approvalStatus: "pending",
    isOnline: false,
    rating: 5.0,
    completedDeliveries: 0,
    earningsGhs: 0,
    createdAt: 1730000400000,
    updatedAt: 1730000400000,
  },
];

export type Shipment = {
  trackingId: string;
  status: ShipmentStatus;
  priority: "standard" | "express";
  sender: {
    name: string;
    phone: string;
    pickupAddress: string;
    pickupZoneId?: string | undefined;
    pickupLat?: number | undefined;
    pickupLng?: number | undefined;
  };
  receiver: {
    name: string;
    phone: string;
  };
  packageInfo: {
    description: string;
    weightKg: number;
    category: string;
    photoUrl?: string | undefined;
  };
  originWarehouseId: string;
  originWarehouseCode: string;
  originWarehouseName: string;
  dispatchDistanceKm: number;
  routeDistanceKm?: number | undefined;
  estimatedDurationMin?: number | undefined;
  quotedPriceGhs?: number | undefined;
  vehicleType?: CourierVehicleType | undefined;
  originalDestination: DeliveryDestination;
  activeDestination: DeliveryDestination;
  driverId?: string | undefined;
  driverName?: string | undefined;
  driverVehiclePlate?: string | undefined;
  rerouteAlert?: RerouteAlert | undefined;
  rtoAlert?: RtoAlert | undefined;
  proofOfDeliveryUrl?: string | undefined;
  proofOfDeliveryAt?: number | undefined;
  createdByUid?: string | undefined;
  createdAt: number;
  updatedAt: number;
  /** Strictly append-only chain of custody audit trail. */
  events: ShipmentEvent[];
};

export type DeliveryZonePreset = {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
};

export const DELIVERY_ZONES: DeliveryZonePreset[] = [
  { id: "upsa-madina", label: "UPSA / Madina", city: "Accra", lat: 5.6606, lng: -0.1656 },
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
    managerName: "Kwame Mensah",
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
    managerName: "Ama Boateng",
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
    managerName: "Kojo Asare",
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
    managerName: "Yaw Owusu",
    phone: "+233240100404",
    isDummy: true,
    createdAt: 1730000003000,
  },
];

/** Haversine great-circle distance in kilometers. */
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

/** Picks closest ACTIVE warehouse with spare capacity (`activePackages < capacity`). */
export function assignNearestWarehouse(
  dest: Coordinates,
  warehouses: Warehouse[],
): { warehouse: Warehouse; distanceKm: number } | null {
  const active = warehouses.filter((w) => w.active);
  if (active.length === 0) return null;

  const withCap = active.filter((w) => w.activePackages < w.capacity);
  const candidates = withCap.length > 0 ? withCap : active;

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

/** Finds closest active return hub for an in-transit RTO cancellation. */
export function selectRtoReturnHub(
  currentPos: Coordinates,
  originWarehouseId: string,
  warehouses: Warehouse[],
): { warehouse: Warehouse; distanceKm: number } | null {
  const nearest = assignNearestWarehouse(currentPos, warehouses);
  if (nearest) return nearest;
  const origin = warehouses.find((w) => w.id === originWarehouseId);
  return origin ? { warehouse: origin, distanceKm: haversineKm(currentPos, origin) } : null;
}

export function canInstantCancel(status: ShipmentStatus): boolean {
  return status === "CREATED" || status === "AT_WAREHOUSE";
}

export function requiresRtoCancel(status: ShipmentStatus): boolean {
  return status === "IN_TRANSIT" || status === "OUT_FOR_DELIVERY" || status === "REROUTED";
}

export function canRequestReroute(status: ShipmentStatus): boolean {
  return (
    status === "CREATED" ||
    status === "AT_WAREHOUSE" ||
    status === "IN_TRANSIT" ||
    status === "OUT_FOR_DELIVERY" ||
    status === "REROUTED"
  );
}

export function isTerminalStatus(status: ShipmentStatus): boolean {
  return status === "DELIVERED" || status === "CANCELLED" || status === "RETURNED_TO_ORIGIN";
}

export function generateTrackingId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += chars[Math.floor(Math.random() * chars.length)];
  return `CR-${suffix}`;
}

export function createCustodyEvent(
  input: Omit<ShipmentEvent, "id" | "timestamp"> & { timestamp?: number },
): ShipmentEvent {
  return {
    id: `evt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: input.timestamp ?? Date.now(),
    ...input,
  };
}

/** Creates 3 realistic demo shipments across hubs so Ops, Driver & Tracking are immediately testable. */
export function createSampleShipments(warehouses: Warehouse[]): Shipment[] {
  const now = Date.now();
  const hNorth = warehouses.find((w) => w.id === "wh-acc-north") ?? warehouses[0]!;
  const hCentral = warehouses.find((w) => w.id === "wh-acc-central") ?? warehouses[0]!;
  const hEast = warehouses.find((w) => w.id === "wh-tema-east") ?? warehouses[0]!;

  const d1 = resolveDestination({ zoneId: "upsa-madina", address: "UPSA Hostel Block B, Rm 204", city: "Accra" });
  const d2 = resolveDestination({ zoneId: "osu-central", address: "Oxford Street, Plot 14", city: "Accra" });
  const d3 = resolveDestination({ zoneId: "tema-c1", address: "Community 1, Meridian Rd", city: "Tema" });

  return [
    {
      trackingId: "CR-842KLP",
      status: "IN_TRANSIT",
      priority: "express",
      sender: { name: "Kofi Mensah", phone: "+233244112233", pickupAddress: "Madina Market Annex" },
      receiver: { name: "Abena Osei", phone: "+233551234567" },
      packageInfo: { description: "Laptop & Studio Audio Interface", weightKg: 3.4, category: "Electronics" },
      originWarehouseId: hNorth.id,
      originWarehouseCode: hNorth.code,
      originWarehouseName: hNorth.name,
      dispatchDistanceKm: haversineKm(d1, hNorth),
      originalDestination: d1,
      activeDestination: d1,
      driverId: "DRV-01",
      driverName: "Emmanuel Tetteh",
      createdAt: now - 45 * 60_000,
      updatedAt: now - 12 * 60_000,
      events: [
        createCustodyEvent({
          trackingId: "CR-842KLP",
          status: "CREATED",
          warehouseId: hNorth.id,
          warehouseName: hNorth.name,
          lat: hNorth.lat,
          lng: hNorth.lng,
          actor: "system",
          timestamp: now - 45 * 60_000,
          notes: `Shipment created. Auto-assigned nearest hub: ${hNorth.name} (${haversineKm(d1, hNorth)} km).`,
        }),
        createCustodyEvent({
          trackingId: "CR-842KLP",
          status: "AT_WAREHOUSE",
          warehouseId: hNorth.id,
          warehouseName: hNorth.name,
          lat: hNorth.lat,
          lng: hNorth.lng,
          actor: "warehouse",
          timestamp: now - 28 * 60_000,
          notes: `Checked into ${hNorth.code} outbound bay.`,
        }),
        createCustodyEvent({
          trackingId: "CR-842KLP",
          status: "IN_TRANSIT",
          warehouseId: hNorth.id,
          warehouseName: hNorth.name,
          driverId: "DRV-01",
          driverName: "Emmanuel Tetteh",
          lat: hNorth.lat,
          lng: hNorth.lng,
          actor: "driver",
          timestamp: now - 12 * 60_000,
          notes: "Driver DRV-01 scanned pickup and took custody for Express dispatch.",
        }),
      ],
    },
    {
      trackingId: "CR-519MQR",
      status: "AT_WAREHOUSE",
      priority: "standard",
      sender: { name: "Nana Yaw Supplies", phone: "+233208991122", pickupAddress: "Spintex Warehouse Rd" },
      receiver: { name: "Daniel Quaye", phone: "+233249876543" },
      packageInfo: { description: "Bulk Hostel Grocery Pack (25kg Rice + Oil)", weightKg: 28, category: "Groceries" },
      originWarehouseId: hEast.id,
      originWarehouseCode: hEast.code,
      originWarehouseName: hEast.name,
      dispatchDistanceKm: haversineKm(d3, hEast),
      originalDestination: d3,
      activeDestination: d3,
      createdAt: now - 90 * 60_000,
      updatedAt: now - 40 * 60_000,
      events: [
        createCustodyEvent({
          trackingId: "CR-519MQR",
          status: "CREATED",
          warehouseId: hEast.id,
          warehouseName: hEast.name,
          lat: hEast.lat,
          lng: hEast.lng,
          actor: "system",
          timestamp: now - 90 * 60_000,
          notes: `Auto-assigned to ${hEast.name} (${haversineKm(d3, hEast)} km from Tema C1).`,
        }),
        createCustodyEvent({
          trackingId: "CR-519MQR",
          status: "AT_WAREHOUSE",
          warehouseId: hEast.id,
          warehouseName: hEast.name,
          lat: hEast.lat,
          lng: hEast.lng,
          actor: "warehouse",
          timestamp: now - 40 * 60_000,
          notes: "Sorted and staged on Rack E-04 awaiting driver assignment.",
        }),
      ],
    },
    {
      trackingId: "CR-207VXN",
      status: "DELIVERED",
      priority: "express",
      sender: { name: "Luchk Studio", phone: "+233540009911", pickupAddress: "Airport City" },
      receiver: { name: "Grace Adjei", phone: "+233277112244" },
      packageInfo: { description: "Signed Contract Documents & Hard Drive", weightKg: 0.8, category: "Documents" },
      originWarehouseId: hCentral.id,
      originWarehouseCode: hCentral.code,
      originWarehouseName: hCentral.name,
      dispatchDistanceKm: haversineKm(d2, hCentral),
      originalDestination: d2,
      activeDestination: d2,
      driverId: "DRV-03",
      driverName: "Samuel Boateng",
      createdAt: now - 210 * 60_000,
      updatedAt: now - 65 * 60_000,
      events: [
        createCustodyEvent({
          trackingId: "CR-207VXN",
          status: "CREATED",
          warehouseId: hCentral.id,
          warehouseName: hCentral.name,
          actor: "system",
          timestamp: now - 210 * 60_000,
          notes: `Auto-assigned to ${hCentral.name} (${haversineKm(d2, hCentral)} km).`,
        }),
        createCustodyEvent({
          trackingId: "CR-207VXN",
          status: "OUT_FOR_DELIVERY",
          warehouseId: hCentral.id,
          warehouseName: hCentral.name,
          driverId: "DRV-03",
          driverName: "Samuel Boateng",
          actor: "driver",
          timestamp: now - 110 * 60_000,
          notes: "Driver DRV-03 departed hub for Oxford Street.",
        }),
        createCustodyEvent({
          trackingId: "CR-207VXN",
          status: "DELIVERED",
          warehouseId: hCentral.id,
          warehouseName: hCentral.name,
          driverId: "DRV-03",
          driverName: "Samuel Boateng",
          lat: d2.lat,
          lng: d2.lng,
          actor: "driver",
          timestamp: now - 65 * 60_000,
          notes: "Delivered to recipient Grace Adjei. Chain of custody closed.",
        }),
      ],
    },
  ];
}
