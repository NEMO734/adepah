import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Download,
  History,
  Lock,
  MapPin,
  Navigation,
  RotateCcw,
  ShieldCheck,
  Truck,
  Unlock,
  Warehouse as WarehouseIcon,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Stamp, P5Star } from "@/components/p5/P5StarBurst";
import { Money } from "@/lib/locale";
import {
  DELIVERY_ZONES,
  canInstantCancel,
  canRequestReroute,
  isTerminalStatus,
  requiresRtoCancel,
} from "@/lib/logistics";
import { STAGES, currentStage, etaSeconds, formatCountdown, progress, stageLabel, useStore } from "@/lib/store";
import { playCancel, playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/order/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Order ${params.id} — Adepah` },
      { name: "description", content: "Live multi-hub tracking, rerouting, RTO controls, and verified digital pack downloads." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrackingPage,
});

const PATH = "M 40 200 C 140 40, 260 260, 380 120 S 560 60, 660 180";

function TrackingPage() {
  const { id } = Route.useParams();
  const { orders, now, hydrated, confirmOrderPayment, requestReroute, cancelOrRequestRto } = useStore();
  const order = orders.find((o) => o.id === id);

  const [verifying, setVerifying] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState<string | null>(null);
  const [vaultMessage, setVaultMessage] = useState("");

  // Self-service Reroute & Cancel/RTO state
  const [rerouteOpen, setRerouteOpen] = useState(false);
  const [rerouteZone, setRerouteZone] = useState(DELIVERY_ZONES[1]!.id);
  const [rerouteAddress, setRerouteAddress] = useState("");
  const [rerouteCity, setRerouteCity] = useState("Accra");
  const [rerouteReason, setRerouteReason] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Auto-verify Paystack redirect callback (?ref= or ?reference=)
  useEffect(() => {
    if (!order || order.paymentStatus === "paid") return;
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("reference") || params.get("ref") || order.paymentReference;
    if (!ref || order.paymentMethod === "direct_momo") return;

    if (params.get("reference") || params.get("ref")) {
      setVerifying(true);
      fetch("/api/payments/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: ref, orderId: order.id }),
      })
        .then((r) => r.json())
        .then((data: { ok: boolean; message?: string }) => {
          if (data.ok) {
            playStamp();
            confirmOrderPayment(order.id, ref);
            setVaultMessage(data.message || "Payment verified — your digital packs are unlocked!");
          }
        })
        .finally(() => setVerifying(false));
    }
  }, [order?.id, order?.paymentStatus]);

  const handleDownloadPack = async (productId: string, name: string) => {
    if (!order) return;
    setDownloadBusy(productId);
    setVaultMessage("");
    try {
      const res = await fetch("/api/digital/download", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId,
          orderId: order.id,
          paymentReference: order.paymentReference,
          localVerifiedPaid: order.paymentStatus === "paid",
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        downloadUrl?: string | null;
        fileName?: string;
        fallbackManifest?: string;
        error?: string;
      };
      if (!data.ok) {
        setVaultMessage(data.error || "Pack is still locked until payment is confirmed.");
        return;
      }

      playStamp();
      if (data.downloadUrl) {
        window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
        setVaultMessage(`Signed R2 download link opened for "${name}" (expires in 15 min).`);
      } else if (data.fallbackManifest) {
        const blob = new Blob([data.fallbackManifest], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = data.fileName || `${productId}-license.txt`;
        a.click();
        URL.revokeObjectURL(url);
        setVaultMessage(`Downloaded verified pack receipt for "${name}".`);
      }
    } catch {
      setVaultMessage("Network error requesting signed download link.");
    } finally {
      setDownloadBusy(null);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-background">
        <StoreHeader />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen font-sans text-foreground">
        <StoreHeader />
        <main className="mx-auto max-w-xl p-10 text-center">
          <div className="p5-panel p-8">
            <p className="font-display text-xl uppercase">Order not found.</p>
            <Link to="/orders" className="p5-btn-primary mt-4">
              ▶ Your orders
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const isPaid = order.paymentStatus === "paid";
  const hasDigitalItems = order.items.some((i) => i.isDigital);
  const stage = currentStage(order, now);
  const idx = STAGES.indexOf(stage);
  const p = progress(order, now);
  const eta = stage === "delivered" ? 0 : etaSeconds(order, now);
  const custodyLog = [...(order.custodyEvents ?? [])].sort((a, b) => b.timestamp - a.timestamp);

  const instantCancelAllowed = canInstantCancel(stage);
  const rtoCancelRequired = requiresRtoCancel(stage);
  const rerouteAllowed = canRequestReroute(stage);

  const submitReroute = (e: React.FormEvent) => {
    e.preventDefault();
    const res = requestReroute(order.id, {
      zoneId: rerouteZone,
      address: rerouteAddress,
      city: rerouteCity,
      reason: rerouteReason,
      actor: "customer",
    });
    if (res.ok) playStamp();
    setActionNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setRerouteOpen(false);
      setRerouteAddress("");
      setRerouteReason("");
    }
  };

  const submitCancel = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cancelOrRequestRto(order.id, {
      reason: cancelReason,
      actor: "customer",
    });
    if (res.ok) playCancel();
    setActionNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCancelOpen(false);
      setCancelReason("");
    }
  };

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1160px] px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 border-2 border-white bg-[#e60012] px-2.5 py-0.5 font-display text-xs uppercase tracking-widest text-[#ffe600] -rotate-1">
              <P5Star className="size-3.5" spin />{" "}
              {order.isDigitalOnly ? "DIGITAL PACK VAULT" : "LIVE MULTI-HUB INFILTRATION RADAR"}
            </div>
            <RansomText
              text={order.isDigitalOnly ? (isPaid ? "PACK UNLOCKED" : "PAYMENT PENDING") : stageLabel[stage]}
              as="h1"
              size="lg"
            />
            <p className="mt-2 text-sm text-white/80">
              Tracking <strong className="font-mono text-[#ffe600]">{order.id}</strong> · {order.customer.name}
              {order.momoNetwork ? ` · ${order.momoNetwork} MoMo (${order.momoPhone || order.customer.phone})` : ""}
            </p>
          </div>

          <div className="p5-panel px-5 py-3 text-right">
            <p className="font-display text-xs uppercase tracking-widest text-white/75">PAYMENT STATUS</p>
            <p className={`mt-1 inline-flex items-center gap-1.5 font-display text-xl ${isPaid ? "text-[#4ade80]" : "text-[#ffe600]"}`}>
              {isPaid ? (
                <>
                  <CheckCircle2 className="size-5" /> CONFIRMED PAID
                </>
              ) : (
                <>
                  <Clock className="size-5" /> {verifying ? "VERIFYING…" : "AWAITING MOMO"}
                </>
              )}
            </p>
          </div>
        </div>

        {/* DIGITAL EDITING PACK VAULT (STRICTLY LOCKED UNTIL PAYMENT CONFIRMED) */}
        {hasDigitalItems && (
          <section className={`p5-panel mt-6 border-2 p-6 ${isPaid ? "border-[#22c55e]" : "border-[#ffe600]"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {isPaid ? <Unlock className="size-6 text-[#4ade80]" /> : <Lock className="size-6 text-[#ffe600]" />}
                <div>
                  <h2 className="font-display text-xl uppercase tracking-wider text-white">
                    {isPaid ? "Digital Editing Packs Unlocked!" : "Digital Packs Locked — Awaiting Payment Confirmation"}
                  </h2>
                  <p className="text-xs text-white/75">
                    {isPaid
                      ? "Mobile Money payment is verified. Click download below to receive your time-limited Cloudflare R2 pack link."
                      : order.paymentMethod === "direct_momo"
                        ? `Your Direct MoMo Transaction ID (${order.momoTxId || "submitted"}) is awaiting seller confirmation in Creator Studio.`
                        : "Complete your Mobile Money payment prompt to automatically unlock your downloads."}
                  </p>
                </div>
              </div>

              {!isPaid && order.paymentMethod === "direct_momo" && (
                <Link to="/seller-dashboard" className="p5-btn-secondary text-xs">
                  Seller? Confirm in Creator Studio ↗
                </Link>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {order.items
                .filter((it) => it.isDigital)
                .map((it) => (
                  <div
                    key={it.productId}
                    className="flex flex-wrap items-center justify-between gap-4 border border-white/25 bg-[#09080a] p-4"
                  >
                    <div className="flex items-center gap-3">
                      <img src={it.image} alt="" className="size-14 border border-white object-cover" />
                      <div>
                        <p className="font-bold text-white">{it.name}</p>
                        <p className="font-mono text-xs text-white/65">
                          {it.fileFormat || "Digital Editing Pack"} {it.fileSizeLabel ? `· ${it.fileSizeLabel}` : ""}
                        </p>
                      </div>
                    </div>

                    {isPaid ? (
                      <button
                        disabled={downloadBusy === it.productId}
                        onClick={() => handleDownloadPack(it.productId, it.name)}
                        className="p5-btn-yellow inline-flex items-center gap-2 text-xs"
                      >
                        <Download className="size-4" />
                        {downloadBusy === it.productId ? "Generating R2 Link…" : "Download Editing Pack"}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 border border-[#ffe600]/60 bg-[#ffe600]/10 px-3 py-1.5 font-display text-xs uppercase text-[#ffe600]">
                        <Lock className="size-3.5" /> Locked Until Paid
                      </span>
                    )}
                  </div>
                ))}
            </div>

            {vaultMessage && (
              <p className="mt-3 flex items-center gap-2 text-xs font-bold text-[#4ade80]">
                <ShieldCheck className="size-4" /> {vaultMessage}
              </p>
            )}
          </section>
        )}

        {/* Physical Multi-Hub Delivery Radar, Rerouting, RTO & Chain of Custody */}
        {!order.isDigitalOnly && (
          <>
            {/* Hub Assignment + Active Custody Bar */}
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="p5-panel p-4">
                <p className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-[#ffe600]">
                  <WarehouseIcon className="size-4" /> Assigned Origin Hub
                </p>
                <p className="mt-1 font-bold text-white">
                  {order.originWarehouseName || "Accra Central Hub"}
                </p>
                <p className="font-mono text-xs text-white/65">
                  {order.originWarehouseCode || "HUB-AUTO"}
                  {order.dispatchDistanceKm ? ` · ${order.dispatchDistanceKm} km proximity dispatch` : ""}
                </p>
              </div>

              <div className="p5-panel p-4">
                <p className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-[#ffe600]">
                  <MapPin className="size-4" /> Active Destination
                </p>
                <p className="mt-1 font-bold text-white">
                  {order.activeDestination?.address || order.customer.address},{" "}
                  {order.activeDestination?.city || order.customer.city}
                </p>
                {order.originalDestination &&
                  order.activeDestination &&
                  order.originalDestination.address !== order.activeDestination.address && (
                    <p className="font-mono text-[11px] text-[#ffe600]">
                      Rerouted from: {order.originalDestination.address}
                    </p>
                  )}
              </div>

              <div className="p5-panel p-4">
                <p className="flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-[#ffe600]">
                  <Truck className="size-4" /> Current Custody
                </p>
                <p className="mt-1 font-bold text-white">
                  {order.courier || "Warehouse Dispatch Queue"}
                </p>
                <p className="font-mono text-xs text-white/65">
                  {order.driverId ? `Driver ID: ${order.driverId}` : "Awaiting driver scan"}
                </p>
              </div>
            </div>

            {/* Active Exception Banners (RTO / Reroute) */}
            {stage === "cancel_requested_rto" && order.rtoAlert && (
              <div className="mt-5 border-2 border-[#e60012] bg-[#e60012]/20 p-4">
                <div className="flex items-start gap-3">
                  <RotateCcw className="mt-0.5 size-6 shrink-0 text-[#ffe600]" />
                  <div>
                    <h3 className="font-display text-lg uppercase text-[#ffe600]">
                      IN-TRANSIT CANCELLATION — RETURN TO ORIGIN (RTO) ACTIVE
                    </h3>
                    <p className="mt-1 text-xs text-white/90">
                      Because your parcel was already in driver custody, it cannot simply vanish. Your driver has been
                      pinged to return the package to <strong>{order.rtoAlert.returnWarehouseName}</strong> (
                      {order.rtoAlert.returnDistanceKm} km away). Reason: <em>{order.rtoAlert.reason}</em>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {order.rerouteAlert && !order.rerouteAlert.acknowledgedByDriver && stage === "rerouted" && (
              <div className="mt-5 border-2 border-[#ffe600] bg-[#ffe600]/15 p-4">
                <div className="flex items-start gap-3">
                  <Navigation className="mt-0.5 size-6 shrink-0 text-[#ffe600]" />
                  <div>
                    <h3 className="font-display text-lg uppercase text-[#ffe600]">
                      LIVE REROUTE PUSHED TO DRIVER
                    </h3>
                    <p className="mt-1 text-xs text-white/90">
                      Active drop-off updated to{" "}
                      <strong>
                        {order.rerouteAlert.newDestination.address}, {order.rerouteAlert.newDestination.city}
                      </strong>
                      . Waiting for driver confirmation or hub re-sort at{" "}
                      <strong>{order.rerouteAlert.recommendedHubName || order.originWarehouseName}</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Radar SVG */}
            <section className="p5-panel relative mt-6 overflow-hidden p-5">
              {stage === "delivered" && (
                <div className="absolute top-4 right-4 z-20">
                  <P5Stamp label="MISSION COMPLETE" sub="PACKAGE DELIVERED" />
                </div>
              )}
              {stage === "cancelled" && (
                <div className="absolute top-4 right-4 z-20">
                  <P5Stamp label="CANCELLED" sub="STOPPED AT HUB" />
                </div>
              )}
              {stage === "returned_to_origin" && (
                <div className="absolute top-4 right-4 z-20">
                  <P5Stamp label="RTO CLOSED" sub="RETURNED TO WAREHOUSE" />
                </div>
              )}

              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-display text-sm text-[#ffe600]">
                <P5BurstBadge variant={stage === "cancel_requested_rto" ? "crimson" : "yellow"}>
                  {stageLabel[stage]}
                </P5BurstBadge>
                <span>
                  {stage === "delivered"
                    ? "★ DELIVERED ★"
                    : isTerminalStatus(stage)
                      ? "CLOSED"
                      : stage === "cancel_requested_rto"
                        ? "RTO IN PROGRESS"
                        : `ETA: ${formatCountdown(eta)}`}
                </span>
              </div>

              <svg viewBox="0 0 700 260" className="w-full border-2 border-white/30 bg-[#070608]">
                <defs>
                  <pattern id="p5-grid" width="35" height="35" patternUnits="userSpaceOnUse">
                    <path d="M 35 0 L 0 0 0 35" fill="none" stroke="rgba(230,0,18,0.18)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="700" height="260" fill="url(#p5-grid)" />
                <path d={PATH} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={12} strokeLinecap="square" strokeDasharray="10 6" />
                <path d={PATH} fill="none" pathLength={1} strokeDasharray={`${p} 1`} stroke="#e60012" strokeWidth={12} strokeLinecap="square" style={{ transition: "stroke-dasharray 1s linear" }} />
                <path d={PATH} fill="none" pathLength={1} strokeDasharray={`${p} 1`} stroke="#ffe600" strokeWidth={4} strokeLinecap="square" style={{ transition: "stroke-dasharray 1s linear" }} />
                <polygon points="40,184 54,200 40,216 26,200" fill="#e60012" stroke="#ffffff" strokeWidth="3" />
                <text x={55} y={242} textAnchor="middle" className="fill-white font-display text-xs uppercase tracking-wider">
                  {order.originWarehouseCode || "Hub"}
                </text>
                <polygon points="660,162 666,174 678,176 668,184 671,196 660,189 649,196 652,184 642,176 654,174" fill="#ffe600" stroke="#080808" strokeWidth="2.5" />
                <text x={655} y={222} textAnchor="middle" className="fill-[#ffe600] font-display text-xs uppercase tracking-wider">
                  ★ Drop-off
                </text>
                <Parcel p={p} />
              </svg>

              {/* Self-Service Customer Controls: Reroute & Smart Cancel/RTO */}
              {!isTerminalStatus(stage) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4">
                  <div className="flex flex-wrap gap-3">
                    {rerouteAllowed && (
                      <button
                        type="button"
                        onClick={() => {
                          setRerouteOpen((v) => !v);
                          setCancelOpen(false);
                        }}
                        className="p5-btn-yellow inline-flex items-center gap-1.5 text-xs"
                      >
                        <Navigation className="size-4" /> Request Address Reroute
                      </button>
                    )}

                    {(instantCancelAllowed || rtoCancelRequired) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelOpen((v) => !v);
                          setRerouteOpen(false);
                        }}
                        className="p5-btn-primary inline-flex items-center gap-1.5 text-xs"
                      >
                        {instantCancelAllowed ? (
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

                  <div className="flex flex-wrap gap-2">
                    <Link to="/courier" className="p5-btn-secondary text-xs">
                      ▶ Driver Mobile View
                    </Link>
                    <Link to="/admin" className="p5-btn-secondary text-xs">
                      ▶ Warehouse Ops
                    </Link>
                  </div>
                </div>
              )}

              {actionNotice && (
                <p
                  className={`mt-3 border-l-4 p-2.5 text-xs font-bold ${
                    actionNotice.ok
                      ? "border-[#ffe600] bg-[#ffe600]/10 text-[#ffe600]"
                      : "border-[#e60012] bg-[#e60012]/20 text-white"
                  }`}
                >
                  {actionNotice.text}
                </p>
              )}

              {/* Reroute Form */}
              {rerouteOpen && (
                <form onSubmit={submitReroute} className="mt-4 space-y-3 border-2 border-[#ffe600] bg-[#0a080b] p-4">
                  <h3 className="font-display text-sm uppercase text-[#ffe600]">
                    Reroute Package (Original Address Preserved in Audit Trail)
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-bold">
                      <span className="font-display uppercase text-white/75">New Delivery Zone</span>
                      <select
                        value={rerouteZone}
                        onChange={(e) => {
                          setRerouteZone(e.target.value);
                          const z = DELIVERY_ZONES.find((item) => item.id === e.target.value);
                          if (z) setRerouteCity(z.city);
                        }}
                        className="p5-input mt-1 w-full text-xs"
                      >
                        {DELIVERY_ZONES.map((z) => (
                          <option key={z.id} value={z.id} className="bg-[#080808]">
                            {z.label} ({z.city})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs font-bold">
                      <span className="font-display uppercase text-white/75">New Street / Hostel Address</span>
                      <input
                        required
                        value={rerouteAddress}
                        onChange={(e) => setRerouteAddress(e.target.value)}
                        placeholder="e.g. East Legon, Near A&C Mall"
                        className="p5-input mt-1 w-full text-xs"
                      />
                    </label>
                    <label className="block text-xs font-bold sm:col-span-2">
                      <span className="font-display uppercase text-white/75">Reason for Reroute</span>
                      <input
                        value={rerouteReason}
                        onChange={(e) => setRerouteReason(e.target.value)}
                        placeholder="e.g. Moved to campus hostel for the afternoon"
                        className="p5-input mt-1 w-full text-xs"
                      />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="p5-btn-yellow text-xs">
                      ▶ Confirm Reroute &amp; Ping Driver
                    </button>
                    <button type="button" onClick={() => setRerouteOpen(false)} className="p5-btn-secondary text-xs">
                      Close
                    </button>
                  </div>
                </form>
              )}

              {/* Smart Cancel / RTO Form */}
              {cancelOpen && (
                <form onSubmit={submitCancel} className="mt-4 space-y-3 border-2 border-[#e60012] bg-[#16080b] p-4">
                  <div className="flex items-start gap-2 text-xs text-white/90">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#ffe600]" />
                    <p>
                      {instantCancelAllowed
                        ? "This shipment is still at the warehouse. Cancelling now stops dispatch immediately and releases stock."
                        : "This shipment is ALREADY IN TRANSIT with a driver! Cancelling locks delivery and triggers Return-to-Origin (RTO) so the driver returns it to the nearest warehouse safely."}
                    </p>
                  </div>
                  <input
                    required
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Reason for cancellation (recorded in custody log)"
                    className="p5-input w-full text-xs"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="p5-btn-primary text-xs">
                      {instantCancelAllowed ? "✕ Confirm Instant Cancel" : "↩ Trigger Return-to-Origin (RTO)"}
                    </button>
                    <button type="button" onClick={() => setCancelOpen(false)} className="p5-btn-secondary text-xs">
                      Keep Delivery
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* Proof of Delivery Photo (Cloudflare R2) */}
            {order.proofOfDeliveryUrl && (
              <section className="p5-panel mt-6 p-5">
                <div className="flex items-center gap-2 font-display text-sm uppercase tracking-wider text-[#ffe600]">
                  <Camera className="size-4" /> Proof of Delivery Photo (Cloudflare R2)
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <img
                    src={order.proofOfDeliveryUrl}
                    alt="Proof of delivery"
                    className="max-h-56 border-2 border-white object-contain"
                  />
                  <div className="text-xs text-white/80">
                    <p className="font-bold text-white">Verified by {order.courier || "Driver"}</p>
                    {order.proofOfDeliveryAt && (
                      <p className="font-mono text-white/65">
                        Captured: {new Date(order.proofOfDeliveryAt).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Progress Timeline + Append-Only Chain-of-Custody Audit Log + Manifest */}
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              {/* Append-Only Chain of Custody Log */}
              <div className="p5-panel p-6">
                <div className="flex items-center justify-between border-b border-white/20 pb-3">
                  <h2 className="flex items-center gap-2 font-display text-lg uppercase tracking-wider text-[#ffe600]">
                    <History className="size-5" /> Chain-of-Custody Log ({custodyLog.length})
                  </h2>
                  <span className="font-mono text-[10px] uppercase text-white/60">APPEND-ONLY</span>
                </div>

                <ol className="mt-4 space-y-3">
                  {custodyLog.map((ev) => (
                    <li key={ev.id} className="border-l-4 border-[#e60012] bg-[#0a080b] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm uppercase text-[#ffe600]">
                          {stageLabel[ev.status]}
                        </span>
                        <span className="font-mono text-[11px] text-white/60">
                          {new Date(ev.timestamp).toLocaleTimeString()} · {ev.actor.toUpperCase()}
                        </span>
                      </div>
                      <p className="mt-1 text-white/90">{ev.notes}</p>
                      <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[10px] text-white/60">
                        {ev.warehouseName && <span>HUB: {ev.warehouseName}</span>}
                        {ev.driverName && <span>DRIVER: {ev.driverName} ({ev.driverId || "DRV"})</span>}
                        {typeof ev.lat === "number" && typeof ev.lng === "number" && (
                          <span>GPS: {ev.lat.toFixed(4)}, {ev.lng.toFixed(4)}</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Stage Checklist & Order Manifest */}
              <div className="space-y-6">
                <ol className="p5-panel space-y-3 p-6">
                  <h2 className="border-b border-white/20 pb-2 font-display text-lg uppercase tracking-wider text-[#ffe600]">
                    Standard Checkpoint Flow
                  </h2>
                  {STAGES.map((s, i) => {
                    const reached = idx >= 0 && i <= idx;
                    return (
                      <li key={s} className="flex items-center gap-3">
                        <span
                          className={`flex size-7 shrink-0 items-center justify-center border-2 font-display text-xs -skew-x-6 ${
                            reached
                              ? "border-white bg-[#e60012] text-[#ffe600] shadow-[3px_3px_0_#000]"
                              : "border-white/30 bg-[#141114] text-white/50"
                          }`}
                        >
                          {reached ? <Check className="size-4 skew-x-6" /> : <span className="skew-x-6">{i + 1}</span>}
                        </span>
                        <p className={`font-display text-sm uppercase tracking-wider ${reached ? "text-[#ffe600]" : "text-white/50"}`}>
                          {stageLabel[s]}
                        </p>
                      </li>
                    );
                  })}
                </ol>

                <div className="p5-panel flex flex-col justify-between p-6">
                  <div className="space-y-3">
                    {order.items.map((it) => (
                      <div key={it.productId} className="flex items-center gap-3 border-b border-white/20 pb-3 text-sm last:border-0">
                        <img src={it.image} alt="" width={56} height={56} className="size-14 border-2 border-white object-cover" />
                        <span className="flex-1 font-bold">{it.name} × {it.qty}</span>
                        <span className="font-display text-base text-[#ffe600]"><Money value={it.price * it.qty} /></span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 border-t-2 border-white pt-4">
                    <p className="flex items-baseline justify-between font-display text-xl">
                      <span>Total</span>
                      <span className="border-2 border-[#080808] bg-[#ffe600] px-2.5 py-0.5 text-[#080808] -skew-x-6">
                        <Money value={order.total} />
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Parcel({ p }: { p: number }) {
  if (typeof document === "undefined") return null;
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", PATH);
  const pt = el.getPointAtLength(el.getTotalLength() * p);
  return (
    <g transform={`translate(${pt.x} ${pt.y})`} style={{ transition: "transform 1s linear" }}>
      <polygon points="-18,-14 18,-14 14,14 -14,14" fill="#ffe600" stroke="#080808" strokeWidth={3} />
      <text y={5} textAnchor="middle" fontSize={14}>📦</text>
    </g>
  );
}
