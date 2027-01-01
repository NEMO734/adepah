import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Bike,
  Building2,
  Calculator,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  PackagePlus,
  RotateCcw,
  Star,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { InteractiveRouteMap, type MapPinMode } from "@/components/InteractiveRouteMap";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DELIVERY_ZONES,
  STANDARD_FLOW,
  assignNearestWarehouse,
  canInstantCancel,
  canRequestReroute,
  haversineKm,
  isTerminalStatus,
  requiresRtoCancel,
  resolveDestination,
  type Coordinates,
  type CourierProfile,
  type Shipment,
} from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";
import {
  VEHICLE_PRICING,
  calculateDistancePrice,
  estimateRoadRoute,
  fetchRoadRoute,
  type RouteGeometryResult,
  type VehicleType,
} from "@/lib/pricing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "Coeur Logistics — Track, Ship & Deliver Across Ghana" }],
  }),
  component: CustomerHomePage,
});

type ActiveTool = "none" | "track" | "ship" | "quote";

const STEP_LABELS: Record<string, string> = {
  CREATED: "Booked",
  AT_WAREHOUSE: "At Hub",
  IN_TRANSIT: "With Courier",
  OUT_FOR_DELIVERY: "On the Way",
  DELIVERED: "Delivered",
};

async function compressPhoto(file: File): Promise<{ base64Data: string; contentType: string }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = url;
  });
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  URL.revokeObjectURL(url);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
  return { base64Data: dataUrl.split(",")[1] || "", contentType: "image/jpeg" };
}

