import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Building2,
  Camera,
  Check,
  History,
  MapPin,
  Navigation,
  Package,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import {
  DELIVERY_ZONES,
  STANDARD_FLOW,
  STATUS_META,
  canInstantCancel,
  canRequestReroute,
  isTerminalStatus,
  requiresRtoCancel,
} from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";

export const Route = createFileRoute("/track/$id")({
  head: ({ params }) => ({
    meta: [{ title: `Tracking ${params.id} — Coeur Logistics` }],
  }),
  component: TrackShipmentPage,
});

function TrackShipmentPage() {
  const { id } = Route.useParams();
  const { shipments, hydrated, requestReroute, cancelOrTriggerRto } = useLogistics();
  const shipment = shipments.find((s) => s.trackingId.toUpperCase() === id.toUpperCase());

  const [rerouteOpen, setRerouteOpen] = useState(false);
  const [rerouteZone, setRerouteZone] = useState(DELIVERY_ZONES[1]!.id);
  const [rerouteAddress, setRerouteAddress] = useState("");
  const [rerouteCity, setRerouteCity] = useState("Accra");
  const [rerouteReason, setRerouteReason] = useState("");

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  if (!hydrated) {
    return (
      <AppShell>
        <div className="coeur-card p-10 text-center text-sm text-slate-400">Loading tracking dossier…</div>
      </AppShell>
    );
  }

  if (!shipment) {
    return (
      <AppShell>
        <div className="coeur-card mx-auto max-w-lg p-10 text-center">
          <Package className="mx-auto size-10 text-slate-500" />
          <h1 className="mt-3 text-xl font-bold text-white">Shipment &ldquo;{id}&rdquo; not found</h1>
          <p className="mt-2 text-sm text-slate-400">
            Double-check the tracking ID or book a new shipment to start tracking.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/" className="coeur-btn-secondary">
              Back to Lookup
            </Link>
            <Link to="/ship" className="coeur-btn-primary">
              Book Delivery
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const instantCancel = canInstantCancel(shipment.status);
  const rtoCancel = requiresRtoCancel(shipment.status);
  const reroutable = canRequestReroute(shipment.status);
  const terminal = isTerminalStatus(shipment.status);
  const flowIdx = STANDARD_FLOW.indexOf(shipment.status);
  const eventsDesc = [...shipment.events].sort((a, b) => b.timestamp - a.timestamp);

  const onReroute = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestReroute(shipment.trackingId, {
      zoneId: rerouteZone,
      address: rerouteAddress,
      city: rerouteCity,
      reason: rerouteReason,
      actor: "customer",
    });
    setNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setRerouteOpen(false);
      setRerouteAddress("");
      setRerouteReason("");
    }
  };

  const onCancel = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cancelOrTriggerRto(shipment.trackingId, {
      reason: cancelReason,
      actor: "customer",
    });
    setNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCancelOpen(false);
      setCancelReason("");
    }
  };

  return (
    <AppShell>
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-2xl font-bold tracking-tight text-white">{shipment.trackingId}</h1>
            <StatusBadge status={shipment.status} />
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] uppercase text-slate-300">
              {shipment.priority}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-400">
            {shipment.packageInfo.description} · {shipment.packageInfo.weightKg} kg · {shipment.packageInfo.category}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/driver" className="coeur-btn-secondary text-xs">
            <Truck className="size-3.5 text-amber-400" /> Driver Mobile View
          </Link>
          <Link to="/ops" className="coeur-btn-secondary text-xs">
            <Building2 className="size-3.5 text-sky-400" /> Ops Console
          </Link>
        </div>
      </div>

      {/* Exception Banners */}
      {shipment.status === "CANCEL_REQUESTED_RTO" && shipment.rtoAlert && (
        <div className="mt-5 rounded-xl border border-rose-500/50 bg-rose-500/15 p-4">
          <div className="flex items-start gap-3">
            <RotateCcw className="mt-0.5 size-5 shrink-0 text-rose-400" />
            <div className="text-sm">
              <p className="font-semibold text-rose-200">In-Transit Cancellation — Return to Origin (RTO) Active</p>
              <p className="mt-1 text-xs text-rose-200/80">
                Because a driver already has custody of this parcel, normal deletion is locked. Driver{" "}
                <strong>{shipment.driverName || "assigned"}</strong> has been directed to return it to{" "}
                <strong>{shipment.rtoAlert.returnWarehouseName}</strong> ({shipment.rtoAlert.returnDistanceKm} km). Reason:{" "}
                <em>{shipment.rtoAlert.reason}</em>.
              </p>
            </div>
          </div>
        </div>
      )}

      {shipment.status === "REROUTED" && shipment.rerouteAlert && !shipment.rerouteAlert.acknowledgedByDriver && (
        <div className="mt-5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-4">
          <div className="flex items-start gap-3">
            <Navigation className="mt-0.5 size-5 shrink-0 text-amber-400" />
            <div className="text-sm">
              <p className="font-semibold text-amber-200">Live Mid-Transit Reroute Pending Driver Confirmation</p>
              <p className="mt-1 text-xs text-amber-200/80">
                New destination:{" "}
                <strong>
                  {shipment.rerouteAlert.newDestination.address}, {shipment.rerouteAlert.newDestination.city}
                </strong>
                . Driver can either route directly or drop at{" "}
                <strong>{shipment.rerouteAlert.recommendedHubName || shipment.originWarehouseName}</strong> for re-sort.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Visual Checkpoint Progress Bar */}
      <section className="coeur-card mt-6 p-6">
        <div className="grid grid-cols-5 gap-2">
          {STANDARD_FLOW.map((step, i) => {
            const done = flowIdx >= 0 ? i <= flowIdx : step === "CREATED" || step === "AT_WAREHOUSE";
            return (
              <div key={step} className="flex flex-col items-center text-center">
                <div
                  className={`flex size-8 items-center justify-center rounded-full border text-xs font-semibold ${
                    done
                      ? "border-sky-400 bg-sky-500/20 text-sky-300"
                      : "border-slate-700 bg-slate-900 text-slate-500"
                  }`}
                >
                  {done ? <Check className="size-4" /> : i + 1}
                </div>
                <span className={`mt-2 text-[11px] font-medium ${done ? "text-slate-200" : "text-slate-500"}`}>
                  {STATUS_META[step].shortLabel}
                </span>
              </div>
            );
          })}
        </div>

        {/* Self-Service Customer Actions */}
        {!terminal && (
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-5">
            {reroutable && (
              <button
                type="button"
                onClick={() => {
                  setRerouteOpen((v) => !v);
                  setCancelOpen(false);
                }}
                className="coeur-btn-amber text-xs"
              >
                <Navigation className="size-4" /> Request Address Reroute
              </button>
            )}
            {(instantCancel || rtoCancel) && (
              <button
                type="button"
                onClick={() => {
                  setCancelOpen((v) => !v);
                  setRerouteOpen(false);
                }}
                className="coeur-btn-danger text-xs"
              >
                {instantCancel ? (
                  <>
                    <XCircle className="size-4" /> Cancel Order (Pre-Dispatch)
                  </>
                ) : (
                  <>
                    <RotateCcw className="size-4" /> Cancel In-Transit (Trigger RTO)
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {notice && (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-xs font-medium ${
              notice.ok
                ? "border-sky-500/40 bg-sky-500/10 text-sky-200"
                : "border-rose-500/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Reroute Drawer */}
        {rerouteOpen && (
          <form onSubmit={onReroute} className="mt-4 space-y-3 rounded-lg border border-amber-500/40 bg-slate-950/90 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Reroute Shipment (Original Destination Preserved in Audit Log)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                New Delivery Zone
                <select
                  value={rerouteZone}
                  onChange={(e) => {
                    setRerouteZone(e.target.value);
                    const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
                    if (z) setRerouteCity(z.city);
                  }}
                  className="coeur-input mt-1 text-xs"
                >
                  {DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.id} className="bg-slate-900">
                      {z.label} ({z.city})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                New Drop-Off Address
                <input
                  required
                  value={rerouteAddress}
                  onChange={(e) => setRerouteAddress(e.target.value)}
                  placeholder="e.g. East Legon, Near A&C Mall"
                  className="coeur-input mt-1 text-xs"
                />
              </label>
              <label className="block text-xs text-slate-300 sm:col-span-2">
                Reason for Reroute
                <input
                  value={rerouteReason}
                  onChange={(e) => setRerouteReason(e.target.value)}
                  placeholder="e.g. Recipient moved to campus office"
                  className="coeur-input mt-1 text-xs"
                />
              </label>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="coeur-btn-amber text-xs">
                Confirm Reroute &amp; Notify Driver
              </button>
              <button type="button" onClick={() => setRerouteOpen(false)} className="coeur-btn-secondary text-xs">
                Cancel
              </button>
            </div>
          </form>
        )}

        {/* Smart Cancel / RTO Drawer */}
        {cancelOpen && (
          <form onSubmit={onCancel} className="mt-4 space-y-3 rounded-lg border border-rose-500/40 bg-rose-950/20 p-4">
            <div className="flex items-start gap-2 text-xs text-rose-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-400" />
              <p>
                {instantCancel
                  ? "This parcel is still at the warehouse. Cancelling now halts dispatch immediately."
                  : "This parcel is ALREADY IN TRANSIT with a driver! Cancelling triggers Return-to-Origin (RTO) so the driver returns it cleanly to the nearest warehouse."}
              </p>
            </div>
            <input
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation (permanently logged)"
              className="coeur-input text-xs"
            />
            <div className="flex gap-2">
              <button type="submit" className="coeur-btn-danger text-xs">
                {instantCancel ? "Confirm Pre-Dispatch Cancel" : "Trigger Return-to-Origin (RTO)"}
              </button>
              <button type="button" onClick={() => setCancelOpen(false)} className="coeur-btn-secondary text-xs">
                Keep Delivery
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Key Logistics Cards */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="coeur-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
            <Building2 className="size-3.5 text-sky-400" /> Owning Warehouse
          </p>
          <p className="mt-1.5 font-semibold text-white">{shipment.originWarehouseName}</p>
          <p className="mt-0.5 font-mono text-xs text-slate-400">
            {shipment.originWarehouseCode} · {shipment.dispatchDistanceKm} km proximity match
          </p>
        </div>

        <div className="coeur-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
            <MapPin className="size-3.5 text-emerald-400" /> Active Destination
          </p>
          <p className="mt-1.5 font-semibold text-white">
            {shipment.activeDestination.address}, {shipment.activeDestination.city}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            Receiver: {shipment.receiver.name} ({shipment.receiver.phone})
          </p>
          {shipment.originalDestination.address !== shipment.activeDestination.address && (
            <p className="mt-1 font-mono text-[11px] text-amber-300">
              Original: {shipment.originalDestination.address}
            </p>
          )}
        </div>

        <div className="coeur-card p-5">
          <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
            <Truck className="size-3.5 text-indigo-400" /> Current Custody
          </p>
          <p className="mt-1.5 font-semibold text-white">
            {shipment.driverName || "Warehouse Dispatch Bay"}
          </p>
          <p className="mt-0.5 font-mono text-xs text-slate-400">
            {shipment.driverId ? `Driver ID: ${shipment.driverId}` : `Origin Hub: ${shipment.originWarehouseCode}`}
          </p>
        </div>
      </div>

      {/* Media Proofs (Package Photo & R2 Proof of Delivery) */}
      {(shipment.packageInfo.photoUrl || shipment.proofOfDeliveryUrl) && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {shipment.packageInfo.photoUrl && (
            <div className="coeur-card p-5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Camera className="size-4 text-sky-400" /> Package Intake Photo (R2)
              </p>
              <img
                src={shipment.packageInfo.photoUrl}
                alt="Package intake"
                className="mt-3 max-h-56 rounded-lg border border-slate-700 object-contain"
              />
            </div>
          )}
          {shipment.proofOfDeliveryUrl && (
            <div className="coeur-card p-5">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <Camera className="size-4 text-emerald-400" /> Proof of Delivery Photo (Cloudflare R2)
              </p>
              <img
                src={shipment.proofOfDeliveryUrl}
                alt="Proof of delivery"
                className="mt-3 max-h-56 rounded-lg border border-emerald-500/40 object-contain"
              />
              {shipment.proofOfDeliveryAt && (
                <p className="mt-2 font-mono text-[11px] text-slate-400">
                  Captured {new Date(shipment.proofOfDeliveryAt).toLocaleString()} by {shipment.driverName}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Append-Only Chain of Custody Audit Trail */}
      <section className="coeur-card mt-6 p-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white">
            <History className="size-4 text-sky-400" /> Chain-of-Custody Audit Log ({eventsDesc.length})
          </h2>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-400">
            APPEND-ONLY · IMMUTABLE
          </span>
        </div>

        <ol className="mt-4 space-y-3">
          {eventsDesc.map((ev) => (
            <li key={ev.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={ev.status} />
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(ev.timestamp).toLocaleString()} · {ev.actor.toUpperCase()}
                </span>
              </div>
              <p className="mt-2 text-slate-200">{ev.notes}</p>
              <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-slate-500">
                {ev.warehouseName && <span>HUB: {ev.warehouseName}</span>}
                {ev.driverName && (
                  <span>
                    DRIVER: {ev.driverName} ({ev.driverId || "DRV"})
                  </span>
                )}
                {typeof ev.lat === "number" && typeof ev.lng === "number" && (
                  <span>
                    GPS: {ev.lat.toFixed(4)}, {ev.lng.toFixed(4)}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>
    </AppShell>
  );
}
