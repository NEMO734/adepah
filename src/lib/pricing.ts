import { haversineKm, type Coordinates } from "@/lib/logistics";

export type VehicleType = "motorcycle" | "car" | "van";

export type VehiclePricingRule = {
  type: VehicleType;
  label: string;
  shortLabel: string;
  maxWeightKg: number;
  baseFareGhs: number;
  perKmGhs: number;
  freeWeightKg: number;
  extraKgRateGhs: number;
  avgSpeedKmh: number;
  description: string;
};

export const VEHICLE_PRICING: Record<VehicleType, VehiclePricingRule> = {
  motorcycle: {
    type: "motorcycle",
    label: "Motorbike Dispatch",
    shortLabel: "Motorcycle",
    maxWeightKg: 15,
    baseFareGhs: 12,
    perKmGhs: 2.8,
    freeWeightKg: 3,
    extraKgRateGhs: 1.5,
    avgSpeedKmh: 34,
    description: "Fastest through Accra traffic · envelopes, food, electronics",
  },
  car: {
    type: "car",
    label: "Sedan / Hatchback",
    shortLabel: "Car",
    maxWeightKg: 60,
    baseFareGhs: 20,
    perKmGhs: 4.2,
    freeWeightKg: 6,
    extraKgRateGhs: 1.2,
    avgSpeedKmh: 28,
    description: "Weather-protected boxes, fragile gear & multi-bag drops",
  },
  van: {
    type: "van",
    label: "Cargo Van",
    shortLabel: "Cargo Van",
    maxWeightKg: 350,
    baseFareGhs: 38,
    perKmGhs: 6.5,
    freeWeightKg: 15,
    extraKgRateGhs: 0.9,
    avgSpeedKmh: 25,
    description: "Bulk wholesale, hostel groceries & warehouse transfers",
  },
};

export type RouteGeometryResult = {
  distanceKm: number;
  durationMin: number;
  coordinates: Coordinates[];
  source: "osrm" | "estimate";
};

export type DistancePriceBreakdown = {
  vehicleType: VehicleType;
  distanceKm: number;
  durationMin: number;
  baseFareGhs: number;
  distanceFeeGhs: number;
  weightFeeGhs: number;
  expressFeeGhs: number;
  totalGhs: number;
  perKmRate: number;
  formulaText: string;
};

/**
 * Generates a smooth quadratic arc between pickup and drop-off when OSRM is unavailable
 * or while real road geometry is still loading.
 */
export function buildCurvedEstimatePath(from: Coordinates, to: Coordinates, steps = 28): Coordinates[] {
  const pts: Coordinates[] = [];
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const dist = Math.hypot(dLat, dLng);
  // Subtle northward bow so the route line reads clearly like Bolt/Uber
  const lift = Math.min(0.035, dist * 0.18);
  const midLat = (from.lat + to.lat) / 2 + lift;
  const midLng = (from.lng + to.lng) / 2 - dLat * 0.08;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    pts.push({
      lat: inv * inv * from.lat + 2 * inv * t * midLat + t * t * to.lat,
      lng: inv * inv * from.lng + 2 * inv * t * midLng + t * t * to.lng,
    });
  }
  return pts;
}

/**
 * Instant math fallback using Haversine * 1.28 Ghana urban road curvature factor.
 */
export function estimateRoadRoute(from: Coordinates, to: Coordinates): RouteGeometryResult {
  const straightKm = haversineKm(from, to);
  const roadKm = Math.max(1.2, Math.round(straightKm * 1.28 * 10) / 10);
  const durationMin = Math.max(8, Math.round((roadKm / 29) * 60));
  return {
    distanceKm: roadKm,
    durationMin,
    coordinates: buildCurvedEstimatePath(from, to),
    source: "estimate",
  };
}

/**
 * Fetches real street-by-street driving geometry & distance from free OSRM
 * (zero API keys, zero heavy map SDK bundles). Falls back gracefully to Haversine road math.
 */
export async function fetchRoadRoute(
  from: Coordinates,
  to: Coordinates,
  signal?: AbortSignal,
): Promise<RouteGeometryResult> {
  const fallback = estimateRoadRoute(from, to);
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${from.lng.toFixed(5)},${from.lat.toFixed(5)};${to.lng.toFixed(5)},${to.lat.toFixed(5)}` +
      `?overview=full&geometries=geojson`;

    const res = await fetch(url, signal ? { signal } : undefined);
    if (!res.ok) return fallback;

    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };

    const route = data.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (!route || !coords || coords.length < 2) return fallback;

    const distanceKm = Math.max(0.8, Math.round(((route.distance ?? 0) / 1000) * 10) / 10);
    const durationMin = Math.max(6, Math.round((route.duration ?? 0) / 60));

    return {
      distanceKm,
      durationMin,
      coordinates: coords.map(([lng, lat]) => ({ lat, lng })),
      source: "osrm",
    };
  } catch {
    return fallback;
  }
}

/**
 * Transparent Ghana Cedis (GHS) distance pricing formula.
 */
export function calculateDistancePrice(input: {
  distanceKm: number;
  weightKg: number;
  vehicleType: VehicleType;
  priority: "standard" | "express";
  durationMin?: number | undefined;
}): DistancePriceBreakdown {
  const rule = VEHICLE_PRICING[input.vehicleType];
  const km = Math.max(1, Math.round(input.distanceKm * 10) / 10);
  const kg = Math.max(0.5, Number(input.weightKg) || 1);

  const baseFareGhs = rule.baseFareGhs;
  const distanceFeeGhs = Math.round(km * rule.perKmGhs * 10) / 10;
  const billableExtraKg = Math.max(0, kg - rule.freeWeightKg);
  const weightFeeGhs = Math.round(billableExtraKg * rule.extraKgRateGhs * 10) / 10;

  const subtotal = baseFareGhs + distanceFeeGhs + weightFeeGhs;
  const expressFeeGhs =
    input.priority === "express" ? Math.round(subtotal * 0.35 * 10) / 10 : 0;

  const totalGhs = Math.max(15, Math.round(subtotal + expressFeeGhs));
  const durationMin =
    input.durationMin ??
    Math.max(8, Math.round((km / rule.avgSpeedKmh) * 60));

  const formulaText =
    `GHS ${baseFareGhs} base + (${km} km × GHS ${rule.perKmGhs.toFixed(2)})` +
    (weightFeeGhs > 0 ? ` + GHS ${weightFeeGhs.toFixed(0)} weight` : "") +
    (expressFeeGhs > 0 ? ` + 35% express` : "");

  return {
    vehicleType: input.vehicleType,
    distanceKm: km,
    durationMin,
    baseFareGhs,
    distanceFeeGhs,
    weightFeeGhs,
    expressFeeGhs,
    totalGhs,
    perKmRate: rule.perKmGhs,
    formulaText,
  };
}
