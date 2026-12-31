import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  PackagePlus,
  RotateCcw,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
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
  type Shipment,
} from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";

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
  IN_TRANSIT: "With Driver",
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

function CustomerHomePage() {
  const { shipments, warehouses, createShipment, requestReroute, cancelOrTriggerRto } = useLogistics();

  const [query, setQuery] = useState("");
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ActiveTool>("none");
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
      {/* DHL-Inspired Full-Bleed Photography Hero + Big Crisp Tracking Bar */}
      <section className="relative bg-zinc-900">
        <img
          src="/images/hero-courier.jpg"
          alt="Coeur Logistics courier carrying a parcel"
          className="h-[380px] w-full object-cover object-[72%_center] sm:h-[440px]"
        />
        {/* Clean dark gradient on the left so white text stays effortless to read */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/10" />

        <div className="absolute inset-0 flex items-center">
          <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
            <div className="max-w-xl">
              <h1 className="text-2xl font-extrabold tracking-tight text-white drop-shadow-sm sm:text-4xl">
                Track Your Shipment
              </h1>
              <p className="mt-1.5 text-sm text-white/90 sm:text-base">
                Fast, accountable parcel delivery across Ghana — dispatched from the hub closest to you.
              </p>

              {/* Big White Search Pill + Bold Red Track Button (DHL Blueprint) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTrack();
                }}
                className="mt-5 flex items-center rounded-lg bg-white p-1.5 shadow-xl"
              >
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Enter your tracking number (e.g. CR-842KLP)"
                  className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm font-medium text-zinc-900 placeholder:text-zinc-500 outline-none"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-md bg-[#C8102E] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#a50d25] cursor-pointer"
                >
                  Track
                </button>
              </form>

              {notFoundText && (
                <p className="mt-2.5 inline-block rounded bg-black/70 px-3 py-1 text-xs font-medium text-amber-300">
                  {notFoundText}
                </p>
              )}

              {/* Quick clickable sample parcels */}
              {shipments.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-white/85">
                  <span>Try tracking:</span>
                  {shipments.slice(0, 3).map((s) => (
                    <button
                      key={s.trackingId}
                      type="button"
                      onClick={() => handleTrack(s.trackingId)}
                      className="rounded bg-white/15 px-2 py-0.5 font-mono font-semibold text-white backdrop-blur-sm transition hover:bg-white hover:text-zinc-900 cursor-pointer"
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

      {/* Overlapping 3-Card Action Strip (Exact DHL Overlapping Architecture) */}
      <section className="relative z-10 mx-auto -mt-14 max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-[0_12px_35px_rgba(0,0,0,0.09)] sm:grid-cols-3 sm:divide-x sm:divide-zinc-200">
          {/* Card 1: Ship Now */}
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "ship" ? "none" : "ship")}
            className={`group flex flex-col items-center p-6 text-center transition cursor-pointer ${
              activeTool === "ship" ? "bg-red-50/70" : "hover:bg-zinc-50"
            }`}
          >
            <PackagePlus className="size-8 text-[#C8102E] transition-transform group-hover:scale-105" />
            <span className="mt-3 text-base font-bold text-zinc-900">Ship Now</span>
            <span className="mt-1 text-xs text-zinc-500">Book a pickup &amp; assign nearest hub</span>
          </button>

          {/* Card 2: Get a Quote */}
          <button
            type="button"
            onClick={() => setActiveTool(activeTool === "quote" ? "none" : "quote")}
            className={`group flex flex-col items-center border-t border-zinc-200 p-6 text-center transition sm:border-t-0 cursor-pointer ${
              activeTool === "quote" ? "bg-red-50/70" : "hover:bg-zinc-50"
            }`}
          >
            <Calculator className="size-8 text-[#C8102E] transition-transform group-hover:scale-105" />
            <span className="mt-3 text-base font-bold text-zinc-900">Get a Quote</span>
            <span className="mt-1 text-xs text-zinc-500">Estimate delivery cost &amp; hub distance</span>
          </button>

          {/* Card 3: Staff & Warehouses (Corner accent triangle like DHL for Business) */}
          <Link
            to="/ops"
            className="group relative flex flex-col items-center border-t border-zinc-200 bg-zinc-50/60 p-6 text-center transition hover:bg-zinc-100/80 sm:border-t-0"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 right-0 size-0 border-t-[28px] border-l-[28px] border-t-[#C8102E] border-l-transparent"
            />
            <Building2 className="size-8 text-[#C8102E] transition-transform group-hover:scale-105" />
            <span className="mt-3 text-base font-bold text-zinc-900">Staff &amp; Warehouses</span>
            <span className="mt-1 text-xs text-zinc-500">Manage hubs, drivers, reroutes &amp; cancels</span>
          </Link>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        {/* Active Panel: Live Tracking Result */}
        {activeTool === "track" && trackedShipment && (
          <TrackingResultCard
            shipment={trackedShipment}
            onClose={() => setActiveTool("none")}
            onReroute={(input) => requestReroute(trackedShipment.trackingId, { ...input, actor: "customer" })}
            onCancel={(reason) => cancelOrTriggerRto(trackedShipment.trackingId, { reason, actor: "customer" })}
          />
        )}

        {/* Active Panel: Ship Now Form */}
        {activeTool === "ship" && (
          <ShipNowPanel
            warehouses={warehouses}
            onClose={() => setActiveTool("none")}
            onBooked={(created) => {
              setQuery(created.trackingId);
              setTrackedId(created.trackingId);
              setActiveTool("track");
            }}
            createShipment={createShipment}
          />
        )}

        {/* Active Panel: Get a Quote Calculator */}
        {activeTool === "quote" && (
          <QuotePanel
            warehouses={warehouses}
            onClose={() => setActiveTool("none")}
            onBookNow={() => setActiveTool("ship")}
          />
        )}

        {/* Editorial Split Banner (Exact DHL Bottom Card Style with Warehouse Coordinator Photo) */}
        <section className="mt-12 overflow-hidden rounded-xl border border-zinc-200 bg-[#18181B] text-white shadow-sm md:grid md:grid-cols-12">
          <div className="md:col-span-5">
            <img
              src="/images/hub-sorting.jpg"
              alt="Coeur Logistics warehouse coordinator checking parcels"
              className="h-60 w-full object-cover md:h-full"
            />
          </div>
          <div className="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
            <span className="text-xs font-bold uppercase tracking-widest text-[#ff5c73]">
              Coeur Multi-Hub Network
            </span>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Closest Hub Dispatch. Zero Lost Parcels.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300">
              Every delivery automatically routes through the nearest open warehouse across Accra, Tema, and Kumasi
              (with international corridors next). Need to change a drop-off address mid-trip or cancel? Every handoff is
              logged and returned safely to the hub.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setActiveTool("ship")}
                className="coeur-btn-red"
              >
                Ship a Parcel Now <ArrowRight className="size-4" />
              </button>
              <Link
                to="/ops"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Open Staff &amp; Warehouses
              </Link>
            </div>
          </div>
        </section>

        {/* Simple 3-Step "How It Works" Row */}
        <section className="mt-12 grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 bg-[#f6f6f7] p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">Step 1</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Matched to Nearest Hub</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Pick the drop-off area and Coeur assigns the closest open warehouse automatically.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-[#f6f6f7] p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">Step 2</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Tracked at Every Hand-off</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              See which hub owns the parcel, which driver picked it up, and delivery photo proof.
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-[#f6f6f7] p-6">
            <p className="text-xs font-bold uppercase tracking-wider text-[#C8102E]">Step 3</p>
            <h3 className="mt-1.5 text-base font-bold text-zinc-900">Safe Reroutes &amp; Cancels</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
              Change drop-off addresses mid-trip, or cancel safely — drivers return in-transit parcels straight to the hub.
            </p>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

// =============================================================================
// INLINE LIVE TRACKING RESULT CARD (Plain English)
// =============================================================================
function TrackingResultCard({
  shipment,
  onClose,
  onReroute,
  onCancel,
}: {
  shipment: Shipment;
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

  const flowIdx = STANDARD_FLOW.indexOf(shipment.status);
  const instantCancel = canInstantCancel(shipment.status);
  const midTripCancel = requiresRtoCancel(shipment.status);
  const reroutable = canRequestReroute(shipment.status);
  const finished = isTerminalStatus(shipment.status);
  const history = [...shipment.events].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <section className="coeur-surface mt-8 p-6 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xl font-bold text-zinc-900">{shipment.trackingId}</span>
            <StatusBadge status={shipment.status} />
          </div>
          <p className="mt-1 text-sm text-zinc-600">
            {shipment.packageInfo.description} · {shipment.packageInfo.weightKg} kg
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close tracking card"
          className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
        >
          <X className="size-5" />
        </button>
      </div>

      {/* Clear Plain-English Alerts if Rerouted or Returning to Hub */}
      {shipment.status === "CANCEL_REQUESTED_RTO" && shipment.rtoAlert && (
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-900">
          <RotateCcw className="mt-0.5 size-4 shrink-0 text-[#C8102E]" />
          <div>
            <p className="font-bold">Delivery cancelled mid-trip — Returning to hub</p>
            <p className="mt-0.5 text-red-800">
              Because the driver already had your parcel, they have been told to return it to{" "}
              <strong>{shipment.rtoAlert.returnWarehouseName}</strong> ({shipment.rtoAlert.returnDistanceKm} km away).
            </p>
          </div>
        </div>
      )}

      {shipment.status === "REROUTED" && shipment.rerouteAlert && !shipment.rerouteAlert.acknowledgedByDriver && (
        <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <Navigation className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Drop-off address updated — Driver notified</p>
            <p className="mt-0.5 text-amber-900">
              New destination:{" "}
              <strong>
                {shipment.rerouteAlert.newDestination.address}, {shipment.rerouteAlert.newDestination.city}
              </strong>
              . Waiting for driver confirmation in the Staff Portal.
            </p>
          </div>
        </div>
      )}

      {/* 5-Step Clean Progress Bar */}
      <div className="mt-6 grid grid-cols-5 gap-2">
        {STANDARD_FLOW.map((step, i) => {
          const reached = flowIdx >= 0 ? i <= flowIdx : step === "CREATED" || step === "AT_WAREHOUSE";
          return (
            <div key={step} className="flex flex-col items-center text-center">
              <div
                className={`flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold ${
                  reached
                    ? "border-[#C8102E] bg-[#C8102E] text-white"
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
        <div className="rounded-lg border border-zinc-200 bg-[#f6f6f7] p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            <Building2 className="size-3.5 text-[#C8102E]" /> Handling Hub
          </p>
          <p className="mt-1 text-sm font-bold text-zinc-900">{shipment.originWarehouseName}</p>
          <p className="text-xs text-zinc-500">{shipment.dispatchDistanceKm} km from drop-off</p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-[#f6f6f7] p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            <MapPin className="size-3.5 text-[#C8102E]" /> Going To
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

        <div className="rounded-lg border border-zinc-200 bg-[#f6f6f7] p-3.5">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            <Truck className="size-3.5 text-[#C8102E]" /> Current Driver
          </p>
          <p className="mt-1 text-sm font-bold text-zinc-900">
            {shipment.driverName || "Waiting at hub"}
          </p>
          <p className="text-xs text-zinc-500">
            {shipment.driverId ? `Driver ID: ${shipment.driverId}` : "Not picked up yet"}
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

      {/* Plain-English Customer Actions */}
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
          className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-900 cursor-pointer"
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
          className="mt-4 space-y-3 rounded-lg border border-zinc-200 bg-[#f6f6f7] p-4"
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
              placeholder="Note for driver (optional)"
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
                : "A driver already picked up this parcel. Cancelling tells the driver to bring it straight back to the nearest warehouse."}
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
    </section>
  );
}

// =============================================================================
// INLINE SHIP NOW PANEL (Clean, Simple Booking)
// =============================================================================
function ShipNowPanel({
  warehouses,
  onClose,
  onBooked,
  createShipment,
}: {
  warehouses: ReturnType<typeof useLogistics>["warehouses"];
  onClose: () => void;
  onBooked: (s: Shipment) => void;
  createShipment: ReturnType<typeof useLogistics>["createShipment"];
}) {
  const [senderName, setSenderName] = useState("");
  const [senderPhone, setSenderPhone] = useState("024");
  const [pickupAddress, setPickupAddress] = useState("");
  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("055");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0]!.id);
  const [dropOffAddress, setDropOffAddress] = useState("");
  const [city, setCity] = useState("Accra");
  const [description, setDescription] = useState("");
  const [weightKg, setWeightKg] = useState("2");
  const [priority, setPriority] = useState<"standard" | "express">("standard");
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  const nearest = useMemo(() => {
    const dest = resolveDestination({ zoneId, address: dropOffAddress, city });
    return assignNearestWarehouse(dest, warehouses);
  }, [zoneId, dropOffAddress, city, warehouses]);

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
          senderName,
          senderPhone,
          pickupAddress,
          receiverName,
          receiverPhone,
          zoneId,
          dropOffAddress,
          city,
          description,
          weightKg: Number(weightKg) || 1,
          category: "Parcel",
          priority,
          packagePhotoUrl: photoUrl,
        });
        onBooked(created);
      }}
      className="coeur-surface mt-8 space-y-5 p-6 sm:p-7"
    >
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">Ship a Parcel</h2>
          <p className="text-xs text-zinc-500">Fill in pickup &amp; drop-off details — we match the closest hub automatically.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 cursor-pointer">
          <X className="size-5" />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-zinc-700">
          Your Name (Sender)
          <input required value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="e.g. Castro" className="coeur-input mt-1" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Your Phone
          <input required value={senderPhone} onChange={(e) => setSenderPhone(e.target.value)} className="coeur-input mt-1 font-mono" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
          Pickup Address
          <input required value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} placeholder="Where should we collect the parcel?" className="coeur-input mt-1" />
        </label>

        <label className="block text-xs font-semibold text-zinc-700">
          Receiver Name
          <input required value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder="Who is receiving it?" className="coeur-input mt-1" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Receiver Phone
          <input required value={receiverPhone} onChange={(e) => setReceiverPhone(e.target.value)} className="coeur-input mt-1 font-mono" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Drop-off Area
          <select
            value={zoneId}
            onChange={(e) => {
              setZoneId(e.target.value);
              const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
              if (z) setCity(z.city);
            }}
            className="coeur-input mt-1"
          >
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label} ({z.city})
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Exact Drop-off Address
          <input required value={dropOffAddress} onChange={(e) => setDropOffAddress(e.target.value)} placeholder="Hostel, street, or landmark" className="coeur-input mt-1" />
        </label>

        <label className="block text-xs font-semibold text-zinc-700 sm:col-span-2">
          What&apos;s inside the parcel?
          <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Box of sneakers & charger" className="coeur-input mt-1" />
        </label>

        <label className="block text-xs font-semibold text-zinc-700">
          Approx. Weight (kg)
          <input type="number" step="0.5" min="0.5" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} className="coeur-input mt-1 font-mono" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Speed
          <select value={priority} onChange={(e) => setPriority(e.target.value as "standard" | "express")} className="coeur-input mt-1">
            <option value="standard">Standard (Same / Next Day)</option>
            <option value="express">Express (Priority Dispatch)</option>
          </select>
        </label>
      </div>

      {/* Live Nearest Hub Preview */}
      {nearest && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-[#f6f6f7] px-4 py-3 text-xs">
          <div className="flex items-center gap-2">
            <Building2 className="size-4 text-[#C8102E]" />
            <span>
              Nearest Hub Selected: <strong className="text-zinc-900">{nearest.warehouse.name}</strong>
            </span>
          </div>
          <span className="font-mono font-semibold text-zinc-600">{nearest.distanceKm} km away</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="coeur-btn-outline text-xs cursor-pointer">
          <Camera className="size-4 text-[#C8102E]" />
          {uploading ? "Uploading photo…" : photoUrl ? "Photo attached ✓" : "Add parcel photo (optional)"}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadPic(e.target.files?.[0])} />
        </label>

        <button type="submit" disabled={!nearest || uploading} className="coeur-btn-red px-6">
          Book Delivery &amp; Get Tracking Code
        </button>
      </div>
    </form>
  );
}

// =============================================================================
// INLINE QUOTE CALCULATOR
// =============================================================================
function QuotePanel({
  warehouses,
  onClose,
  onBookNow,
}: {
  warehouses: ReturnType<typeof useLogistics>["warehouses"];
  onClose: () => void;
  onBookNow: () => void;
}) {
  const [fromZone, setFromZone] = useState(DELIVERY_ZONES[0]!.id);
  const [toZone, setToZone] = useState(DELIVERY_ZONES[4]!.id);
  const [weight, setWeight] = useState("2");
  const [speed, setSpeed] = useState<"standard" | "express">("standard");

  const estimate = useMemo(() => {
    const a = DELIVERY_ZONES.find((z) => z.id === fromZone) ?? DELIVERY_ZONES[0]!;
    const b = DELIVERY_ZONES.find((z) => z.id === toZone) ?? DELIVERY_ZONES[1]!;
    const km = Math.max(2, haversineKm(a, b));
    const kg = Math.max(0.5, Number(weight) || 1);
    const base = 20 + km * 1.4 + kg * 4;
    const priceGhs = Math.round(speed === "express" ? base * 1.45 : base);
    const hub = assignNearestWarehouse(b, warehouses);
    const eta = km > 80 ? (speed === "express" ? "Next day" : "1–2 days") : speed === "express" ? "1–2 hours" : "Same day";
    return { km, priceGhs, hub, eta };
  }, [fromZone, toZone, weight, speed, warehouses]);

  return (
    <section className="coeur-surface mt-8 p-6 sm:p-7">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">Get an Instant Quote</h2>
          <p className="text-xs text-zinc-500">Quick delivery estimate across Ghana hubs.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 cursor-pointer">
          <X className="size-5" />
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-4">
        <label className="block text-xs font-semibold text-zinc-700">
          From Area
          <select value={fromZone} onChange={(e) => setFromZone(e.target.value)} className="coeur-input mt-1 text-xs">
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id}>{z.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          To Area
          <select value={toZone} onChange={(e) => setToZone(e.target.value)} className="coeur-input mt-1 text-xs">
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id}>{z.label}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Weight (kg)
          <input type="number" step="0.5" min="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Service
          <select value={speed} onChange={(e) => setSpeed(e.target.value as "standard" | "express")} className="coeur-input mt-1 text-xs">
            <option value="standard">Standard</option>
            <option value="express">Express</option>
          </select>
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-200 bg-[#f6f6f7] p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Estimated Cost</p>
          <p className="mt-0.5 text-3xl font-extrabold text-zinc-900">GHS {estimate.priceGhs}.00</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600">
            <CheckCircle2 className="size-3.5 text-emerald-600" />
            {estimate.eta} · ~{estimate.km} km · Hub: {estimate.hub?.warehouse.name || "Nearest Hub"}
          </p>
        </div>
        <button type="button" onClick={onBookNow} className="coeur-btn-red">
          Book This Delivery <ArrowRight className="size-4" />
        </button>
      </div>
    </section>
  );
}
