import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Camera, MapPin, Navigation, RotateCcw, Upload, Warehouse as WarehouseIcon } from "lucide-react";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Star } from "@/components/p5/P5StarBurst";
import { DELIVERY_ZONES, isTerminalStatus } from "@/lib/logistics";
import { STAGES, currentStage, stageLabel, useStore, type Stage } from "@/lib/store";
import { playCancel, playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/courier")({
  head: () => ({
    meta: [
      { title: "Driver Mobile Custody & Dispatch — Adepah" },
      { name: "description", content: "Scan packages, upload Cloudflare R2 proof-of-delivery photos, and respond to live reroute & RTO alerts." },
    ],
  }),
  component: CourierPage,
});

const NEXT: Partial<Record<Stage, { to: Stage; label: string }>> = {
  placed: { to: "at_warehouse", label: "Scan In at Warehouse" },
  at_warehouse: { to: "in_transit", label: "Scan Pickup (Driver Custody)" },
  in_transit: { to: "out_for_delivery", label: "Start Final Delivery Run" },
  out_for_delivery: { to: "delivered", label: "Confirm Delivered" },
  rerouted: { to: "out_for_delivery", label: "Resume Final Delivery" },
};

async function fileToCompressedBase64(file: File): Promise<{ base64Data: string; contentType: string }> {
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

function CourierPage() {
  const {
    orders,
    warehouses,
    now,
    courierAction,
    acknowledgeReroute,
    completeRtoReturn,
    requestReroute,
    hydrated,
  } = useStore();

  const [driverName, setDriverName] = useState("Morgana (Phantom Courier)");
  const [driverId, setDriverId] = useState("DRV-ACC-07");
  const [hubFilter, setHubFilter] = useState("ALL");
  const [podUploading, setPodUploading] = useState<string | null>(null);
  const [podByOrder, setPodByOrder] = useState<Record<string, { url: string; provider: string }>>({});
  const [rerouteOrderId, setRerouteOrderId] = useState<string | null>(null);
  const [rerouteZone, setRerouteZone] = useState(DELIVERY_ZONES[0]!.id);
  const [rerouteAddress, setRerouteAddress] = useState("");
  const [rerouteNote, setRerouteNote] = useState("");

  const physicalOrders = orders.filter((o) => !o.isDigitalOnly);
  const filtered =
    hubFilter === "ALL"
      ? physicalOrders
      : physicalOrders.filter((o) => o.originWarehouseId === hubFilter);

  const active = filtered.filter((o) => !isTerminalStatus(currentStage(o, now)));
  const rtoUrgent = active.filter((o) => currentStage(o, now) === "cancel_requested_rto");
  const rerouteUrgent = active.filter(
    (o) => currentStage(o, now) === "rerouted" && o.rerouteAlert && !o.rerouteAlert.acknowledgedByDriver,
  );
  const done = filtered.filter((o) => isTerminalStatus(currentStage(o, now)));

  const handlePodUpload = async (orderId: string, file?: File) => {
    if (!file) return;
    setPodUploading(orderId);
    try {
      const { base64Data, contentType } = await fileToCompressedBase64(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          folder: "pod",
          fileName: `${orderId}-pod.jpg`,
          contentType,
          base64Data,
        }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string; provider?: string };
      if (json.ok && json.url) {
        setPodByOrder((prev) => ({
          ...prev,
          [orderId]: { url: json.url!, provider: json.provider || "cloudflare-r2" },
        }));
      }
    } finally {
      setPodUploading(null);
    }
  };

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1100px] px-4 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <P5Star className="size-7" spin />
            <div>
              <RansomText text="DRIVER MOBILE VIEW" as="h1" size="lg" />
              <p className="mt-1 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                ★ Custody Scans · Live Reroutes · In-Transit RTO Alerts · Cloudflare R2 Proof-of-Delivery
              </p>
            </div>
          </div>

          <Link to="/admin" className="p5-btn-secondary text-xs">
            ▶ Open Warehouse Ops
          </Link>
        </div>

        {/* Driver Identity & Hub Filter */}
        <div className="p5-panel mt-5 grid gap-4 p-5 sm:grid-cols-3">
          <label className="block font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <span>Driver Callsign</span>
            <input
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="p5-input mt-1 w-full text-sm font-bold"
            />
          </label>
          <label className="block font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <span>Driver ID (Logged on Every Scan)</span>
            <input
              value={driverId}
              onChange={(e) => setDriverId(e.target.value)}
              className="p5-input mt-1 w-full font-mono text-sm font-bold"
            />
          </label>
          <label className="block font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <span>Filter by Warehouse Hub</span>
            <select
              value={hubFilter}
              onChange={(e) => setHubFilter(e.target.value)}
              className="p5-input mt-1 w-full text-sm font-bold"
            >
              <option value="ALL" className="bg-[#080808]">All Active Hubs ({physicalOrders.length})</option>
              {warehouses.map((w) => (
                <option key={w.id} value={w.id} className="bg-[#080808]">
                  {w.code} — {w.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Urgent Driver Alerts Summary */}
        {(rtoUrgent.length > 0 || rerouteUrgent.length > 0) && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {rtoUrgent.length > 0 && (
              <div className="border-2 border-[#e60012] bg-[#e60012]/25 p-3.5 text-xs">
                <p className="flex items-center gap-2 font-display text-sm uppercase text-[#ffe600]">
                  <RotateCcw className="size-4" /> {rtoUrgent.length} IN-TRANSIT RTO RETURN(S) REQUIRED
                </p>
                <p className="mt-1 text-white/85">
                  Stop delivery on cancelled packages below and return them to the assigned warehouse hub.
                </p>
              </div>
            )}
            {rerouteUrgent.length > 0 && (
              <div className="border-2 border-[#ffe600] bg-[#ffe600]/15 p-3.5 text-xs">
                <p className="flex items-center gap-2 font-display text-sm uppercase text-[#ffe600]">
                  <Navigation className="size-4" /> {rerouteUrgent.length} MID-TRANSIT REROUTE ALERT(S)
                </p>
                <p className="mt-1 text-white/85">
                  Customer changed drop-off address mid-route. Confirm new destination or drop at nearest hub.
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex items-center gap-2">
          <P5Star className="size-5" />
          <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
            Active Deliveries ({active.length})
          </h2>
        </div>

        {hydrated && active.length === 0 && (
          <div className="p5-panel mt-3 p-6 text-center">
            <p className="text-sm text-white/75">
              No physical deliveries active right now. Place a physical product order to test proximity dispatch, rerouting, and RTO!
            </p>
          </div>
        )}

        <div className="mt-4 space-y-5">
          {active.map((o) => {
            const st = currentStage(o, now);
            const next = NEXT[st];
            const isRto = st === "cancel_requested_rto";
            const isReroute = st === "rerouted" && o.rerouteAlert && !o.rerouteAlert.acknowledgedByDriver;
            const uploadedPod = podByOrder[o.id];

            return (
              <div
                key={o.id}
                className={`p5-panel p-5 ${
                  isRto
                    ? "border-[#e60012] shadow-[6px_6px_0_#e60012]"
                    : isReroute
                      ? "border-[#ffe600] shadow-[6px_6px_0_#ffe600]"
                      : ""
                }`}
              >
                {/* Urgent RTO Banner */}
                {isRto && o.rtoAlert && (
                  <div className="mb-4 border-2 border-[#e60012] bg-[#e60012]/25 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs">
                        <p className="flex items-center gap-1.5 font-display text-sm uppercase text-[#ffe600]">
                          <AlertTriangle className="size-4" /> CANCELLED IN TRANSIT — RETURN TO HUB (RTO)
                        </p>
                        <p className="mt-1 text-white">
                          Return parcel to: <strong className="text-[#ffe600]">{o.rtoAlert.returnWarehouseName}</strong>{" "}
                          ({o.rtoAlert.returnDistanceKm} km) · Reason: {o.rtoAlert.reason}
                        </p>
                      </div>
                      <button
                        onClick={() => {
                          playCancel();
                          completeRtoReturn(o.id, driverName, driverId);
                        }}
                        className="p5-btn-primary text-xs"
                      >
                        ↩ Confirm Return Handover at Hub
                      </button>
                    </div>
                  </div>
                )}

                {/* Urgent Reroute Banner */}
                {isReroute && o.rerouteAlert && (
                  <div className="mb-4 border-2 border-[#ffe600] bg-[#ffe600]/15 p-3.5">
                    <p className="flex items-center gap-1.5 font-display text-sm uppercase text-[#ffe600]">
                      <Navigation className="size-4" /> LIVE REROUTE ALERT
                    </p>
                    <p className="mt-1 text-xs text-white">
                      Old: <span className="line-through text-white/60">{o.rerouteAlert.previousAddress}</span> → New:{" "}
                      <strong className="text-[#ffe600]">
                        {o.rerouteAlert.newDestination.address}, {o.rerouteAlert.newDestination.city}
                      </strong>{" "}
                      ({o.rerouteAlert.newDestination.label})
                    </p>
                    <p className="mt-0.5 text-xs text-white/75">Reason: {o.rerouteAlert.reason}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          playStamp();
                          acknowledgeReroute(o.id, driverName, driverId, false);
                        }}
                        className="p5-btn-yellow text-xs"
                      >
                        ▶ Accept &amp; Route to New Address
                      </button>
                      <button
                        onClick={() => {
                          playStamp();
                          acknowledgeReroute(o.id, driverName, driverId, true);
                        }}
                        className="p5-btn-secondary text-xs"
                      >
                        Drop at {o.rerouteAlert.recommendedHubName || "Nearest Hub"} for Re-Sort
                      </button>
                    </div>
                  </div>
                )}

                {/* Order Details & Main Scan Action */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg uppercase tracking-wider text-white">{o.id}</span>
                      <P5BurstBadge variant={isRto ? "crimson" : "yellow"}>{stageLabel[st]}</P5BurstBadge>
                      <span className="font-mono text-xs text-white/60 uppercase">{o.speed}</span>
                    </div>
                    <p className="flex items-center gap-1.5 text-white/85">
                      <MapPin className="size-3.5 text-[#ffe600]" />
                      <span>
                        <strong>{o.customer.name}</strong> — {o.activeDestination?.address || o.customer.address},{" "}
                        {o.activeDestination?.city || o.customer.city}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 font-mono text-xs text-white/65">
                      <WarehouseIcon className="size-3.5 text-[#e60012]" />
                      Hub: {o.originWarehouseName || "Default Hub"} ({o.originWarehouseCode || "HUB"}) ·{" "}
                      {o.items.reduce((n, i) => n + i.qty, 0)} item(s)
                    </p>
                  </div>

                  {!isRto && next && (
                    <div className="flex flex-col items-end gap-2">
                      {/* Optional Proof of Delivery Upload before confirming Delivered */}
                      {next.to === "delivered" && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 border border-white/50 bg-[#0b090d] px-3 py-1.5 font-display text-[11px] uppercase text-[#ffe600] hover:border-[#ffe600]">
                          {podUploading === o.id ? (
                            <span>Uploading to Cloudflare R2…</span>
                          ) : uploadedPod ? (
                            <>
                              <Camera className="size-3.5 text-[#4ade80]" /> POD Photo Ready ({uploadedPod.provider})
                            </>
                          ) : (
                            <>
                              <Upload className="size-3.5" /> Attach Proof-of-Delivery Photo (R2)
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => handlePodUpload(o.id, e.target.files?.[0])}
                          />
                        </label>
                      )}

                      <button
                        onClick={() => {
                          playStamp();
                          courierAction(o.id, next.to, driverName, {
                            driverId,
                            podUrl: uploadedPod?.url,
                          });
                        }}
                        className="p5-btn-yellow text-xs"
                      >
                        ▶ {next.label}
                      </button>
                    </div>
                  )}
                </div>

                {/* Segmented P5 Stage Bar */}
                <div className="mt-4 flex gap-1.5">
                  {STAGES.map((s, i) => (
                    <span
                      key={s}
                      className={`h-2.5 flex-1 -skew-x-12 border border-white/40 ${
                        isRto
                          ? "bg-[#e60012]/40"
                          : i <= STAGES.indexOf(st)
                            ? "bg-[#e60012]"
                            : "bg-[#181418]"
                      }`}
                    />
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to="/order/$id"
                    params={{ id: o.id }}
                    className="font-display text-xs uppercase tracking-wider text-[#ffe600] hover:underline"
                  >
                    ▶ Open Customer Radar &amp; Custody Log
                  </Link>

                  {!isRto && (
                    <button
                      type="button"
                      onClick={() => setRerouteOrderId(rerouteOrderId === o.id ? null : o.id)}
                      className="font-display text-xs uppercase tracking-wider text-white/75 hover:text-[#ffe600]"
                    >
                      ⚑ Trigger Driver Reroute Exception
                    </button>
                  )}
                </div>

                {/* Inline Driver Reroute Trigger */}
                {rerouteOrderId === o.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      playStamp();
                      requestReroute(o.id, {
                        zoneId: rerouteZone,
                        address: rerouteAddress || "Alternate drop-off / Hub hold",
                        city: DELIVERY_ZONES.find((z) => z.id === rerouteZone)?.city || "Accra",
                        reason: rerouteNote || "Driver flagged reroute needed",
                        actor: "driver",
                      });
                      setRerouteOrderId(null);
                      setRerouteAddress("");
                      setRerouteNote("");
                    }}
                    className="mt-3 grid gap-2 border-t border-white/20 pt-3 sm:grid-cols-3"
                  >
                    <select
                      value={rerouteZone}
                      onChange={(e) => setRerouteZone(e.target.value)}
                      className="p5-input text-xs"
                    >
                      {DELIVERY_ZONES.map((z) => (
                        <option key={z.id} value={z.id} className="bg-[#080808]">
                          {z.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={rerouteAddress}
                      onChange={(e) => setRerouteAddress(e.target.value)}
                      placeholder="New drop-off / alternate address"
                      className="p5-input text-xs"
                    />
                    <div className="flex gap-2">
                      <input
                        value={rerouteNote}
                        onChange={(e) => setRerouteNote(e.target.value)}
                        placeholder="Exception note"
                        className="p5-input flex-1 text-xs"
                      />
                      <button type="submit" className="p5-btn-primary text-xs">
                        Flag
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        {/* Completed / Closed Custody Records */}
        {done.length > 0 && (
          <div className="p5-panel mt-8 p-5">
            <h2 className="font-display text-lg uppercase tracking-wider text-[#ffe600]">
              Closed / Completed Shipments ({done.length})
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              {done.map((o) => {
                const st = currentStage(o, now);
                return (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2 last:border-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[#e60012]">★</span>
                      <Link to="/order/$id" params={{ id: o.id }} className="font-mono font-bold text-[#ffe600] hover:underline">
                        {o.id}
                      </Link>
                      <span>— {o.customer.name} ({stageLabel[st]})</span>
                    </div>
                    <span className="font-mono text-xs text-white/60">
                      {o.originWarehouseCode || "HUB"} · {o.custodyEvents?.length ?? o.events.length} custody events
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
