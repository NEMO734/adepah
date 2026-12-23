import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Building2, MapPin, Package, PlusCircle, Search, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useLogistics } from "@/lib/logisticsStore";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [{ title: "Track & Book Deliveries — Coeur Logistics" }],
  }),
  component: CustomerHome,
});

function CustomerHome() {
  const { shipments, warehouses, hydrated } = useLogistics();
  const navigate = useNavigate();
  const [trackingQuery, setTrackingQuery] = useState("");
  const [notFoundErr, setNotFoundErr] = useState("");

  const activeHubs = warehouses.filter((w) => w.active).length;
  const inTransitCount = shipments.filter(
    (s) => s.status === "IN_TRANSIT" || s.status === "OUT_FOR_DELIVERY" || s.status === "REROUTED",
  ).length;
  const rtoCount = shipments.filter((s) => s.status === "CANCEL_REQUESTED_RTO").length;

  const lookup = (e: React.FormEvent) => {
    e.preventDefault();
    const id = trackingQuery.trim().toUpperCase();
    if (!id) return;
    setNotFoundErr("");
    navigate({ to: "/track/$id", params: { id } });
  };

  return (
    <AppShell>
      {/* Hero Tracking Lookup */}
      <section className="coeur-card relative overflow-hidden p-6 sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-xs text-sky-300">
            <ShieldCheck className="size-3.5" /> Multi-Hub Proximity Dispatch · Chain of Custody
          </span>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Track any parcel live, or dispatch from the closest hub.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-400 sm:text-base">
            Enter a Coeur tracking ID to view real-time hub custody, driver handoffs, mid-transit reroutes, or
            in-transit Return-to-Origin (RTO) status.
          </p>

          <form onSubmit={lookup} className="mt-6 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={trackingQuery}
                onChange={(e) => setTrackingQuery(e.target.value)}
                placeholder="Enter Tracking ID (e.g. CR-842KLP)"
                className="coeur-input py-3 pl-10 font-mono text-sm uppercase"
              />
            </div>
            <button type="submit" className="coeur-btn-primary px-6 py-3">
              Track Shipment <ArrowRight className="size-4" />
            </button>
          </form>

          {notFoundErr && <p className="mt-2 text-xs text-rose-400">{notFoundErr}</p>}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/ship" className="coeur-btn-secondary">
              <PlusCircle className="size-4 text-sky-400" /> Book a New Delivery
            </Link>
            <Link to="/ops" className="coeur-btn-secondary">
              <Building2 className="size-4 text-emerald-400" /> Open Ops &amp; Warehouses
            </Link>
            <Link to="/driver" className="coeur-btn-secondary">
              <Truck className="size-4 text-amber-400" /> Open Driver Mobile App
            </Link>
          </div>
        </div>
      </section>

      {/* Network Snapshot Strip */}
      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="coeur-card p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Active Hubs</p>
          <p className="mt-1 text-2xl font-bold text-white">
            {activeHubs} <span className="text-sm font-normal text-slate-400">/ {warehouses.length} hubs online</span>
          </p>
        </div>
        <div className="coeur-card p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Shipments In Transit</p>
          <p className="mt-1 text-2xl font-bold text-sky-400">{inTransitCount}</p>
        </div>
        <div className="coeur-card p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Active RTO Alerts</p>
          <p className={`mt-1 text-2xl font-bold ${rtoCount > 0 ? "text-rose-400" : "text-emerald-400"}`}>
            {rtoCount}
          </p>
        </div>
      </section>

      {/* Recent / Active Shipments */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Recent Shipments</h2>
            <p className="text-xs text-slate-400">Click any shipment to open live tracking, rerouting, or cancellation controls.</p>
          </div>
          <Link to="/ship" className="text-xs font-medium text-sky-400 hover:text-sky-300">
            + Create shipment
          </Link>
        </div>

        {!hydrated ? (
          <div className="coeur-card p-8 text-center text-sm text-slate-400">Loading shipments…</div>
        ) : shipments.length === 0 ? (
          <div className="coeur-card p-10 text-center">
            <Package className="mx-auto size-8 text-slate-500" />
            <p className="mt-3 text-sm text-slate-300">No shipments yet.</p>
            <Link to="/ship" className="coeur-btn-primary mt-4">
              Create your first shipment
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {shipments.map((s) => (
              <Link
                key={s.trackingId}
                to="/track/$id"
                params={{ id: s.trackingId }}
                className="coeur-card group flex flex-col justify-between p-5 transition hover:border-sky-500/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-sky-400 group-hover:underline">
                      {s.trackingId}
                    </span>
                    <StatusBadge status={s.status} />
                  </div>

                  <p className="mt-2.5 text-sm font-medium text-white line-clamp-1">
                    {s.packageInfo.description}
                  </p>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-400">
                    <p className="flex items-center gap-1.5">
                      <Building2 className="size-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">
                        {s.originWarehouseName} ({s.originWarehouseCode})
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0 text-slate-500" />
                      <span className="truncate">
                        {s.activeDestination.address}, {s.activeDestination.city}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Truck className="size-3.5 shrink-0 text-slate-500" />
                      <span>
                        {s.driverName ? `${s.driverName} (${s.driverId})` : "Awaiting driver pickup"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-[11px] text-slate-500">
                  <span>{s.events.length} custody event(s)</span>
                  <span className="font-medium text-sky-400 group-hover:translate-x-0.5 transition">
                    Open tracking →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
