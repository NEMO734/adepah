import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Building2,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Truck,
  UserCheck,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { DELIVERY_ZONES, isTerminalStatus, type Warehouse } from "@/lib/logistics";
import { useLogistics } from "@/lib/logisticsStore";

export const Route = createFileRoute("/ops")({
  head: () => ({
    meta: [{ title: "Operations & Warehouse Dashboard — Coeur Logistics" }],
  }),
  component: OpsDashboardPage,
});

type OpsTab = "warehouses" | "shipments" | "exceptions";

function OpsDashboardPage() {
  const { warehouses, shipments, seedDemoShipments } = useLogistics();
  const [tab, setTab] = useState<OpsTab>("warehouses");

  const stats = useMemo(() => {
    const activeHubs = warehouses.filter((w) => w.active).length;
    const inTransit = shipments.filter(
      (s) => s.status === "IN_TRANSIT" || s.status === "OUT_FOR_DELIVERY" || s.status === "REROUTED",
    ).length;
    const rtoActive = shipments.filter((s) => s.status === "CANCEL_REQUESTED_RTO").length;
    const reroutePending = shipments.filter(
      (s) => s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver,
    ).length;
    const delivered = shipments.filter((s) => s.status === "DELIVERED").length;
    return { activeHubs, inTransit, rtoActive, reroutePending, delivered, exceptions: rtoActive + reroutePending };
  }, [warehouses, shipments]);

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Operations &amp; Warehouse Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage multi-hub warehouses (dummy or live), monitor full chain-of-custody records, assign drivers, and clear exceptions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void seedDemoShipments()} className="coeur-btn-secondary text-xs">
            <RefreshCw className="size-3.5 text-sky-400" /> Seed Sample Shipments
          </button>
          <Link to="/ship" className="coeur-btn-primary text-xs">
            <Plus className="size-3.5" /> New Shipment
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <KpiCard label="Active Warehouses" value={`${stats.activeHubs} / ${warehouses.length}`} tone="text-sky-400" />
        <KpiCard label="Total Shipments" value={String(shipments.length)} tone="text-white" />
        <KpiCard label="In Transit" value={String(stats.inTransit)} tone="text-indigo-400" />
        <KpiCard
          label="Exceptions (RTO / Reroute)"
          value={String(stats.exceptions)}
          tone={stats.exceptions > 0 ? "text-rose-400" : "text-slate-300"}
        />
        <KpiCard label="Delivered" value={String(stats.delivered)} tone="text-emerald-400" />
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setTab("warehouses")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "warehouses"
              ? "bg-sky-500/15 text-sky-300 border border-sky-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-white border border-transparent"
          }`}
        >
          <Building2 className="size-4" /> Warehouses &amp; Dummy Hubs ({warehouses.length})
        </button>

        <button
          onClick={() => setTab("shipments")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "shipments"
              ? "bg-sky-500/15 text-sky-300 border border-sky-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-white border border-transparent"
          }`}
        >
          <Package className="size-4" /> Dispatch &amp; Custody Records ({shipments.length})
        </button>

        <button
          onClick={() => setTab("exceptions")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            tab === "exceptions"
              ? "bg-rose-500/15 text-rose-300 border border-rose-500/40"
              : "text-slate-400 hover:bg-slate-800/70 hover:text-white border border-transparent"
          }`}
        >
          <AlertTriangle className="size-4" /> Exceptions Queue ({stats.exceptions})
        </button>
      </div>

      <div className="mt-6">
        {tab === "warehouses" && <WarehouseManager />}
        {tab === "shipments" && <ShipmentsLedger />}
        {tab === "exceptions" && <ExceptionsQueue />}
      </div>
    </AppShell>
  );
}

function KpiCard({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="coeur-card p-4">
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

// =============================================================================
// TAB 1: WAREHOUSE & DUMMY HUB MANAGER
// =============================================================================
function WarehouseManager() {
  const { warehouses, saveWarehouse, removeWarehouse, resetDummyWarehouses } = useLogistics();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [zone, setZone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Accra");
  const [lat, setLat] = useState("5.6606");
  const [lng, setLng] = useState("-0.1656");
  const [capacity, setCapacity] = useState("250");
  const [managerName, setManagerName] = useState("");
  const [phone, setPhone] = useState("+233240000000");

  const applyPreset = (zoneId: string) => {
    const z = DELIVERY_ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    setZone(z.label);
    setCity(z.city);
    setLat(String(z.lat));
    setLng(String(z.lng));
  };

  const addHub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const wh: Warehouse = {
      id: `wh-${Date.now().toString(36)}`,
      code: (code.trim() || `HUB-${warehouses.length + 1}`).toUpperCase(),
      name: name.trim(),
      zone: zone.trim() || city.trim(),
      address: address.trim() || zone.trim() || city.trim(),
      city: city.trim() || "Accra",
      lat: Number(lat) || 5.6037,
      lng: Number(lng) || -0.187,
      active: true,
      capacity: Math.max(10, Number(capacity) || 250),
      activePackages: 0,
      managerName: managerName.trim() || "Hub Lead",
      phone: phone.trim() || "+233240000000",
      isDummy: true,
      createdAt: Date.now(),
    };
    await saveWarehouse(wh);
    setName("");
    setCode("");
    setAddress("");
    setManagerName("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* Add Hub Form */}
      <form onSubmit={addHub} className="coeur-card h-fit space-y-3.5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Building2 className="size-4 text-sky-400" /> Add Dummy / Live Warehouse
        </div>
        <p className="text-xs text-slate-400">
          Model virtual hubs with GPS coordinates right now — incoming shipments automatically match the nearest active hub.
        </p>

        <label className="block text-xs text-slate-300">
          Quick Coordinate Preset
          <select defaultValue="" onChange={(e) => applyPreset(e.target.value)} className="coeur-input mt-1 text-xs">
            <option value="" className="bg-slate-900">-- Pick a Ghana zone --</option>
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id} className="bg-slate-900">
                {z.label} ({z.lat}, {z.lng})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="col-span-2 block text-xs text-slate-300">
            Hub Name
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Legon West Hub" className="coeur-input mt-1 text-xs" />
          </label>
          <label className="block text-xs text-slate-300">
            Code
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="HUB-LG1" className="coeur-input mt-1 font-mono text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-xs text-slate-300">
            Address / Landmark
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Okponglo Junction" className="coeur-input mt-1 text-xs" />
          </label>
          <label className="block text-xs text-slate-300">
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} className="coeur-input mt-1 text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <label className="block text-xs text-slate-300">
            Latitude
            <input required value={lat} onChange={(e) => setLat(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
          </label>
          <label className="block text-xs text-slate-300">
            Longitude
            <input required value={lng} onChange={(e) => setLng(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
          </label>
          <label className="block text-xs text-slate-300">
            Capacity
            <input type="number" min={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-xs text-slate-300">
            Manager
            <input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="Luchk / Ops Lead" className="coeur-input mt-1 text-xs" />
          </label>
          <label className="block text-xs text-slate-300">
            Phone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="coeur-input mt-1 font-mono text-xs" />
          </label>
        </div>

        <button type="submit" className="coeur-btn-primary w-full text-xs">
          <Plus className="size-4" /> Register Warehouse Hub
        </button>

        <button
          type="button"
          onClick={() => void resetDummyWarehouses()}
          className="coeur-btn-secondary w-full text-xs"
        >
          <RefreshCw className="size-3.5" /> Reset 4 Default Dummy Hubs
        </button>
      </form>

      {/* Hub Cards */}
      <div className="space-y-4">
        {warehouses.map((w) => {
          const pct = Math.min(100, Math.round((w.activePackages / Math.max(1, w.capacity)) * 100));
          return (
            <div key={w.id} className={`coeur-card p-5 transition ${!w.active ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-sky-300">
                      {w.code}
                    </span>
                    <h3 className="text-base font-semibold text-white">{w.name}</h3>
                    {w.isDummy && (
                      <span className="rounded border border-slate-700 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        DUMMY HUB
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-300">
                    <MapPin className="size-3.5 text-sky-400" />
                    {w.address}, {w.city} ·{" "}
                    <span className="font-mono text-slate-400">
                      ({w.lat.toFixed(4)}, {w.lng.toFixed(4)})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Manager: {w.managerName} · <span className="font-mono">{w.phone}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void saveWarehouse({ ...w, active: !w.active })}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      w.active
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-700 bg-slate-800/80 text-slate-400"
                    }`}
                  >
                    {w.active ? "● Online" : "○ Offline"}
                  </button>
                  <button
                    onClick={() => void removeWarehouse(w.id)}
                    aria-label={`Delete ${w.name}`}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-400 transition hover:border-rose-500/50 hover:text-rose-400"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex justify-between font-mono text-[11px] text-slate-400">
                  <span>
                    Shelf Inventory: {w.activePackages} / {w.capacity} parcels
                  </span>
                  <span className={pct > 85 ? "text-rose-400" : "text-sky-300"}>{pct}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all ${pct > 85 ? "bg-rose-500" : "bg-sky-500"}`}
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
// TAB 2: MASTER DISPATCH & CHAIN-OF-CUSTODY RECORDS
// =============================================================================
function ShipmentsLedger() {
  const { shipments, warehouses, assignDriver, reassignWarehouse, cancelOrTriggerRto } = useLogistics();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [driverDraft, setDriverDraft] = useState<Record<string, string>>({});

  const filtered = shipments.filter((s) => {
    const matchesStatus = statusFilter === "ALL" || s.status === statusFilter;
    const text = `${s.trackingId} ${s.packageInfo.description} ${s.sender.name} ${s.receiver.name} ${s.activeDestination.address} ${s.originWarehouseName} ${s.driverName ?? ""}`.toLowerCase();
    return matchesStatus && text.includes(search.toLowerCase());
  });

  return (
    <div className="coeur-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap flex-1 items-center gap-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tracking ID, item, sender, receiver, hub, or driver…"
            className="coeur-input max-w-md text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="coeur-input w-48 text-xs"
          >
            <option value="ALL" className="bg-slate-900">All Statuses</option>
            <option value="AT_WAREHOUSE" className="bg-slate-900">At Warehouse</option>
            <option value="IN_TRANSIT" className="bg-slate-900">In Transit</option>
            <option value="OUT_FOR_DELIVERY" className="bg-slate-900">Out for Delivery</option>
            <option value="REROUTED" className="bg-slate-900">Rerouted</option>
            <option value="CANCEL_REQUESTED_RTO" className="bg-slate-900">RTO Active</option>
            <option value="DELIVERED" className="bg-slate-900">Delivered</option>
            <option value="RETURNED_TO_ORIGIN" className="bg-slate-900">Returned to Hub</option>
            <option value="CANCELLED" className="bg-slate-900">Cancelled</option>
          </select>
        </div>
        <span className="font-mono text-xs text-slate-400">{filtered.length} record(s)</span>
      </div>

      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-400">No shipments match your filter.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const isOpen = expanded === s.trackingId;
            const logDesc = [...s.events].sort((a, b) => b.timestamp - a.timestamp);
            const draftName = driverDraft[s.trackingId] ?? s.driverName ?? "";

            return (
              <div key={s.trackingId} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to="/track/$id"
                        params={{ id: s.trackingId }}
                        className="font-mono text-sm font-bold text-sky-400 hover:underline"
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
                    <p className="text-xs text-slate-400">
                      From <strong className="text-slate-200">{s.sender.name}</strong> → To{" "}
                      <strong className="text-slate-200">{s.receiver.name}</strong> ({s.activeDestination.address},{" "}
                      {s.activeDestination.city})
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Custody: {s.driverName ? `${s.driverName} (${s.driverId})` : `Hub Bay (${s.originWarehouseCode})`}
                    </p>
                  </div>

                  {/* Inline Dispatch Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Reassign hub for ${s.trackingId}`}
                      value={s.originWarehouseId}
                      onChange={(e) => reassignWarehouse(s.trackingId, e.target.value)}
                      className="coeur-input w-48 py-1.5 text-xs"
                    >
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id} className="bg-slate-900">
                          {w.code} — {w.name}
                        </option>
                      ))}
                    </select>

                    {!isTerminalStatus(s.status) && (
                      <div className="flex items-center gap-1">
                        <input
                          value={draftName}
                          onChange={(e) =>
                            setDriverDraft((prev) => ({ ...prev, [s.trackingId]: e.target.value }))
                          }
                          placeholder="Assign driver…"
                          className="coeur-input w-36 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!draftName.trim()) return;
                            assignDriver(
                              s.trackingId,
                              `DRV-${Math.floor(10 + Math.random() * 89)}`,
                              draftName.trim(),
                            );
                          }}
                          title="Assign driver custody"
                          className="coeur-btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <UserCheck className="size-3.5 text-sky-400" />
                        </button>
                      </div>
                    )}

                    {!isTerminalStatus(s.status) && s.status !== "CANCEL_REQUESTED_RTO" && (
                      <button
                        type="button"
                        onClick={() =>
                          cancelOrTriggerRto(s.trackingId, {
                            reason: "Cancelled by Operations Dispatcher",
                            actor: "admin",
                          })
                        }
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                      >
                        <RotateCcw className="mr-1 inline size-3" /> Cancel / RTO
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : s.trackingId)}
                      className="coeur-btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      Audit ({logDesc.length}){" "}
                      {isOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
                    {logDesc.map((ev) => (
                      <div key={ev.id} className="border-l-2 border-sky-500/60 pl-3 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-500">
                            {new Date(ev.timestamp).toLocaleString()}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-sky-400">[{ev.actor}]</span>
                          <StatusBadge status={ev.status} />
                        </div>
                        <p className="mt-1 text-slate-300">{ev.notes}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// TAB 3: LIVE EXCEPTIONS QUEUE (MID-TRANSIT REROUTES & IN-TRANSIT RTO)
// =============================================================================
function ExceptionsQueue() {
  const { shipments } = useLogistics();
  const exceptions = shipments.filter(
    (s) =>
      s.status === "CANCEL_REQUESTED_RTO" ||
      (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
  );

  if (exceptions.length === 0) {
    return (
      <div className="coeur-card p-10 text-center">
        <Truck className="mx-auto size-8 text-emerald-400" />
        <h3 className="mt-3 text-base font-semibold text-white">All Clear — Zero Open Exceptions</h3>
        <p className="mt-1 text-xs text-slate-400">
          When a customer or driver triggers a mid-transit Reroute or an in-transit RTO cancellation, it appears here immediately.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {exceptions.map((s) => (
        <div
          key={s.trackingId}
          className={`coeur-card p-5 ${
            s.status === "CANCEL_REQUESTED_RTO" ? "border-rose-500/50" : "border-amber-500/50"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Link to="/track/$id" params={{ id: s.trackingId }} className="font-mono text-sm font-bold text-sky-400 hover:underline">
                  {s.trackingId}
                </Link>
                <StatusBadge status={s.status} />
              </div>

              {s.status === "CANCEL_REQUESTED_RTO" && s.rtoAlert && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-200">
                  <RotateCcw className="size-4 text-rose-400" />
                  Driver <strong>{s.driverName || "Unassigned"}</strong> must return parcel to{" "}
                  <strong>{s.rtoAlert.returnWarehouseName}</strong> ({s.rtoAlert.returnDistanceKm} km). Reason:{" "}
                  {s.rtoAlert.reason}
                </p>
              )}

              {s.status === "REROUTED" && s.rerouteAlert && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-200">
                  <Navigation className="size-4 text-amber-400" />
                  Rerouted to <strong>{s.rerouteAlert.newDestination.address}, {s.rerouteAlert.newDestination.city}</strong>{" "}
                  (Recommended hub: {s.rerouteAlert.recommendedHubName}). Reason: {s.rerouteAlert.reason}
                </p>
              )}
            </div>

            <Link to="/driver" className="coeur-btn-primary text-xs">
              Handle in Driver View →
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
