import { createFileRoute } from "@tanstack/react-router";
import {
  AlertTriangle,
  Bike,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Star,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DELIVERY_ZONES, isTerminalStatus, type ShipmentStatus, type Warehouse } from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";
import { VEHICLE_PRICING } from "@/lib/pricing";

export const Route = createFileRoute("/ops")({
  head: () => ({
    meta: [{ title: "Staff & Warehouses — Coeur Logistics" }],
  }),
  component: StaffOpsPage,
});

type StaffTab = "deliveries" | "couriers" | "warehouses" | "alerts";

const NEXT_STEP: Partial<Record<ShipmentStatus, { to: ShipmentStatus; label: string }>> = {
  CREATED: { to: "AT_WAREHOUSE", label: "Check Into Hub" },
  AT_WAREHOUSE: { to: "IN_TRANSIT", label: "Hand to Courier" },
  IN_TRANSIT: { to: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  OUT_FOR_DELIVERY: { to: "DELIVERED", label: "Mark Delivered" },
  REROUTED: { to: "OUT_FOR_DELIVERY", label: "Resume Delivery" },
};

async function compressPod(file: File): Promise<{ base64Data: string; contentType: string }> {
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

function StaffOpsPage() {
  const { warehouses, shipments, couriers, seedDemoShipments } = useLogistics();
  const [tab, setTab] = useState<StaffTab>("deliveries");

  const stats = useMemo(() => {
    const openHubs = warehouses.filter((w) => w.active).length;
    const active = shipments.filter((s) => !isTerminalStatus(s.status)).length;
    const alerts = shipments.filter(
      (s) =>
        s.status === "CANCEL_REQUESTED_RTO" ||
        (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
    ).length;
    const pendingCouriers = couriers.filter((c) => c.approvalStatus === "pending").length;
    const onlineCouriers = couriers.filter((c) => c.approvalStatus === "approved" && c.isOnline).length;
    return { openHubs, active, alerts, pendingCouriers, onlineCouriers };
  }, [warehouses, shipments, couriers]);

  return (
    <AppShell>
      {/* Bold Coeur Crimson Operations Sub-Banner */}
      <div className="coeur-crimson-banner border-b border-red-900/40">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-red-100">Staff Operations Portal</p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Warehouses, Couriers &amp; Deliveries
              </h1>
              <p className="mt-1 text-sm text-red-100/90">
                Approve courier riders, manage hubs, update parcel progress, and resolve reroutes or mid-trip cancels.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void seedDemoShipments()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/15 px-4 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white hover:text-[#C8102E] cursor-pointer"
            >
              <RefreshCw className="size-3.5" /> Load Sample Parcels
            </button>
          </div>

          {/* 4 Crimson Glass Summary Numbers */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatBox label="Open Warehouses" value={`${stats.openHubs} / ${warehouses.length}`} />
            <StatBox label="Couriers Online" value={`${stats.onlineCouriers} live`} />
            <StatBox label="Active Deliveries" value={String(stats.active)} />
            <StatBox
              label="Needs Attention"
              value={String(stats.alerts + stats.pendingCouriers)}
              highlight={stats.alerts + stats.pendingCouriers > 0}
            />
          </div>

          {/* 4 Plain-English Tabs */}
          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("deliveries")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                tab === "deliveries"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-black/20 text-white hover:bg-black/30"
              }`}
            >
              <Package className="size-4" /> Deliveries ({shipments.length})
            </button>

            <button
              type="button"
              onClick={() => setTab("couriers")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                tab === "couriers"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-black/20 text-white hover:bg-black/30"
              }`}
            >
              <Bike className="size-4" /> Couriers ({couriers.length})
              {stats.pendingCouriers > 0 && (
                <span className="rounded-full bg-zinc-950 px-2 py-0.5 text-[11px] font-bold text-white">
                  {stats.pendingCouriers} new
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setTab("warehouses")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                tab === "warehouses"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-black/20 text-white hover:bg-black/30"
              }`}
            >
              <Building2 className="size-4" /> Warehouses ({warehouses.length})
            </button>

            <button
              type="button"
              onClick={() => setTab("alerts")}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition cursor-pointer ${
                tab === "alerts"
                  ? "bg-white text-[#C8102E] shadow-sm"
                  : "bg-black/20 text-white hover:bg-black/30"
              }`}
            >
              <AlertTriangle className="size-4" /> Needs Attention ({stats.alerts})
            </button>
          </div>
        </div>
      </div>

      {/* Tab Body */}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {tab === "deliveries" && <DeliveriesTab />}
        {tab === "couriers" && <CouriersTab />}
        {tab === "warehouses" && <WarehousesTab />}
        {tab === "alerts" && <AlertsTab />}
      </div>
    </AppShell>
  );
}

function StatBox({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div
      className={`rounded-xl border p-4 backdrop-blur-sm ${
        highlight ? "border-white bg-white text-[#C8102E] shadow-md" : "border-white/20 bg-white/10 text-white"
      }`}
    >
      <p className={`text-xs font-semibold ${highlight ? "text-[#C8102E]/80" : "text-red-100"}`}>{label}</p>
      <p className="mt-1 text-2xl font-extrabold">{value}</p>
    </div>
  );
}

// =============================================================================
// TAB 2: COURIERS & APPROVALS (Approve/Suspend Riders + Live Fleet View)
// =============================================================================
function CouriersTab() {
  const { couriers, setCourierApproval, toggleCourierOnline } = useLogistics();

  const sorted = useMemo(
    () =>
      [...couriers].sort((a, b) => {
        if (a.approvalStatus === "pending" && b.approvalStatus !== "pending") return -1;
        if (b.approvalStatus === "pending" && a.approvalStatus !== "pending") return 1;
        return b.updatedAt - a.updatedAt;
      }),
    [couriers],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-900">Courier Fleet &amp; Applications</h2>
          <p className="text-xs text-zinc-500">
            Approve new riders so they can toggle Online and appear on the customer route map.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {sorted.map((c) => {
          const Icon = c.vehicleType === "motorcycle" ? Bike : c.vehicleType === "van" ? Truck : Car;
          const isPending = c.approvalStatus === "pending";
          const isApproved = c.approvalStatus === "approved";

          return (
            <div
              key={c.id}
              className={`p-5 ${isPending ? "coeur-surface-red border-[#C8102E]" : "coeur-surface"}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                      isPending ? "bg-[#C8102E] text-white" : "bg-red-50 text-[#C8102E]"
                    }`}
                  >
                    <Icon className="size-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-zinc-900">{c.fullName}</h3>
                      <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-600">
                        #{c.code}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600">
                      {VEHICLE_PRICING[c.vehicleType].shortLabel} · <strong>{c.vehiclePlate}</strong> · {c.city}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {c.phone} · {c.experience} exp · ★ {c.rating.toFixed(1)} · {c.completedDeliveries} trips ·{" "}
                      <strong className="text-[#C8102E]">GHS {c.earningsGhs}</strong>
                    </p>
                  </div>
                </div>

                {/* Status Badge */}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                    isPending
                      ? "bg-[#C8102E] text-white"
                      : isApproved && c.busyTrackingId
                        ? "bg-amber-100 text-amber-900"
                        : isApproved && c.isOnline
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      isPending
                        ? "bg-white animate-pulse"
                        : isApproved && c.isOnline
                          ? "bg-emerald-600"
                          : "bg-zinc-400"
                    }`}
                  />
                  {isPending
                    ? "Pending Approval"
                    : c.approvalStatus === "suspended"
                      ? "Suspended"
                      : c.busyTrackingId
                        ? `Busy (${c.busyTrackingId})`
                        : c.isOnline
                          ? "Online & Free"
                          : "Offline"}
                </span>
              </div>

              {c.licensePhotoUrl && (
                <img
                  src={c.licensePhotoUrl}
                  alt={`${c.fullName} license`}
                  className="mt-3 max-h-28 rounded-lg border border-zinc-200 object-contain"
                />
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3">
                {isPending && (
                  <button
                    type="button"
                    onClick={() => void setCourierApproval(c.id, "approved")}
                    className="coeur-btn-red py-1.5 text-xs"
                  >
                    <ShieldCheck className="size-3.5" /> Approve Courier
                  </button>
                )}

                {isApproved && (
                  <button
                    type="button"
                    onClick={() => void toggleCourierOnline(c.id, !c.isOnline)}
                    className="coeur-btn-outline py-1.5 text-xs"
                  >
                    {c.isOnline ? "Set Offline" : "Set Online"}
                  </button>
                )}

                {c.approvalStatus !== "suspended" ? (
                  <button
                    type="button"
                    onClick={() => void setCourierApproval(c.id, "suspended")}
                    className="coeur-btn-outline py-1.5 text-xs text-[#C8102E] border-red-200"
                  >
                    <XCircle className="size-3.5" /> Suspend
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void setCourierApproval(c.id, "approved")}
                    className="coeur-btn-dark py-1.5 text-xs"
                  >
                    Re-Approve
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================================
// TAB 1: DELIVERIES (Ops + Driver Actions Unified & Plain English)
// =============================================================================
function DeliveriesTab() {
  const {
    shipments,
    warehouses,
    scanStatus,
    reassignWarehouse,
    resolveReroute,
    completeRtoReturn,
    cancelOrTriggerRto,
  } = useLogistics();

  const [staffName, setStaffName] = useState("Eric Mensah");
  const [driverId, setDriverId] = useState("1B77A455");
  const [hubFilter, setHubFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [podUrls, setPodUrls] = useState<Record<string, string>>({});

  const visible = shipments.filter((s) => {
    const matchHub = hubFilter === "ALL" || s.originWarehouseId === hubFilter;
    const text = `${s.trackingId} ${s.packageInfo.description} ${s.sender.name} ${s.receiver.name} ${s.activeDestination.address} ${s.originWarehouseName}`.toLowerCase();
    return matchHub && text.includes(search.toLowerCase());
  });

  const handlePod = async (trackingId: string, file?: File) => {
    if (!file) return;
    setUploadingId(trackingId);
    try {
      const { base64Data, contentType } = await compressPod(file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ folder: "pod", fileName: `${trackingId}-pod.jpg`, contentType, base64Data }),
      });
      const json = (await res.json()) as { ok: boolean; url?: string };
      if (json.ok && json.url) setPodUrls((p) => ({ ...p, [trackingId]: json.url! }));
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Staff / Driver Bar + Filters */}
      <div className="coeur-surface-red grid gap-3 p-4 sm:grid-cols-4">
        <label className="block text-xs font-semibold text-zinc-700">
          Your Name (Driver / Staff)
          <input value={staffName} onChange={(e) => setStaffName(e.target.value)} className="coeur-input mt-1 text-xs" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Courier / Staff ID
          <input value={driverId} onChange={(e) => setDriverId(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Filter by Hub
          <select value={hubFilter} onChange={(e) => setHubFilter(e.target.value)} className="coeur-input mt-1 text-xs">
            <option value="ALL">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </label>
        <label className="block text-xs font-semibold text-zinc-700">
          Search Parcels
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Code, name, or address…" className="coeur-input mt-1 text-xs" />
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="coeur-surface p-10 text-center text-sm text-zinc-500">
          No deliveries match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((s) => {
            const next = NEXT_STEP[s.status];
            const isRto = s.status === "CANCEL_REQUESTED_RTO";
            const isReroute = s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver;
            const open = expanded === s.trackingId;
            const history = [...s.events].sort((a, b) => b.timestamp - a.timestamp);
            const pod = podUrls[s.trackingId];

            return (
              <article
                key={s.trackingId}
                className={`coeur-surface p-5 ${
                  isRto ? "border-red-400 bg-red-50/40" : isReroute ? "border-amber-300 bg-amber-50/30" : ""
                }`}
              >
                {/* Urgent Mid-Trip Cancel Banner */}
                {isRto && s.rtoAlert && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 p-3.5 text-xs">
                    <div className="text-red-900">
                      <p className="font-bold">Cancelled mid-trip — Return parcel to hub</p>
                      <p className="mt-0.5">
                        Return to: <strong>{s.rtoAlert.returnWarehouseName}</strong> ({s.rtoAlert.returnDistanceKm} km) · Reason: {s.rtoAlert.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => completeRtoReturn(s.trackingId, { driverId, driverName: staffName })}
                      className="coeur-btn-red text-xs"
                    >
                      <RotateCcw className="size-3.5" /> Confirm Returned to Hub
                    </button>
                  </div>
                )}

                {/* Urgent Address Change Banner */}
                {isReroute && s.rerouteAlert && (
                  <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <p className="font-bold">Customer changed drop-off address</p>
                    <p className="mt-0.5">
                      New address: <strong>{s.rerouteAlert.newDestination.address}, {s.rerouteAlert.newDestination.city}</strong> (was {s.rerouteAlert.previousAddress})
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          resolveReroute(s.trackingId, { driverId, driverName: staffName, dropAtNearestHub: false })
                        }
                        className="coeur-btn-dark text-xs"
                      >
                        Deliver to New Address
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          resolveReroute(s.trackingId, { driverId, driverName: staffName, dropAtNearestHub: true })
                        }
                        className="coeur-btn-outline text-xs"
                      >
                        Drop at {s.rerouteAlert.recommendedHubName || "Nearest Hub"}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-extrabold text-zinc-900">{s.trackingId}</span>
                      <StatusBadge status={s.status} />
                      <span className="rounded bg-red-50 px-2 py-0.5 text-[11px] font-bold uppercase text-[#C8102E]">
                        {s.priority}
                      </span>
                      {s.quotedPriceGhs && (
                        <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                          GHS {s.quotedPriceGhs}
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-zinc-900">
                      {s.packageInfo.description}{" "}
                      <span className="font-normal text-zinc-500">({s.packageInfo.weightKg} kg)</span>
                    </p>
                    <p className="text-xs text-zinc-600">
                      <strong>{s.sender.name}</strong> → <strong>{s.receiver.name}</strong> ({s.activeDestination.address}, {s.activeDestination.city})
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-zinc-500">
                      <Truck className="size-3.5 text-[#C8102E]" />
                      {s.driverName
                        ? `With ${s.driverName} (${s.driverId}${s.driverVehiclePlate ? ` · ${s.driverVehiclePlate}` : ""})`
                        : "Waiting at warehouse"}
                    </p>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-col items-stretch gap-2 sm:items-end">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Change hub for ${s.trackingId}`}
                        value={s.originWarehouseId}
                        onChange={(e) => reassignWarehouse(s.trackingId, e.target.value)}
                        className="coeur-input w-52 py-1.5 text-xs"
                      >
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id}>{w.name}</option>
                        ))}
                      </select>

                      {!isRto && next && (
                        <button
                          type="button"
                          onClick={() =>
                            scanStatus(s.trackingId, next.to, {
                              actor: next.to === "AT_WAREHOUSE" ? "warehouse" : "driver",
                              driverId,
                              driverName: staffName,
                              podUrl: pod,
                            })
                          }
                          className="coeur-btn-red py-2 text-xs"
                        >
                          {next.label} →
                        </button>
                      )}
                    </div>

                    {!isRto && next?.to === "DELIVERED" && (
                      <label className="coeur-btn-outline py-1.5 text-xs cursor-pointer">
                        <Camera className="size-3.5 text-[#C8102E]" />
                        {uploadingId === s.trackingId
                          ? "Uploading photo…"
                          : pod
                            ? "Delivery photo attached ✓"
                            : "Attach delivery photo (optional)"}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={(e) => handlePod(s.trackingId, e.target.files?.[0])}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Footer Strip */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : s.trackingId)}
                    className="inline-flex items-center gap-1 font-semibold text-zinc-600 hover:text-[#C8102E] cursor-pointer"
                  >
                    History ({history.length}) {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  </button>

                  {!isTerminalStatus(s.status) && !isRto && (
                    <button
                      type="button"
                      onClick={() => cancelOrTriggerRto(s.trackingId, { reason: "Cancelled by staff", actor: "admin" })}
                      className="font-semibold text-zinc-500 hover:text-[#C8102E] cursor-pointer"
                    >
                      Cancel delivery
                    </button>
                  )}
                </div>

                {open && (
                  <ol className="mt-3 space-y-2 border-t border-zinc-200 pt-3">
                    {history.map((ev) => (
                      <li key={ev.id} className="rounded-md bg-[#f6f6f7] p-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <StatusBadge status={ev.status} />
                          <span className="font-mono text-[11px] text-zinc-500">
                            {new Date(ev.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-zinc-700">{ev.notes}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// TAB 3: WAREHOUSES (Manage Dummy & Real Hubs)
// =============================================================================
function WarehousesTab() {
  const { warehouses, saveWarehouse, removeWarehouse, resetDummyWarehouses } = useLogistics();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Accra");
  const [lat, setLat] = useState("5.6606");
  const [lng, setLng] = useState("-0.1656");
  const [capacity, setCapacity] = useState("250");
  const [managerName, setManagerName] = useState("");
  const [phone, setPhone] = useState("024 000 0000");

  const pickArea = (zoneId: string) => {
    const z = DELIVERY_ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    setCity(z.city);
    setLat(String(z.lat));
    setLng(String(z.lng));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      {/* Add Hub Form */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const wh: Warehouse = {
            id: `wh-${Date.now().toString(36)}`,
            code: `HUB-${warehouses.length + 1}`,
            name: name.trim(),
            zone: city.trim(),
            address: address.trim() || city.trim(),
            city: city.trim() || "Accra",
            lat: Number(lat) || 5.6037,
            lng: Number(lng) || -0.187,
            active: true,
            capacity: Math.max(10, Number(capacity) || 250),
            activePackages: 0,
            managerName: managerName.trim() || "Hub Manager",
            phone: phone.trim(),
            isDummy: true,
            createdAt: Date.now(),
          };
          await saveWarehouse(wh);
          setName("");
          setAddress("");
          setManagerName("");
        }}
        className="coeur-surface-red h-fit space-y-3.5 p-6"
      >
        <h2 className="text-base font-extrabold text-zinc-900">Add a Warehouse Hub</h2>
        <p className="text-xs text-zinc-500">
          Add test hubs now so bookings automatically route to whichever hub is closest.
        </p>

        <label className="block text-xs font-semibold text-zinc-700">
          Area (Auto-fills location)
          <select defaultValue="" onChange={(e) => pickArea(e.target.value)} className="coeur-input mt-1 text-xs">
            <option value="">-- Pick an area --</option>
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id}>{z.label} ({z.city})</option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-zinc-700">
          Hub Name
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. East Legon Hub" className="coeur-input mt-1 text-xs" />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-xs font-semibold text-zinc-700">
            Address
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / Landmark" className="coeur-input mt-1 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} className="coeur-input mt-1 text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-xs font-semibold text-zinc-700">
            Manager Name
            <input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="e.g. Luchk" className="coeur-input mt-1 text-xs" />
          </label>
          <label className="block text-xs font-semibold text-zinc-700">
            Max Parcels
            <input type="number" min={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
          </label>
        </div>

        <label className="block text-xs font-semibold text-zinc-700">
          Hub Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
        </label>

        <button type="submit" className="coeur-btn-red w-full text-xs">
          <Plus className="size-4" /> Save Warehouse
        </button>

        <button type="button" onClick={() => void resetDummyWarehouses()} className="coeur-btn-outline w-full text-xs">
          Reset 4 Starter Hubs
        </button>
      </form>

      {/* Hub List */}
      <div className="space-y-4">
        {warehouses.map((w) => {
          const pct = Math.min(100, Math.round((w.activePackages / Math.max(1, w.capacity)) * 100));
          return (
            <div key={w.id} className={`coeur-surface p-5 ${!w.active ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-zinc-900">{w.name}</h3>
                    <span className="rounded bg-red-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#C8102E]">
                      {w.code}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-600">
                    <MapPin className="size-3.5 text-[#C8102E]" />
                    {w.address}, {w.city}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500">
                    Manager: {w.managerName} · {w.phone}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void saveWarehouse({ ...w, active: !w.active })}
                    className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      w.active
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-zinc-300 bg-zinc-100 text-zinc-600"
                    }`}
                  >
                    {w.active ? "Open" : "Closed"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeWarehouse(w.id)}
                    aria-label={`Delete ${w.name}`}
                    className="rounded-md border border-zinc-200 p-1.5 text-zinc-400 hover:border-red-300 hover:text-[#C8102E] cursor-pointer"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between text-xs text-zinc-600">
                  <span>Space used: {w.activePackages} of {w.capacity} parcels</span>
                  <span className="font-semibold">{pct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className="h-full rounded-full bg-[#C8102E]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================================
// TAB 4: NEEDS ATTENTION (ONLY Address Changes & Mid-Trip Cancels)
// =============================================================================
function AlertsTab() {
  const { shipments, resolveReroute, completeRtoReturn } = useLogistics();

  const items = shipments.filter(
    (s) =>
      s.status === "CANCEL_REQUESTED_RTO" ||
      (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
  );

  if (items.length === 0) {
    return (
      <div className="coeur-surface p-12 text-center">
        <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
        <h3 className="mt-3 text-base font-bold text-zinc-900">Everything is running smoothly</h3>
        <p className="mt-1 text-xs text-zinc-500">
          When a customer changes an address mid-trip or cancels a parcel already with a courier, it shows up right here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {items.map((s) => (
        <div
          key={s.trackingId}
          className={`coeur-surface p-5 ${
            s.status === "CANCEL_REQUESTED_RTO" ? "border-red-300 bg-red-50/40" : "border-amber-300 bg-amber-50/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold text-zinc-900">{s.trackingId}</span>
                <StatusBadge status={s.status} />
              </div>
              {s.status === "CANCEL_REQUESTED_RTO" && s.rtoAlert && (
                <p className="mt-1.5 text-xs text-red-900">
                  Cancelled mid-trip. Return parcel to <strong>{s.rtoAlert.returnWarehouseName}</strong> ({s.rtoAlert.returnDistanceKm} km).
                </p>
              )}
              {s.status === "REROUTED" && s.rerouteAlert && (
                <p className="mt-1.5 text-xs text-amber-950">
                  <Navigation className="mr-1 inline size-3.5 text-amber-600" />
                  New drop-off: <strong>{s.rerouteAlert.newDestination.address}, {s.rerouteAlert.newDestination.city}</strong>.
                </p>
              )}
            </div>

            {s.status === "CANCEL_REQUESTED_RTO" ? (
              <button
                type="button"
                onClick={() =>
                  completeRtoReturn(s.trackingId, {
                    driverId: s.driverId || "1B77A455",
                    driverName: s.driverName || "Staff Courier",
                  })
                }
                className="coeur-btn-red text-xs"
              >
                Confirm Returned to Hub
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    resolveReroute(s.trackingId, {
                      driverId: s.driverId || "1B77A455",
                      driverName: s.driverName || "Staff Courier",
                      dropAtNearestHub: false,
                    })
                  }
                  className="coeur-btn-dark text-xs"
                >
                  Deliver to New Address
                </button>
                <button
                  type="button"
                  onClick={() =>
                    resolveReroute(s.trackingId, {
                      driverId: s.driverId || "1B77A455",
                      driverName: s.driverName || "Staff Courier",
                      dropAtNearestHub: true,
                    })
                  }
                  className="coeur-btn-outline text-xs"
                >
                  Drop at Nearest Hub
                </button>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