function useLiveRoadRoute(from: Coordinates, to: Coordinates): RouteGeometryResult {
  const [route, setRoute] = useState<RouteGeometryResult>(() => estimateRoadRoute(from, to));

  useEffect(() => {
    setRoute(estimateRoadRoute(from, to));
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      void fetchRoadRoute(from, to, ctrl.signal).then((r) => {
        if (!ctrl.signal.aborted) setRoute(r);
      });
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [from.lat, from.lng, to.lat, to.lng]);

  return route;
}

function CustomerHomePage() {
  const { shipments, warehouses, availableCouriers, createShipment, requestReroute, cancelOrTriggerRto } =
    useLogistics();

  const [query, setQuery] = useState("");
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>("ship");
  const [notFoundText, setNotFoundText] = useState("");

  // Support deep links from Discord bot (/track CR-842KLP -> /?track=CR-842KLP)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("track")?.trim().toUpperCase();
    if (!param) return;
    setQuery(param);
    const match = shipments.find((s) => s.trackingId.toUpperCase() === param);
    if (match) {
      setTrackedId(match.trackingId);
      setActiveTool("track");
      setNotFoundText("");
    }
  }, [shipments]);

  const trackedShipment = useMemo(
    () =>
      trackedId
        ? shipments.find((s) => s.trackingId.toUpperCase() === trackedId.toUpperCase()) ?? null
        : null,
    [shipments, trackedId],
  );

  const handleTrack = (rawId?: string) => {
    const clean = (rawId ?? query).trim().toUpperCase();
    if (!clean) return;
    setQuery(clean);
    const match = shipments.find((s) => s.trackingId.toUpperCase() === clean);
    if (!match) {
      setTrackedId(null);
      setActiveTool("none");
      setNotFoundText(`No parcel found with code "${clean}". Try one of the sample codes below.`);
      return;
    }
    setNotFoundText("");
    setTrackedId(match.trackingId);
    setActiveTool("track");
  };

  return (
    <AppShell>
      {/* Full-Bleed Photography Hero with Rich Coeur Crimson Energy */}
      <section className="relative bg-[#1b0409]">
        <img
          src="/images/hero-courier.jpg"
          alt="Coeur Logistics courier carrying a parcel"
          className="h-[390px] w-full object-cover object-[72%_center] sm:h-[450px]"
        />
        {/* Deep crimson-tinted hero scrim for bold red brand presence + effortless readability */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#4f0512]/95 via-[#1c0409]/72 to-[#C8102E]/25" />

        <div className="absolute inset-0 flex items-center">
          <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-[#C8102E] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm">
                <span className="size-2 rounded-full bg-emerald-300 animate-pulse" />
                {availableCouriers.length} Couriers Online Now · Live Distance Pricing
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-5xl">
                Track or Ship in Seconds
              </h1>
              <p className="mt-2 text-sm text-red-50/90 sm:text-base">
                Pick your route on the map, choose a live online courier with instant GHS pricing, or track any parcel.
              </p>

              {/* Big White Search Pill + Bold Red Track Button */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTrack();
                }}
                className="mt-5 flex items-center rounded-xl border-2 border-white/80 bg-white p-1.5 shadow-2xl"
              >
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Enter tracking number (e.g. CR-842KLP)"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-500 outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-lg bg-[#C8102E] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#a50d25] cursor-pointer"
                >
                  Track
                </button>
              </form>

              {notFoundText && (
                <p className="mt-2.5 inline-block rounded bg-black/75 px-3 py-1 text-xs font-medium text-amber-300">
                  {notFoundText}
                </p>
              )}

              {/* Quick clickable sample parcels */}
              {shipments.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-red-50/90">
                  <span>Try tracking:</span>
                  {shipments.slice(0, 3).map((s) => (
                    <button
                      key={s.trackingId}
                      type="button"
                      onClick={() => handleTrack(s.trackingId)}
                      className="rounded-md border border-white/25 bg-black/30 px-2.5 py-0.5 font-mono font-semibold text-white backdrop-blur-sm transition hover:bg-[#C8102E] cursor-pointer"
                    >
                      {s.trackingId}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping 4-Card Red-Topped Action Strip */}
      <section className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-2 overflow-hidden rounded-xl border-2 border-[#C8102E]/25 border-t-4 border-t-[#C8102E] bg-white shadow-[0_14px_40px_rgba(200,16,46,0.14)] sm:grid-cols-4 sm:divide-x sm:divide-zinc-200">
          {/* Card 1: Ship & Choose Courier */}
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "ship" ? "none" : "ship")}
            className={`group flex flex-col items-center p-5 text-center transition cursor-pointer ${
              activeTool === "ship" ? "bg-[#C8102E] text-white" : "hover:bg-red-50/70"
            }`}
          >
            <PackagePlus
              className={`size-7 transition-transform group-hover:scale-105 ${
                activeTool === "ship" ? "text-white" : "text-[#C8102E]"
              }`}
            />
            <span className="mt-2.5 text-sm font-extrabold">Ship &amp; Pick Courier</span>
            <span className={`mt-1 text-[11px] ${activeTool === "ship" ? "text-red-100" : "text-zinc-500"}`}>
              Live route map + GHS fare
            </span>
          </button>

          {/* Card 2: Distance Quote */}
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "quote" ? "none" : "quote")}
            className={`group flex flex-col items-center border-l border-zinc-200 p-5 text-center transition sm:border-l-0 cursor-pointer ${
              activeTool === "quote" ? "bg-[#C8102E] text-white" : "hover:bg-red-50/70"
            }`}
          >
            <Calculator
              className={`size-7 transition-transform group-hover:scale-105 ${
                activeTool === "quote" ? "text-white" : "text-[#C8102E]"
              }`}
            />
            <span className="mt-2.5 text-sm font-extrabold">Distance Pricing</span>
            <span className={`mt-1 text-[11px] ${activeTool === "quote" ? "text-red-100" : "text-zinc-500"}`}>
              Compare bike, car &amp; van
            </span>
          </button>

          {/* Card 3: Courier & Profile */}
          <Link
            to="/courier"
            className="group flex flex-col items-center border-t border-zinc-200 p-5 text-center transition hover:bg-red-50/70 sm:border-t-0"
          >
            <Bike className="size-7 text-[#C8102E] transition-transform group-hover:scale-105" />
            <span className="mt-2.5 text-sm font-extrabold text-zinc-900">Drive for Coeur</span>
            <span className="mt-1 text-[11px] text-zinc-500">Courier profile &amp; apply</span>
          </Link>

          {/* Card 4: Staff & Warehouses */}
          <Link
            to="/ops"
            className="group relative flex flex-col items-center border-t border-l border-zinc-200 bg-red-50/40 p-5 text-center transition hover:bg-red-50 sm:border-t-0 sm:border-l-0"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 right-0 size-0 border-t-[26px] border-l-[26px] border-t-[#C8102E] border-l-transparent"
            />
            <Building2 className="size-7 text-[#C8102E] transition-transform group-hover:scale-105" />
            <span className="mt-2.5 text-sm font-extrabold text-zinc-900">Staff &amp; Hubs</span>
            <span className="mt-1 text-[11px] text-zinc-500">Warehouses &amp; approvals</span>
          </Link>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Active Panel: Live Tracking Result */}
        {activeTool === "track" && trackedShipment && (
          <TrackingResultCard
            shipment={trackedShipment}
            warehouses={warehouses}
            onClose={() => setActiveTool("none")}
            onReroute={(input) => requestReroute(trackedShipment.trackingId, { ...input, actor: "customer" })}
            onCancel={(reason) => cancelOrTriggerRto(trackedShipment.trackingId, { reason, actor: "customer" })}
          />
        )}

        {/* Active Panel: 100X Ship Now + Interactive Route Map + Live Online Courier Picker */}
        {activeTool === "ship" && (
          <ShipNowPanel
            warehouses={warehouses}
            availableCouriers={availableCouriers}
            onClose={() => setActiveTool("none")}
            onBooked={(created) => {
              setQuery(created.trackingId);
              setTrackedId(created.trackingId);
              setActiveTool("track");
            }}
            createShipment={createShipment}
          />
        )}

        {/* Active Panel: Interactive Distance Quote Calculator */}
        {activeTool === "quote" && (
          <QuotePanel
            warehouses={warehouses}
            availableCouriers={availableCouriers}
            onClose={() => setActiveTool("none")}
            onBookNow={() => setActiveTool("ship")}
          />
        )}

        {/* Bold Coeur Crimson Editorial Split Banner */}
        <section className="coeur-crimson-banner mt-12 overflow-hidden rounded-2xl shadow-xl md:grid md:grid-cols-12">
          <div className="md:col-span-5">
            <img
              src="/images/hub-sorting.jpg"
              alt="Coeur Logistics warehouse coordinator checking parcels"
              className="h-60 w-full object-cover md:h-full"
            />
          </div>
          <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
            <span className="inline-block w-fit rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
              Coeur Multi-Hub + Live Courier Network
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Real Street Routing. Transparent GHS Pricing. Zero Lost Parcels.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-red-50/90">
              Every delivery calculates live road distance across Accra, Tema, and Kumasi, pairs with approved online
              riders or the nearest warehouse hub, and handles mid-trip reroutes &amp; returns safely.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTool("ship")}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-extrabold text-[#C8102E] shadow-md transition hover:bg-red-50 cursor-pointer"
              >
                Book a Delivery <ArrowRight className="size-4" />
              </button>
              <Link
                to="/courier"
                className="inline-flex items-center gap-2 rounded-lg border-2 border-white/40 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/15"
              >
                Become a Courier
              </Link>
            </div>
          </div>
        </section>

        {/* Simple 3-Step Red-Accented "How It Works" Row */}
        <section className="mt-12 grid gap-5 sm:grid-cols-3">
          <div className="coeur-surface-red p-6">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8102E]">01 · Map &amp; Distance Math</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Exact Road KM &amp; GHS Fare</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Drop pickup &amp; drop-off pins right on the map to get real street distance and instant vehicle pricing.
            </p>
          </div>
          <div className="coeur-surface-red p-6">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8102E]">02 · Live Online Couriers</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Pick Approved Riders Live</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Only approved, online, and free motorbike, car, and van couriers appear — backed by our nearest hubs.
            </p>
          </div>
          <div className="coeur-surface-red p-6">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8102E]">03 · Safe Reroutes &amp; Returns</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Full Chain of Custody</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Change drop-off addresses mid-trip, or cancel safely — couriers return in-transit parcels straight to a hub.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

