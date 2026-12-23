import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  Truck,
  Upload,
} from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DELIVERY_ZONES, isTerminalStatus, type ShipmentStatus } from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";

export const Route = createFileRoute("/driver")({
  head: () => ({
    meta: [{ title: "Driver Mobile Custody App — Coeur Logistics" }],
  }),
  component: DriverAppPage,
});

const NEXT_SCAN: Partial<Record<ShipmentStatus, { to: ShipmentStatus; label: string }>> = {
  CREATED: { to: "AT_WAREHOUSE", label: "Scan In at Warehouse" },
  AT_WAREHOUSE: { to: "IN_TRANSIT", label: "Scan Pickup (Take Custody)" },
  IN_TRANSIT: { to: "OUT_FOR_DELIVERY", label: "Start Final Delivery Run" },
  OUT_FOR_DELIVERY: { to: "DELIVERED", label: "Confirm Delivered" },
  REROUTED: { to: "OUT_FOR_DELIVERY", label: "Resume Final Delivery" },
};

async function compressPodImage(file: File): Promise<{ base64Data: string; contentType: string }> {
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

function DriverAppPage() {
  const {
    shipments,
    warehouses,
    hydrated,
    scanStatus,
    resolveReroute,
    completeRtoReturn,
    requestReroute,
  } = useLogistics();

  const [driverName, setDriverName] = useState("Emmanuel Tetteh");
  const [driverId, setDriverId] = useState("DRV-01");
  const [hubFilter, setHubFilter] = useState("ALL");
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [podMap, setPodMap] = useState<Record<string, { url: string; provider: string }>>({});
  const [flaggingId, setFlaggingId] = useState<string | null>(null);
  const [flagZone, setFlagZone] = useState(DELIVERY_ZONES[0]!.id);
  const [flagAddr, setFlagAddr] = useState("");
  const [flagNote, setFlagNote] = useState("");

  const scoped =
    hubFilter === "ALL" ? shipments : shipments.filter((s) => s.originWarehouseId === hubFilter);

  const activeJobs = scoped.filter((s) => !isTerminalStatus(s.status));
  const closedJobs = scoped.filter((s) => isTerminalStatus(s.status));
  const rtoUrgent = activeJobs.filter((s) => s.status === "CANCEL_REQUESTED_RTO");
  const rerouteUrgent = activeJobs.filter(
    (s) => s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver,
  );

  const uploadPod = async (trackingId: string, file?: File) => {
    if (!file) return;
    setUploadingId(trackingId);
    try {
      const { base64Data, contentType } = await compressPodImage(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          folder: "pod",
          fileName: `${trackingId}-pod.jpg`,
          contentType,
          base64Data,
        }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string; provider?: string };
      if (json.ok && json.url) {
        setPodMap((prev) => ({
          ...prev,
          [trackingId]: { url: json.url!, provider: json.provider || "cloudflare-r2" },
        }));
      }
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">Driver Mobile Custody View</h1>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
              PWA READY
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Scan pickups, capture Cloudflare R2 Proof-of-Delivery photos, and handle live mid-transit reroutes &amp; RTO returns.
          </p>
        </div>
      </div>

      {/* Driver Shift Config */}
      <section className="coeur-card mt-5 grid gap-3 p-4 sm:grid-cols-3">
        <label className="block text-xs text-slate-300">
          Driver Name
          <input
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            className="coeur-input mt-1 text-xs"
          />
        </label>
        <label className="block text-xs text-slate-300">
          Driver ID (Logged on Every Scan)
          <input
            value={driverId}
            onChange={(e) => setDriverId(e.target.value)}
            className="coeur-input mt-1 font-mono text-xs uppercase"
          />
        </label>
        <label className="block text-xs text-slate-300">
          Assigned Warehouse Filter
          <select
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            className="coeur-input mt-1 text-xs"
          >
            <option value="ALL" className="bg-slate-900">All Warehouses ({shipments.length})</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id} className="bg-slate-900">
                {w.code} — {w.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {/* Priority Alert Counters */}
      {(rtoUrgent.length > 0 || rerouteUrgent.length > 0) && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {rtoUrgent.length > 0 && (
            <div className="rounded-xl border border-rose-500/50 bg-rose-500/15 p-3.5 text-xs text-rose-200">
              <p className="flex items-center gap-1.5 font-semibold text-rose-100">
                <RotateCcw className="size-4 text-rose-400" /> {rtoUrgent.length} Return-to-Origin (RTO) Alert(s)
              </p>
              <p className="mt-1 text-rose-200/80">
                Stop delivery on cancelled parcels below and return them to the indicated hub.
              </p>
            </div>
          )}
          {rerouteUrgent.length > 0 && (
            <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3.5 text-xs text-amber-200">
              <p className="flex items-center gap-1.5 font-semibold text-amber-100">
                <Navigation className="size-4 text-amber-400" /> {rerouteUrgent.length} Mid-Transit Reroute Alert(s)
              </p>
              <p className="mt-1 text-amber-200/80">
                Confirm the updated drop-off address or drop the parcel at the nearest hub for re-sorting.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Active Route Cards */}
      <section className="mt-6 space-y-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
          <Truck className="size-4 text-sky-400" /> Active Deliveries ({activeJobs.length})
        </h2>

        {!hydrated ? (
          <div className="coeur-card p-8 text-center text-sm text-slate-400">Loading driver manifest…</div>
        ) : activeJobs.length === 0 ? (
          <div className="coeur-card p-8 text-center text-sm text-slate-400">
            No active shipments in this hub queue.{" "}
            <Link to="/ship" className="text-sky-400 hover:underline">
              Book a delivery
            </Link>{" "}
            to test scanning &amp; routing.
          </div>
        ) : (
          activeJobs.map((s) => {
            const next = NEXT_SCAN[s.status];
            const isRto = s.status === "CANCEL_REQUESTED_RTO";
            const isReroute = s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver;
            const pod = podMap[s.trackingId];

            return (
              <article
                key={s.trackingId}
                className={`coeur-card p-5 ${
                  isRto
                    ? "border-rose-500/60 bg-rose-950/15"
                    : isReroute
                      ? "border-amber-500/60 bg-amber-950/10"
                      : ""
                }`}
              >
                {/* Urgent RTO Action Box */}
                {isRto && s.rtoAlert && (
                  <div className="mb-4 rounded-lg border border-rose-500/50 bg-rose-500/15 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs">
                        <p className="flex items-center gap-1.5 font-semibold text-rose-200">
                          <AlertTriangle className="size-4 text-rose-400" /> CANCELLED IN TRANSIT — RETURN TO HUB
                        </p>
                        <p className="mt-1 text-slate-200">
                          Return Hub: <strong className="text-white">{s.rtoAlert.returnWarehouseName}</strong> (
                          {s.rtoAlert.returnDistanceKm} km) · Reason: {s.rtoAlert.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          completeRtoReturn(s.trackingId, {
                            driverId,
                            driverName,
                          })
                        }
                        className="coeur-btn-danger text-xs"
                      >
                        <RotateCcw className="size-3.5" /> Confirm Handover at Hub
                      </button>
                    </div>
                  </div>
                )}

                {/* Urgent Reroute Action Box */}
                {isReroute && s.rerouteAlert && (
                  <div className="mb-4 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3.5 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-amber-200">
                      <Navigation className="size-4 text-amber-400" /> LIVE REROUTE INSTRUCTION
                    </p>
                    <p className="mt-1 text-slate-300">
                      <span className="line-through text-slate-500">{s.rerouteAlert.previousAddress}</span> →{" "}
                      <strong className="text-white">
                        {s.rerouteAlert.newDestination.address}, {s.rerouteAlert.newDestination.city}
                      </strong>
                    </p>
                    <p className="mt-0.5 text-slate-400">Reason: {s.rerouteAlert.reason}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          resolveReroute(s.trackingId, {
                            driverId,
                            driverName,
                            dropAtNearestHub: false,
                          })
                        }
                        className="coeur-btn-amber text-xs"
                      >
                        Accept &amp; Deliver to New Address
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          resolveReroute(s.trackingId, {
                            driverId,
                            driverName,
                            dropAtNearestHub: true,
                          })
                        }
                        className="coeur-btn-secondary text-xs"
                      >
                        Drop at {s.rerouteAlert.recommendedHubName || "Nearest Hub"} for Re-Sort
                      </button>
                    </div>
                  </div>
                )}

                {/* Shipment Card Core */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/track/$id"
                        params={{ id: s.trackingId }}
                        className="font-mono text-base font-bold text-sky-400 hover:underline"
                      >
                        {s.trackingId}
                      </Link>
                      <StatusBadge status={s.status} />
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {s.priority}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-white">
                      {s.packageInfo.description}{" "}
                      <span className="text-xs text-slate-400">({s.packageInfo.weightKg} kg)</span>
                    </p>

                    <div className="space-y-1 text-xs text-slate-300">
                      <p className="flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-emerald-400" />
                        <span>
                          <strong>{s.receiver.name}</strong> — {s.activeDestination.address}, {s.activeDestination.city}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-400">
                        <Phone className="size-3.5 text-slate-500" />
                        <span className="font-mono">{s.receiver.phone}</span>
                        <span>·</span>
                        <Building2 className="size-3.5 text-slate-500" />
                        <span>
                          {s.originWarehouseName} ({s.originWarehouseCode})
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Primary Scan Button + Camera POD Upload */}
                  {!isRto && next && (
                    <div className="flex flex-col items-stretch gap-2 sm:items-end">
                      {next.to === "DELIVERED" && (
                        <label className="coeur-btn-secondary cursor-pointer text-xs">
                          {uploadingId === s.trackingId ? (
                            <span>Uploading to Cloudflare R2…</span>
                          ) : pod ? (
                            <>
                              <CheckCircle2 className="size-4 text-emerald-400" /> POD Attached ({pod.provider})
                            </>
                          ) : (
                            <>
                              <Camera className="size-4 text-sky-400" /> Snap Proof-of-Delivery (R2)
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => uploadPod(s.trackingId, e.target.files?.[0])}
                          />
                        </label>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          scanStatus(s.trackingId, next.to, {
                            actor: next.to === "AT_WAREHOUSE" ? "warehouse" : "driver",
                            driverId,
                            driverName,
                            podUrl: pod?.url,
                          })
                        }
                        className="coeur-btn-primary text-xs"
                      >
                        <Upload className="size-3.5" /> {next.label}
                      </button>
                    </div>
                  )}
                </div>

                {/* Card Footer Links */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
                  <Link to="/track/$id" params={{ id: s.trackingId }} className="font-medium text-sky-400 hover:underline">
                    View Full Custody Timeline →
                  </Link>
                  {!isRto && (
                    <button
                      type="button"
                      onClick={() => setFlaggingId(flaggingId === s.trackingId ? null : s.trackingId)}
                      className="text-slate-400 hover:text-amber-300"
                    >
                      ⚑ Flag Reroute / Delivery Exception
                    </button>
                  )}
                </div>

                {/* Driver Flag Reroute Inline Form */}
                {flaggingId === s.trackingId && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      requestReroute(s.trackingId, {
                        zoneId: flagZone,
                        address: flagAddr || "Alternate drop-off / Hub hold",
                        city: DELIVERY_ZONES.find((z) => z.id === flagZone)?.city || "Accra",
                        reason: flagNote || "Driver flagged reroute needed",
                        actor: "driver",
                      });
                      setFlaggingId(null);
                      setFlagAddr("");
                      setFlagNote("");
                    }}
                    className="mt-3 grid gap-2 border-t border-slate-800 pt-3 sm:grid-cols-3"
                  >
                    <select
                      value={flagZone}
                      onChange={(e) => setFlagZone(e.target.value)}
                      className="coeur-input text-xs"
                    >
                      {DELIVERY_ZONES.map((z) => (
                        <option key={z.id} value={z.id} className="bg-slate-900">
                          {z.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={flagAddr}
                      onChange={(e) => setFlagAddr(e.target.value)}
                      placeholder="New address or hub hold"
                      className="coeur-input text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={flagNote}
                        onChange={(e) => setFlagNote(e.target.value)}
                        placeholder="Exception note"
                        className="coeur-input flex-1 text-xs"
                      />
                      <button type="submit" className="coeur-btn-amber text-xs">
                        Flag
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Closed History */}
      {closedJobs.length > 0 && (
        <section className="coeur-card mt-8 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Completed &amp; Closed Custody ({closedJobs.length})
          </h2>
          <ul className="mt-3 divide-y divide-slate-800 text-xs">
            {closedJobs.map((s) => (
              <li key={s.trackingId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Link to="/track/$id" params={{ id: s.trackingId }} className="font-mono font-semibold text-sky-400 hover:underline">
                    {s.trackingId}
                  </Link>
                  <StatusBadge status={s.status} />
                  <span className="text-slate-300">{s.receiver.name}</span>
                </div>
                <span className="font-mono text-slate-500">
                  {s.originWarehouseCode} · {s.events.length} events
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