// =============================================================================
// INLINE LIVE TRACKING RESULT CARD (With Live Route Map)
// =============================================================================
function TrackingResultCard({
  shipment,
  warehouses,
  onClose,
  onReroute,
  onCancel,
}: {
  shipment: Shipment;
  warehouses: ReturnType<typeof useLogistics>["warehouses"];
  onClose: () => void;
  onReroute: (input: { zoneId: string; address: string; city: string; reason: string }) => { ok: boolean; message: string };
  onCancel: (reason: string) => { ok: boolean; mode: "cancelled" | "rto" | "blocked"; message: string };
}) {
  const [rerouteOpen, setRerouteOpen] = useState(false);
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[1]!.id);
  const [newAddress, setNewAddress] = useState("");
  const [newCity, setNewCity] = useState("Accra");
  const [rerouteReason, setRerouteReason] = useState("");

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const hub = warehouses.find((w) => w.id === shipment.originWarehouseId);
  const pickupCoords = useMemo<Coordinates>(
    () => ({
      lat: shipment.sender.pickupLat ?? hub?.lat ?? 5.6682,
      lng: shipment.sender.pickupLng ?? hub?.lng ?? -0.1674,
    }),
    [shipment.sender.pickupLat, shipment.sender.pickupLng, hub?.lat, hub?.lng],
  );
  const dropCoords = useMemo<Coordinates>(
    () => ({ lat: shipment.activeDestination.lat, lng: shipment.activeDestination.lng }),
    [shipment.activeDestination.lat, shipment.activeDestination.lng],
  );
  const route = useLiveRoadRoute(pickupCoords, dropCoords);

  const flowIdx = STANDARD_FLOW.indexOf(shipment.status);
  const instantCancel = canInstantCancel(shipment.status);
  const midTripCancel = requiresRtoCancel(shipment.status);
  const reroutable = canRequestReroute(shipment.status);
  const finished = isTerminalStatus(shipment.status);
  const history = [...shipment.events].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <section className="coeur-surface mt-8 overflow-hidden border-2 border-[#C8102E]/25">
      {/* Bold Red Header Strip */}
      <div className="coeur-crimson-banner flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xl font-extrabold text-white">{shipment.trackingId}</span>
            <StatusBadge status={shipment.status} />
            {shipment.quotedPriceGhs && (
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-[#C8102E]">
                GHS {shipment.quotedPriceGhs}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-red-100">
            {shipment.packageInfo.description} · {shipment.packageInfo.weightKg} kg
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close tracking card"
          className="rounded-md p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="p-6 sm:p-7">
        {/* Live Map of the Active Delivery Route */}
        <InteractiveRouteMap
          pickup={pickupCoords}
          dropoff={dropCoords}
          route={route}
          nearestHub={hub}
          priceBadgeText={shipment.quotedPriceGhs ? `GHS ${shipment.quotedPriceGhs}` : undefined}
          heightClass="h-[230px] sm:h-[260px]"
        />

        {/* Clear Plain-English Alerts if Rerouted or Returning to Hub */}
        {shipment.status === "CANCEL_REQUESTED_RTO" && shipment.rtoAlert && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-xs text-red-900">
            <RotateCcw className="mt-0.5 size-4 shrink-0 text-[#C8102E]" />
            <div>
              <p className="font-bold">Delivery cancelled mid-trip — Returning to hub</p>
              <p className="mt-0.5 text-red-800">
                Because the courier already had your parcel, they have been instructed to return it to{" "}
                <strong>{shipment.rtoAlert.returnWarehouseName}</strong> ({shipment.rtoAlert.returnDistanceKm} km away).
              </p>
            </div>
          </div>
        )}

        {shipment.status === "REROUTED" && shipment.rerouteAlert && !shipment.rerouteAlert.acknowledgedByDriver && (
          <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <Navigation className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Drop-off address updated — Courier notified</p>
              <p className="mt-0.5 text-amber-900">
                New destination:{" "}
                <strong>
                  {shipment.rerouteAlert.newDestination.address}, {shipment.rerouteAlert.newDestination.city}
                </strong>
                . Waiting for courier confirmation.
              </p>
            </div>
          </div>
        )}

        {/* 5-Step Progress Bar */}
        <div className="mt-6 grid grid-cols-5 gap-2">
          {STANDARD_FLOW.map((step, i) => {
            const reached = flowIdx >= 0 ? i <= flowIdx : step === "CREATED" || step === "AT_WAREHOUSE";
            return (
              <div key={step} className="flex flex-col items-center text-center">
                <div
                  className={`flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    reached
                      ? "border-[#C8102E] bg-[#C8102E] text-white shadow-sm"
                      : "border-zinc-300 bg-white text-zinc-400"
                  }`}
                >
                  {reached ? <Check className="size-4" /> : i + 1}
                </div>
                <span className={`mt-1.5 text-[11px] font-semibold ${reached ? "text-zinc-900" : "text-zinc-400"}`}>
                  {STEP_LABELS[step]}
                </span>
              </div>
            );
          })}
        </div>

        {/* 3 Clean Info Boxes */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-red-100 bg-red-50/40 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
              <Building2 className="size-3.5" /> Handling Hub
            </p>
            <p className="mt-1 text-sm font-bold text-zinc-900">{shipment.originWarehouseName}</p>
            <p className="text-xs text-zinc-600">
              {shipment.routeDistanceKm ?? route.distanceKm} km route · ~{shipment.estimatedDurationMin ?? route.durationMin} min
            </p>
          </div>

          <div className="rounded-lg border border-red-100 bg-red-50/40 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
              <MapPin className="size-3.5" /> Going To
            </p>
            <p className="mt-1 text-sm font-bold text-zinc-900">{shipment.receiver.name}</p>
            <p className="text-xs text-zinc-600">
              {shipment.activeDestination.address}, {shipment.activeDestination.city}
            </p>
            {shipment.originalDestination.address !== shipment.activeDestination.address && (
              <p className="mt-1 text-[11px] font-medium text-amber-700">
                Changed from: {shipment.originalDestination.address}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-red-100 bg-red-50/40 p-3.5">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
              <Truck className="size-3.5" /> Assigned Courier
            </p>
            <p className="mt-1 text-sm font-bold text-zinc-900">
              {shipment.driverName || "Waiting at hub"}
            </p>
            <p className="text-xs text-zinc-600">
              {shipment.driverId
                ? `${shipment.driverId}${shipment.driverVehiclePlate ? ` · ${shipment.driverVehiclePlate}` : ""}`
                : "Not picked up yet"}
            </p>
          </div>
        </div>

        {/* Proof of Delivery Photo if present */}
        {shipment.proofOfDeliveryUrl && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
              <Camera className="size-4 text-emerald-700" /> Delivery Photo Proof
            </p>
            <img
              src={shipment.proofOfDeliveryUrl}
              alt="Proof of delivery"
              className="mt-2.5 max-h-48 rounded-md border border-emerald-200 object-contain"
            />
          </div>
        )}

        {/* Customer Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
          <div className="flex flex-wrap gap-2.5">
            {!finished && reroutable && (
              <button
                type="button"
                onClick={() => {
                  setRerouteOpen((v) => !v);
                  setCancelOpen(false);
                }}
                className="coeur-btn-outline text-xs"
              >
                <Navigation className="size-3.5 text-[#C8102E]" /> Change Drop-off Address
              </button>
            )}

            {!finished && (instantCancel || midTripCancel) && (
              <button
                type="button"
                onClick={() => {
                  setCancelOpen((v) => !v);
                  setRerouteOpen(false);
                }}
                className="coeur-btn-outline border-red-200 text-xs text-[#C8102E] hover:bg-red-50"
              >
                <XCircle className="size-3.5" />
                {instantCancel ? "Cancel Delivery" : "Cancel (Return to Hub)"}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-[#C8102E] cursor-pointer"
          >
            Delivery History ({history.length}){" "}
            {showHistory ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
        </div>

        {feedback && (
          <p
            className={`mt-3 rounded-lg px-3.5 py-2.5 text-xs font-semibold ${
              feedback.ok ? "bg-emerald-50 text-emerald-900 border border-emerald-200" : "bg-red-50 text-red-900 border border-red-200"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {/* Change Address Form */}
        {rerouteOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onReroute({ zoneId, address: newAddress, city: newCity, reason: rerouteReason });
              setFeedback({ ok: res.ok, text: res.message });
              if (res.ok) {
                setRerouteOpen(false);
                setNewAddress("");
                setRerouteReason("");
              }
            }}
            className="mt-4 space-y-3 rounded-lg border border-red-200 bg-red-50/40 p-4"
          >
            <p className="text-xs font-bold text-zinc-900">Where should we deliver it instead?</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={zoneId}
                onChange={(e) => {
                  setZoneId(e.target.value);
                  const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
                  if (z) setNewCity(z.city);
                }}
                className="coeur-input text-xs"
              >
                {DELIVERY_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label} ({z.city})
                  </option>
                ))}
              </select>
              <input
                required
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                placeholder="New street or hostel address"
                className="coeur-input text-xs"
              />
              <input
                value={rerouteReason}
                onChange={(e) => setRerouteReason(e.target.value)}
                placeholder="Note for courier (optional)"
                className="coeur-input text-xs sm:col-span-2"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="coeur-btn-red text-xs">
                Save New Address
              </button>
              <button type="button" onClick={() => setRerouteOpen(false)} className="coeur-btn-outline text-xs">
                Nevermind
              </button>
            </div>
          </form>
        )}

        {/* Cancel Delivery Form */}
        {cancelOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onCancel(cancelReason);
              setFeedback({ ok: res.ok, text: res.message });
              if (res.ok) {
                setCancelOpen(false);
                setCancelReason("");
              }
            }}
            className="mt-4 space-y-3 rounded-lg border border-red-200 bg-red-50/70 p-4"
          >
            <div className="flex items-start gap-2 text-xs text-red-900">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#C8102E]" />
              <p>
                {instantCancel
                  ? "This parcel is still at the hub, so we can cancel it right away."
                  : "A courier already picked up this parcel. Cancelling directs them to bring it straight back to the nearest warehouse."}
              </p>
            </div>
            <input
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Why are you cancelling?"
              className="coeur-input text-xs"
            />
            <div className="flex gap-2">
              <button type="submit" className="coeur-btn-red text-xs">
                {instantCancel ? "Yes, Cancel Delivery" : "Cancel & Return to Hub"}
              </button>
              <button type="button" onClick={() => setCancelOpen(false)} className="coeur-btn-outline text-xs">
                Keep Delivery
              </button>
            </div>
          </form>
        )}

        {/* History Log */}
        {showHistory && (
          <ol className="mt-4 space-y-2.5 border-t border-zinc-200 pt-4">
            {history.map((ev) => (
              <li key={ev.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-[#f6f6f7] p-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ev.status} />
                    {ev.driverName && <span className="font-medium text-zinc-600">· {ev.driverName}</span>}
                  </div>
                  <p className="mt-1 text-zinc-700">{ev.notes}</p>
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

// =============================================================================
// 100X SHIP NOW + LIVE ROUTE MAP + AVAILABLE COURIERS + DISTANCE PRICING
// =============================================================================
function ShipNowPanel({
  warehouses,
  availableCouriers,
  onClose,
  onBooked,
  createShipment,
}: {
  warehouses: ReturnType<typeof useLogistics>["warehouses"];
  availableCouriers: CourierProfile[];
  onClose: () => void;
  onBooked: (s: Shipment) => void;
  createShipment: ReturnType<typeof useLogistics>["createShipment"];
}) {
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("024");
  const [pickupZoneId, setPickupZoneId] = useState(DELIVERY_ZONES[0]!.id);
  const [pickupAddress, setPickupAddress] = useState("UPSA Main Gate / Madina");
  const [pickupCoords, setPickupCoords] = useState<Coordinates>({
    lat: DELIVERY_ZONES[0]!.lat,
    lng: DELIVERY_ZONES[0]!.lng,
  });

  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("055");
  const [dropZoneId, setDropZoneId] = useState(DELIVERY_ZONES[4]!.id);
  const [dropOffAddress, setDropOffAddress] = useState("Oxford Street, Osu");
  const [city, setCity] = useState(DELIVERY_ZONES[4]!.city);
  const [dropCoords, setDropCoords] = useState<Coordinates>({
    lat: DELIVERY_ZONES[4]!.lat,
    lng: DELIVERY_ZONES[4]!.lng,
  });

  const [pinMode, setPinMode] = useState<MapPinMode>("dropoff");
  const [description, setDescription] = useState("");
  const [weightKg, setWeightKg] = useState("2");
  const [priority, setPriority] = useState<"standard" | "express">("standard");
  const [selectedCourierId, setSelectedCourierId] = useState<string | undefined>(
    availableCouriers[0]?.id,
  );
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  // Sync selected courier if list changes
  useEffect(() => {
    if (selectedCourierId && !availableCouriers.some((c) => c.id === selectedCourierId)) {
      setSelectedCourierId(availableCouriers[0]?.id);
    }
  }, [availableCouriers, selectedCourierId]);

  const route = useLiveRoadRoute(pickupCoords, dropCoords);

  const selectedCourier = useMemo(
    () => availableCouriers.find((c) => c.id === selectedCourierId),
    [availableCouriers, selectedCourierId],
  );

  const activeVehicle: VehicleType = selectedCourier?.vehicleType ?? "motorcycle";

  const price = useMemo(
    () =>
      calculateDistancePrice({
        distanceKm: route.distanceKm,
        durationMin: route.durationMin,
        weightKg: Number(weightKg) || 1,
        vehicleType: activeVehicle,
        priority,
      }),
    [route.distanceKm, route.durationMin, weightKg, activeVehicle, priority],
  );

  const nearest = useMemo(() => {
    const dest = resolveDestination({
      zoneId: dropZoneId,
      address: dropOffAddress,
      city,
      customLat: dropCoords.lat,
      customLng: dropCoords.lng,
    });
    return assignNearestWarehouse(dest, warehouses);
  }, [dropZoneId, dropOffAddress, city, dropCoords, warehouses]);

  const uploadPic = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const { base64Data, contentType } = await compressPhoto(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folder: "packages", fileName: file.name, contentType, base64Data }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string };
      if (json.ok && json.url) setPhotoUrl(json.url);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const created = createShipment({
          senderName: senderName.trim() || "Customer",
          senderPhone,
          pickupAddress,
          pickupZoneId,
          pickupLat: pickupCoords.lat,
          pickupLng: pickupCoords.lng,
          receiverName: receiverName.trim() || "Recipient",
          receiverPhone,
          zoneId: dropZoneId,
          dropOffAddress,
          city,
          customDropLat: dropCoords.lat,
          customDropLng: dropCoords.lng,
          description: description.trim() || "Parcel Delivery",
          weightKg: Number(weightKg) || 1,
          category: "Parcel",
          priority,
          packagePhotoUrl: photoUrl,
          routeDistanceKm: route.distanceKm,
          estimatedDurationMin: price.durationMin,
          quotedPriceGhs: price.totalGhs,
          vehicleType: activeVehicle,
          selectedCourierId: selectedCourier?.id,
        });
        onBooked(created);
      }}
      className="coeur-surface mt-8 overflow-hidden border-2 border-[#C8102E]/25"
    >
      {/* Bold Red Header Bar */}
      <div className="coeur-crimson-banner flex items-center justify-between px-6 py-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-100">
            Choose a courier · Live Route &amp; Distance Math
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold text-white">Your Package Route</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="space-y-6 p-5 sm:p-7">
        {/* Top Row: Interactive Street Map + Live Online Couriers Sheet */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Interactive Map (7 cols) */}
          <div className="lg:col-span-7">
            <InteractiveRouteMap
              pickup={pickupCoords}
              dropoff={dropCoords}
              route={route}
              couriers={availableCouriers}
              selectedCourierId={selectedCourierId}
              onSelectCourier={(id) => setSelectedCourierId(id)}
              nearestHub={nearest?.warehouse}
              pinMode={pinMode}
              onPinModeChange={setPinMode}
              onPickCoordinate={(mode, coords) => {
                if (mode === "pickup") {
                  setPickupCoords(coords);
                  setPickupAddress(`Pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
                } else {
                  setDropCoords(coords);
                  setDropOffAddress(`Pinned (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
                }
              }}
              priceBadgeText={`GHS ${price.totalGhs}`}
            />
            <p className="mt-2 text-[11px] text-zinc-500">
              Tip: Select <strong>Pickup Pin</strong> or <strong>Drop-off Pin</strong> above and click anywhere on the
              Accra/Ghana street map to recalculate road distance &amp; GHS fare instantly.
            </p>
          </div>

          {/* Available Couriers Picker (5 cols — 100X version of Luchk's courier sheet) */}
          <div className="flex flex-col rounded-xl border-2 border-red-100 bg-red-50/30 p-4 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-zinc-900">Available Couriers</h3>
                <p className="text-[11px] text-zinc-500">
                  Shown only while approved, online &amp; free.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-2.5 py-1 text-[11px] font-bold text-white">
                <span className="size-1.5 rounded-full bg-emerald-300 animate-pulse" />
                {availableCouriers.length} online
              </span>
            </div>

            <div className="mt-3 flex-1 space-y-2.5">
              {availableCouriers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-red-200 bg-white p-4 text-center text-xs text-zinc-600">
                  <p className="font-bold text-zinc-900">No couriers online right now</p>
                  <p className="mt-1">Your parcel will auto-dispatch from the nearest warehouse hub.</p>
                  <Link to="/courier" className="mt-2 inline-block font-bold text-[#C8102E] underline">
                    Go online in Courier Workspace →
                  </Link>
                </div>
              ) : (
                availableCouriers.map((c) => {
                  const isSelected = selectedCourierId === c.id;
                  const cPrice = calculateDistancePrice({
                    distanceKm: route.distanceKm,
                    durationMin: route.durationMin,
                    weightKg: Number(weightKg) || 1,
                    vehicleType: c.vehicleType,
                    priority,
                  });
                  const distToPickup = haversineKm(pickupCoords, { lat: c.lat, lng: c.lng });
                  const Icon = c.vehicleType === "motorcycle" ? Bike : c.vehicleType === "van" ? Truck : Car;

                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCourierId(c.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 p-3 text-left transition cursor-pointer ${
                        isSelected
                          ? "border-[#C8102E] bg-white shadow-md ring-2 ring-[#C8102E]/15"
                          : "border-zinc-200 bg-white/90 hover:border-red-300"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                            isSelected ? "bg-[#C8102E] text-white" : "bg-red-50 text-[#C8102E]"
                          }`}
                        >
                          <Icon className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-extrabold text-zinc-900">{c.fullName}</p>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600">
                              <Star className="size-3 fill-amber-400 text-amber-400" />
                              {c.rating.toFixed(1)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-zinc-500">
                            {VEHICLE_PRICING[c.vehicleType].shortLabel} · {c.vehiclePlate} · {distToPickup} km away
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right">
                          <p className="text-sm font-extrabold text-[#C8102E]">GHS {cPrice.totalGhs}</p>
                          <p className="text-[10px] font-semibold text-zinc-500">~{cPrice.durationMin} min</p>
                        </div>
                        <span
                          className={`flex size-5 items-center justify-center rounded-full border-2 ${
                            isSelected
                              ? "border-[#C8102E] bg-[#C8102E] text-white"
                              : "border-zinc-300 bg-white"
                          }`}
                        >
                          {isSelected && <Check className="size-3" />}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Live Distance Math Receipt inside the Courier Column */}
            <div className="mt-4 rounded-xl bg-gradient-to-br from-[#C8102E] to-[#8f0a20] p-4 text-white shadow-md">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-red-100">Distance Total</span>
                <span className="text-2xl font-extrabold">GHS {price.totalGhs}.00</span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-red-100/95">{price.formulaText}</p>
              {nearest && (
                <p className="mt-2 flex items-center gap-1.5 border-t border-white/20 pt-2 text-[11px] text-white/90">
                  <Building2 className="size-3.5 shrink-0" />
                  Backup Hub: <strong>{nearest.warehouse.name}</strong> ({nearest.distanceKm} km)
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Route & Package Details Form */}
        <div className="grid gap-4 border-t border-zinc-200 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs font-semibold text-zinc-700">
            Pickup Area
            <select
              value={pickupZoneId}
              onChange={(e) => {
                setPickupZoneId(e.target.value);
                const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
                if (z) {
                  setPickupCoords({ lat: z.lat, lng: z.lng });
                  setPickupAddress(`${z.label}, ${z.city}`);
                }
              }}
              className="coeur-input mt-1 text-xs"
            >
              {DELIVERY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label} ({z.city})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Pickup Street / Landmark
            <input
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className="coeur-input mt-1 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Drop-off Area
            <select
              value={dropZoneId}
              onChange={(e) => {
                setDropZoneId(e.target.value);
                const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
                if (z) {
                  setCity(z.city);
                  setDropCoords({ lat: z.lat, lng: z.lng });
                  setDropOffAddress(`${z.label}, ${z.city}`);
                }
              }}
              className="coeur-input mt-1 text-xs"
            >
              {DELIVERY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.label} ({z.city})
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Drop-off Street / Hostel
            <input
              required
              value={dropOffAddress}
              onChange={(e) => setDropOffAddress(e.target.value)}
              className="coeur-input mt-1 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Your Name (Sender)
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="e.g. Castro"
              className="coeur-input mt-1 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Your Phone
            <input
              required
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
              className="coeur-input mt-1 font-mono text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Receiver Name
            <input
              required
              value={receiverName}
              onChange={(e) => setReceiverName(e.target.value)}
              placeholder="Who receives it?"
              className="coeur-input mt-1 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Receiver Phone
            <input
              required
              value={receiverPhone}
              onChange={(e) => setReceiverPhone(e.target.value)}
              className="coeur-input mt-1 font-mono text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
            What&apos;s inside the parcel?
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Box of sneakers & charger"
              className="coeur-input mt-1 text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Weight (kg)
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              className="coeur-input mt-1 font-mono text-xs"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-700">
            Speed
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as "standard" | "express")}
              className="coeur-input mt-1 text-xs"
            >
              <option value="standard">Standard (1.0×)</option>
              <option value="express">Express Priority (+35%)</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4">
          <label className="coeur-btn-outline text-xs cursor-pointer">
            <Camera className="size-4 text-[#C8102E]" />
            {uploading ? "Uploading photo…" : photoUrl ? "Parcel photo attached ✓" : "Add parcel photo (optional)"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadPic(e.target.files?.[0])} />
          </label>

          <button type="submit" disabled={!nearest || uploading} className="coeur-btn-red px-7 py-3 text-sm">
            {selectedCourier
              ? `Confirm ${selectedCourier.fullName.split(" ")[0]} · GHS ${price.totalGhs}`
              : `Book Delivery · GHS ${price.totalGhs}`}{" "}
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </form>
  );
}

// =============================================================================
// INTERACTIVE DISTANCE PRICING QUOTE CALCULATOR
// =============================================================================
function QuotePanel({
  warehouses,
  availableCouriers,
  onClose,
  onBookNow,
}: {
  warehouses: ReturnType<typeof useLogistics>["warehouses"];
  availableCouriers: CourierProfile[];
  onClose: () => void;
  onBookNow: () => void;
}) {
  const [fromZone, setFromZone] = useState(DELIVERY_ZONES[0]!.id);
  const [toZone, setToZone] = useState(DELIVERY_ZONES[4]!.id);
  const [pickupCoords, setPickupCoords] = useState<Coordinates>({
    lat: DELIVERY_ZONES[0]!.lat,
    lng: DELIVERY_ZONES[0]!.lng,
  });
  const [dropCoords, setDropCoords] = useState<Coordinates>({
    lat: DELIVERY_ZONES[4]!.lat,
    lng: DELIVERY_ZONES[4]!.lng,
  });
  const [pinMode, setPinMode] = useState<MapPinMode>("dropoff");
  const [weight, setWeight] = useState("2");
  const [speed, setSpeed] = useState<"standard" | "express">("standard");

  const route = useLiveRoadRoute(pickupCoords, dropCoords);
  const hub = useMemo(() => assignNearestWarehouse(dropCoords, warehouses), [dropCoords, warehouses]);

  const quotes = useMemo(() => {
    const vehicles: VehicleType[] = ["motorcycle", "car", "van"];
    return vehicles.map((v) => ({
      rule: VEHICLE_PRICING[v],
      breakdown: calculateDistancePrice({
        distanceKm: route.distanceKm,
        weightKg: Number(weight) || 1,
        vehicleType: v,
        priority: speed,
      }),
    }));
  }, [route.distanceKm, weight, speed]);

  return (
    <section className="coeur-surface mt-8 overflow-hidden border-2 border-[#C8102E]/25">
      <div className="coeur-crimson-banner flex items-center justify-between px-6 py-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-red-100">
            Live Road Distance Math · Zero Bloat Map
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold text-white">Distance Price Calculator (GHS)</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <X className="size-5" />
        </button>
      </div>

      <div className="space-y-5 p-6 sm:p-7">
        <div className="grid gap-4 sm:grid-cols-4">
          <label className="block text-xs font-semibold text-zinc-700">
            From Area
            <select
              value={fromZone}
              onChange={(e) => {
                setFromZone(e.target.value);
                const z = DELIVERY_ZONES.find((i) => i.id === e.target.value);
                if (z) setPickupCoords({ lat: z.lat, lng: z.lng });
              }}
              className="coeur-input mt-1 text-xs"
            >
              {DELIVERY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>{z.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            To Area
            <select
              value={toZone}
              onChange={(e) => {
                setToZone(e.target.value);
                const z = DELIVERY_ZONES.find((i) => i.id === e.target.value);
                if (z) setDropCoords({ lat: z.lat, lng: z.lng });
              }}
              className="coeur-input mt-1 text-xs"
            >
              {DELIVERY_ZONES.map((z) => (
                <option key={z.id} value={z.id}>{z.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Weight (kg)
            <input
              type="number"
              step="0.5"
              min="0.5"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="coeur-input mt-1 font-mono text-xs"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Speed
            <select
              value={speed}
              onChange={(e) => setSpeed(e.target.value as "standard" | "express")}
              className="coeur-input mt-1 text-xs"
            >
              <option value="standard">Standard</option>
              <option value="express">Express (+35%)</option>
            </select>
          </label>
        </div>

        <InteractiveRouteMap
          pickup={pickupCoords}
          dropoff={dropCoords}
          route={route}
          couriers={availableCouriers}
          nearestHub={hub?.warehouse}
          pinMode={pinMode}
          onPinModeChange={setPinMode}
          onPickCoordinate={(mode, c) => (mode === "pickup" ? setPickupCoords(c) : setDropCoords(c))}
          priceBadgeText={`From GHS ${quotes[0]?.breakdown.totalGhs}`}
          heightClass="h-[260px]"
        />

        {/* Vehicle Class Math Comparison Cards */}
        <div className="grid gap-4 sm:grid-cols-3">
          {quotes.map(({ rule, breakdown }) => {
            const Icon = rule.type === "motorcycle" ? Bike : rule.type === "van" ? Truck : Car;
            return (
              <div key={rule.type} className="coeur-surface-red flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex size-9 items-center justify-center rounded-lg bg-[#C8102E] text-white">
                      <Icon className="size-5" />
                    </span>
                    <span className="font-mono text-xs font-bold text-[#C8102E]">
                      GHS {rule.perKmGhs.toFixed(2)}/km
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-extrabold text-zinc-900">{rule.label}</h3>
                  <p className="mt-1 text-xs text-zinc-600">{rule.description}</p>
                  <p className="mt-3 text-3xl font-extrabold text-[#C8102E]">GHS {breakdown.totalGhs}.00</p>
                  <p className="mt-1 font-mono text-[11px] text-zinc-600">{breakdown.formulaText}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-red-100 pt-3 text-xs">
                  <span className="flex items-center gap-1 font-semibold text-zinc-700">
                    <CheckCircle2 className="size-3.5 text-emerald-600" /> ~{breakdown.durationMin} min
                  </span>
                  <button type="button" onClick={onBookNow} className="font-extrabold text-[#C8102E] hover:underline cursor-pointer">
                    Book →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
