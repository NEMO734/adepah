import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ChevronUp,
  Database,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Warehouse as WarehouseIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Star } from "@/components/p5/P5StarBurst";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categories, products } from "@/data/catalog";
import {
  checkAdminExists,
  claimFirstAdmin,
  countPendingDisputes,
  deleteSellerProduct,
  getBackendStatusLabel,
  listSellerProducts,
  listShops,
  saveFeeSettings,
  updateSellerProduct,
  updateShopStatus,
  type SellerProductRecord,
  type ShopRecord,
} from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import { feeRate, fetchFees, type FeeMap } from "@/lib/fees";
import { Money } from "@/lib/locale";
import { DELIVERY_ZONES, type Warehouse } from "@/lib/logistics";
import { loadSellerProducts } from "@/lib/sellerCatalog";
import { currentStage, stageLabel, useStore } from "@/lib/store";
import { playCancel, playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Operations & Warehouse Console — Adepah" },
      { name: "description", content: "Manage warehouses & dummy hubs, dispatch records, chain-of-custody logs, sellers, and platform fees." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user, roles, ready, isDemoMode, refreshRoles } = useAuth();
  const isAdmin = roles.includes("admin") || isDemoMode;
  const [adminExists, setAdminExists] = useState<boolean | null>(null);

  useEffect(() => {
    checkAdminExists().then(setAdminExists).catch(() => setAdminExists(false));
  }, []);

  const claim = async () => {
    if (!user) return;
    playStamp();
    const ok = await claimFirstAdmin(user.id);
    if (ok) {
      await refreshRoles();
    } else {
      setAdminExists(true);
    }
  };

  let body;
  if (!ready) {
    body = <p className="font-display text-lg uppercase text-white/75">Loading…</p>;
  } else if (!isDemoMode && !user) {
    body = (
      <Gate text="Sign in with an admin account to open the Operations & Warehouse Console.">
        <Link to="/auth" className="p5-btn-primary text-xs">
          ▶ Sign in
        </Link>
      </Gate>
    );
  } else if (!isAdmin && user) {
    body =
      adminExists === false ? (
        <Gate text="No admin has been set up yet. As the first operator, claim the console for this account.">
          <button onClick={claim} className="p5-btn-yellow text-xs">
            ★ Make me the admin
          </button>
        </Gate>
      ) : (
        <Gate text="This area is only for Adepah operations admins." />
      );
  } else {
    body = <Console />;
  }

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1400px] px-4 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <P5Star className="size-8" spin />
            <div>
              <RansomText text="OPS & WAREHOUSE CONSOLE" as="h1" size="lg" />
              <p className="mt-1 flex items-center gap-2 font-mono text-xs text-[#ffe600]">
                <Database className="size-3.5" /> Backend: {getBackendStatusLabel()} + Cloudflare R2 Media
              </p>
            </div>
          </div>

          <Link to="/courier" className="p5-btn-yellow text-xs">
            ▶ Open Driver Mobile View
          </Link>
        </div>
        {body}
      </main>
    </div>
  );
}

function Gate({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="p5-panel mx-auto max-w-md p-8 text-center">
      <p className="mb-4 text-sm font-bold text-white/90">{text}</p>
      {children}
    </div>
  );
}

function Console() {
  const { orders, warehouses, now } = useStore();
  const [shops, setShops] = useState<ShopRecord[]>([]);
  const [listings, setListings] = useState<SellerProductRecord[]>([]);
  const [disputes, setDisputes] = useState(0);
  const [fees, setFees] = useState<FeeMap>({ default: 15 });

  const load = useCallback(async () => {
    const [s, l, d, f] = await Promise.all([
      listShops(),
      listSellerProducts(),
      countPendingDisputes(),
      fetchFees(),
    ]);
    setShops(s);
    setListings(l);
    setDisputes(d);
    setFees(f);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const kpi = useMemo(() => {
    const sellerCat = new Map(listings.map((l) => [l.id, l.category]));
    let gmv = 0;
    let revenue = 0;
    for (const o of orders) {
      for (const i of o.items) {
        const line = Number(i.qty) * Number(i.price);
        gmv += line;
        if (sellerCat.has(i.productId)) revenue += line * feeRate(fees, sellerCat.get(i.productId));
      }
    }
    const activeHubs = warehouses.filter((w) => w.active).length;
    const activeShipments = orders.filter(
      (o) => !o.isDigitalOnly && currentStage(o, now) !== "delivered" && currentStage(o, now) !== "cancelled" && currentStage(o, now) !== "returned_to_origin",
    ).length;
    const rtoCount = orders.filter((o) => currentStage(o, now) === "cancel_requested_rto").length;
    return { gmv, revenue, activeHubs, activeShipments, rtoCount };
  }, [orders, listings, warehouses, fees, now]);

  return (
    <>
      <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi code="01" label="Active Warehouses / Hubs">
          {kpi.activeHubs} <span className="text-base text-white/60">/ {warehouses.length}</span>
        </Kpi>
        <Kpi code="02" label="Active Physical Shipments">
          {kpi.activeShipments}
          {kpi.rtoCount > 0 && (
            <span className="ml-2 bg-[#e60012] px-2 py-0.5 text-xs text-white">{kpi.rtoCount} RTO</span>
          )}
        </Kpi>
        <Kpi code="03" label="Gross Merchandise Volume">
          <Money value={kpi.gmv} />
        </Kpi>
        <Kpi code="04" label="Platform Revenue / Disputes">
          <Money value={kpi.revenue} /> <span className="text-sm text-white/60">({disputes})</span>
        </Kpi>
      </div>

      <Tabs defaultValue="warehouses">
        <TabsList className="flex h-auto flex-wrap gap-1 border-2 border-white bg-[#0d0b0e] p-1 -skew-x-3">
          <TabsTrigger value="warehouses" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Warehouses &amp; Hubs ({warehouses.length})
          </TabsTrigger>
          <TabsTrigger value="dispatch" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Dispatch &amp; Custody ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="sellers" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Sellers ({shops.length})
          </TabsTrigger>
          <TabsTrigger value="catalog" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Catalog &amp; Ads
          </TabsTrigger>
          <TabsTrigger value="fees" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Commission
          </TabsTrigger>
        </TabsList>

        <TabsContent value="warehouses" className="mt-4">
          <WarehouseManager />
        </TabsContent>
        <TabsContent value="dispatch" className="mt-4">
          <DispatchLedger />
        </TabsContent>
        <TabsContent value="sellers" className="mt-4">
          <Sellers shops={shops} reload={load} />
        </TabsContent>
        <TabsContent value="catalog" className="mt-4">
          <Catalog listings={listings} reload={load} />
        </TabsContent>
        <TabsContent value="fees" className="mt-4">
          <Fees fees={fees} reload={load} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function Kpi({ code, label, children }: { code: string; label: string; children: React.ReactNode }) {
  return (
    <div className="p5-panel relative p-5 pt-6">
      <div className="absolute -top-3 right-3 z-20">
        <P5BurstBadge variant="crimson">KPI // {code}</P5BurstBadge>
      </div>
      <div className="font-display text-xs uppercase tracking-wider text-white/75">{label}</div>
      <div className="mt-2 font-display text-3xl text-[#ffe600]">{children}</div>
    </div>
  );
}

// =============================================================================
// TAB 1: MULTI-WAREHOUSE & DUMMY HUB MANAGER
// =============================================================================
function WarehouseManager() {
  const { warehouses, addOrUpdateWarehouse, removeWarehouse, resetDummyWarehouses } = useStore();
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

  const applyZoneCoords = (zoneId: string) => {
    const z = DELIVERY_ZONES.find((item) => item.id === zoneId);
    if (!z) return;
    setZone(z.label);
    setCity(z.city);
    setLat(String(z.lat));
    setLng(String(z.lng));
  };

  const createHub = async (e: React.FormEvent) => {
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
      managerName: managerName.trim() || "Ops Dispatcher",
      phone: phone.trim() || "+233240000000",
      isDummy: true,
      createdAt: Date.now(),
    };
    await addOrUpdateWarehouse(wh);
    playStamp();
    setName("");
    setCode("");
    setAddress("");
    setManagerName("");
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* Add Dummy / Real Warehouse Form */}
      <form onSubmit={createHub} className="p5-panel h-fit space-y-3 p-6">
        <div className="flex items-center gap-2">
          <WarehouseIcon className="size-5 text-[#ffe600]" />
          <h2 className="font-display text-lg uppercase tracking-wider text-[#ffe600]">
            Add Warehouse / Dummy Hub
          </h2>
        </div>
        <p className="text-xs text-white/75">
          Orders auto-assign to the closest active hub using Haversine GPS distance. Add mock hubs here to test proximity routing!
        </p>

        <label className="block text-xs font-bold">
          <span className="font-display uppercase text-[#ffe600]">Quick GPS Zone Preset</span>
          <select
            defaultValue=""
            onChange={(e) => applyZoneCoords(e.target.value)}
            className="p5-input mt-1 w-full text-xs"
          >
            <option value="" className="bg-[#080808]">-- Pick a Ghana coordinate preset --</option>
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id} className="bg-[#080808]">
                {z.label} ({z.lat}, {z.lng})
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-2 block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Hub Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Legon Express Hub" className="p5-input mt-1 w-full text-xs" />
          </label>
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="HUB-LG1" className="p5-input mt-1 w-full font-mono text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Street / Landmark</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Okponglo Junction" className="p5-input mt-1 w-full text-xs" />
          </label>
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">City</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="p5-input mt-1 w-full text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Lat</span>
            <input required value={lat} onChange={(e) => setLat(e.target.value)} className="p5-input mt-1 w-full font-mono text-xs" />
          </label>
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Lng</span>
            <input required value={lng} onChange={(e) => setLng(e.target.value)} className="p5-input mt-1 w-full font-mono text-xs" />
          </label>
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Capacity</span>
            <input type="number" min={10} value={capacity} onChange={(e) => setCapacity(e.target.value)} className="p5-input mt-1 w-full font-mono text-xs" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Manager</span>
            <input value={managerName} onChange={(e) => setManagerName(e.target.value)} placeholder="Luchk / Lead" className="p5-input mt-1 w-full text-xs" />
          </label>
          <label className="block text-xs font-bold">
            <span className="font-display uppercase text-white/80">Hub Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="p5-input mt-1 w-full font-mono text-xs" />
          </label>
        </div>

        <button type="submit" className="p5-btn-yellow w-full text-xs">
          <Plus className="size-4" /> Register Warehouse Hub
        </button>

        <button
          type="button"
          onClick={async () => {
            await resetDummyWarehouses();
            playStamp();
          }}
          className="p5-btn-secondary w-full text-xs"
        >
          <RefreshCw className="size-3.5" /> Reset 4 Ghana Dummy Hubs
        </button>
      </form>

      {/* Active Hubs Grid */}
      <div className="space-y-4">
        {warehouses.map((w) => {
          const pct = Math.min(100, Math.round((w.activePackages / Math.max(1, w.capacity)) * 100));
          return (
            <div key={w.id} className={`p5-panel p-5 ${!w.active ? "opacity-65" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="bg-[#e60012] px-2 py-0.5 font-mono text-xs font-bold text-[#ffe600] -skew-x-6">
                      {w.code}
                    </span>
                    <h3 className="font-display text-lg uppercase text-white">{w.name}</h3>
                    {w.isDummy && (
                      <span className="border border-white/40 px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/70">
                        MOCK HUB
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-white/80">
                    <MapPin className="size-3.5 text-[#ffe600]" />
                    {w.address}, {w.city} · <span className="font-mono text-white/60">({w.lat.toFixed(4)}, {w.lng.toFixed(4)})</span>
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-white/65">
                    Manager: {w.managerName} · {w.phone}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => addOrUpdateWarehouse({ ...w, active: !w.active })}
                    className={`border-2 px-3 py-1 font-display text-xs uppercase ${
                      w.active
                        ? "border-[#22c55e] bg-[#0b2315] text-[#86efac]"
                        : "border-white/40 bg-[#181418] text-white/60"
                    }`}
                  >
                    {w.active ? "● ACTIVE" : "○ OFFLINE"}
                  </button>
                  <button
                    onClick={() => {
                      playCancel();
                      void removeWarehouse(w.id);
                    }}
                    aria-label={`Delete ${w.name}`}
                    className="border border-white/30 p-1.5 text-white/70 hover:border-[#e60012] hover:text-[#e60012]"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>

              {/* Capacity Bar */}
              <div className="mt-4">
                <div className="flex justify-between font-mono text-[11px] text-white/75">
                  <span>Shelf Load: {w.activePackages} / {w.capacity} parcels</span>
                  <span className="text-[#ffe600]">{pct}%</span>
                </div>
                <div className="mt-1 h-2.5 w-full border border-white/30 bg-[#080709]">
                  <div
                    className={`h-full transition-all ${pct > 85 ? "bg-[#e60012]" : "bg-[#ffe600]"}`}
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
// TAB 2: DISPATCH & APPEND-ONLY CHAIN-OF-CUSTODY RECORDS
// =============================================================================
function DispatchLedger() {
  const { orders, warehouses, now, reassignWarehouse, cancelOrRequestRto } = useStore();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const shown = orders.filter((o) =>
    `${o.id} ${o.customer.name} ${o.customer.address} ${o.originWarehouseName ?? ""} ${o.courier ?? ""}`
      .toLowerCase()
      .includes(q.toLowerCase()),
  );

  return (
    <div className="p5-panel space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          placeholder="Search tracking ID, customer, hub, or driver…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="p5-input max-w-md"
        />
        <span className="font-mono text-xs text-[#ffe600]">
          Showing {shown.length} shipment record(s)
        </span>
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-white/70">
          No orders recorded yet. Place an order in the storefront to see live proximity hub dispatch and custody logs here.
        </p>
      ) : (
        <div className="space-y-3">
          {shown.map((o) => {
            const st = currentStage(o, now);
            const open = expanded === o.id;
            const log = [...(o.custodyEvents ?? [])].sort((a, b) => b.timestamp - a.timestamp);
            return (
              <div key={o.id} className="border-2 border-white/30 bg-[#0b090c] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to="/order/$id" params={{ id: o.id }} className="font-mono text-base font-bold text-[#ffe600] hover:underline">
                        {o.id}
                      </Link>
                      <P5BurstBadge variant={st === "cancel_requested_rto" ? "crimson" : st === "delivered" ? "yellow" : "white"}>
                        {stageLabel[st]}
                      </P5BurstBadge>
                      {o.isDigitalOnly && (
                        <span className="bg-[#ffe600] px-1.5 py-0.5 font-mono text-[10px] font-bold text-black">DIGITAL</span>
                      )}
                    </div>
                    <p className="text-xs text-white/85">
                      <strong>{o.customer.name}</strong> → {o.activeDestination?.address || o.customer.address},{" "}
                      {o.activeDestination?.city || o.customer.city}
                    </p>
                    <p className="font-mono text-[11px] text-white/60">
                      Driver Custody: {o.courier || "Unassigned (At Hub)"} {o.driverId ? `(${o.driverId})` : ""} · Total: <Money value={o.total} />
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!o.isDigitalOnly && (
                      <select
                        aria-label={`Reassign hub for ${o.id}`}
                        value={o.originWarehouseId || ""}
                        onChange={(e) => {
                          playStamp();
                          reassignWarehouse(o.id, e.target.value, "admin");
                        }}
                        className="p5-input py-1 px-2 text-xs"
                      >
                        <option value="" className="bg-[#080808]">Select Hub…</option>
                        {warehouses.map((w) => (
                          <option key={w.id} value={w.id} className="bg-[#080808]">
                            {w.code} — {w.name}
                          </option>
                        ))}
                      </select>
                    )}

                    {!o.isDigitalOnly && st !== "delivered" && st !== "cancelled" && st !== "returned_to_origin" && st !== "cancel_requested_rto" && (
                      <button
                        onClick={() => {
                          playCancel();
                          cancelOrRequestRto(o.id, { reason: "Admin ops cancellation", actor: "admin" });
                        }}
                        className="border border-[#e60012] bg-[#e60012]/20 px-2.5 py-1 font-display text-[11px] uppercase text-[#ffe600] hover:bg-[#e60012] hover:text-white"
                      >
                        <RotateCcw className="mr-1 inline size-3" /> Cancel / RTO
                      </button>
                    )}

                    <button
                      onClick={() => setExpanded(open ? null : o.id)}
                      className="inline-flex items-center gap-1 border border-white/40 px-2.5 py-1 font-display text-[11px] uppercase text-white hover:border-[#ffe600]"
                    >
                      Audit ({log.length}) {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-3 space-y-2 border-t border-white/20 pt-3">
                    {log.map((ev) => (
                      <div key={ev.id} className="border-l-2 border-[#ffe600] pl-3 text-xs">
                        <span className="font-mono text-white/55">{new Date(ev.timestamp).toLocaleString()}</span>{" "}
                        <span className="font-display uppercase text-[#ffe600]">[{ev.actor}] {stageLabel[ev.status]}</span>
                        <p className="text-white/85">{ev.notes}</p>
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
// TABS 3–5: SELLERS, CATALOG & FEES (Migrated to Firebase Firestore)
// =============================================================================
function Sellers({ shops, reload }: { shops: ShopRecord[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const setStatus = async (owner: string, status: ShopRecord["status"]) => {
    await updateShopStatus(owner, status);
    reload();
    loadSellerProducts();
  };
  const shown = shops.filter((s) => (s.name + s.description + s.status).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="p5-panel overflow-x-auto p-5">
      <Input placeholder="Search shops…" value={q} onChange={(e) => setQ(e.target.value)} className="p5-input mb-4 max-w-sm" />
      <table className="w-full text-sm">
        <thead className="border-b-2 border-white text-left font-display text-xs uppercase tracking-wider text-[#ffe600]">
          <tr>
            <th className="py-2">Shop</th>
            <th>Joined</th>
            <th>Status</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr>
              <td colSpan={4} className="py-6 text-center text-white/65">
                No shops found.
              </td>
            </tr>
          )}
          {shown.map((s) => (
            <tr key={s.owner_id} className="border-b border-white/20 last:border-0">
              <td className="py-3">
                <div className="font-display text-base uppercase text-white">{s.name}</div>
                <div className="line-clamp-1 text-xs text-white/65">{s.description}</div>
              </td>
              <td>{new Date(s.created_at).toLocaleDateString()}</td>
              <td>
                <P5BurstBadge variant={s.status === "approved" ? "yellow" : s.status === "suspended" ? "crimson" : "white"}>
                  {s.status}
                </P5BurstBadge>
              </td>
              <td className="space-x-2 text-right">
                {s.status !== "approved" && (
                  <button onClick={() => setStatus(s.owner_id, "approved")} className="p5-btn-yellow py-1 px-3 text-xs">
                    Approve
                  </button>
                )}
                {s.status !== "suspended" && (
                  <button onClick={() => setStatus(s.owner_id, "suspended")} className="p5-btn-primary py-1 px-3 text-xs">
                    Ban
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Catalog({ listings, reload }: { listings: SellerProductRecord[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const after = () => {
    reload();
    loadSellerProducts();
  };
  const update = async (id: string, patch: { sponsored?: boolean; category?: string }) => {
    await updateSellerProduct(id, patch);
    after();
  };
  const remove = async (id: string) => {
    if (!confirm("Remove this listing for violating policy?")) return;
    await deleteSellerProduct(id);
    const i = products.findIndex((p) => p.id === id);
    if (i >= 0) products.splice(i, 1);
    after();
  };
  const shown = listings.filter((l) => (l.title + l.shop_name + l.category).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="p5-panel overflow-x-auto p-5">
      <Input placeholder="Search listings…" value={q} onChange={(e) => setQ(e.target.value)} className="p5-input mb-4 max-w-sm" />
      <table className="w-full text-sm">
        <thead className="border-b-2 border-white text-left font-display text-xs uppercase tracking-wider text-[#ffe600]">
          <tr>
            <th className="py-2">Product</th>
            <th>Shop</th>
            <th>Category</th>
            <th className="text-right">Price</th>
            <th className="text-right">Stock</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr>
              <td colSpan={6} className="py-6 text-center text-white/65">
                No seller listings.
              </td>
            </tr>
          )}
          {shown.map((l) => (
            <tr key={l.id} className="border-b border-white/20 last:border-0">
              <td className="py-2.5 font-bold">
                <Link to="/product/$id" params={{ id: l.id }} className="hover:text-[#ffe600] hover:underline">
                  {l.title}
                </Link>
                {l.sponsored && (
                  <span className="ml-2">
                    <P5BurstBadge variant="yellow">★ Sponsored</P5BurstBadge>
                  </span>
                )}
              </td>
              <td>{l.shop_name}</td>
              <td>
                <select
                  value={l.category}
                  onChange={(e) => update(l.id, { category: e.target.value })}
                  className="p5-input py-1 px-2 text-xs"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug} className="bg-[#080808]">
                      {c.slug}
                    </option>
                  ))}
                </select>
              </td>
              <td className="text-right font-display text-[#ffe600]">
                <Money value={Number(l.price)} />
              </td>
              <td className="text-right">{l.stock}</td>
              <td className="space-x-2 whitespace-nowrap text-right">
                <button
                  onClick={() => update(l.id, { sponsored: !l.sponsored })}
                  className="p5-btn-secondary py-1 px-3 text-xs"
                >
                  {l.sponsored ? "Unpin" : "Sponsor"}
                </button>
                <button onClick={() => remove(l.id)} className="p5-btn-primary py-1 px-3 text-xs">
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Fees({ fees, reload }: { fees: FeeMap; reload: () => void }) {
  const keys = ["default", ...categories.map((c) => c.slug)];
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState("");
  useEffect(() => {
    setDraft(Object.fromEntries(keys.map((k) => [k, fees[k] !== undefined ? String(fees[k]) : ""])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fees]);

  const save = async () => {
    const map: Record<string, number> = {};
    for (const k of keys) {
      if (draft[k] !== "" && draft[k] !== undefined) {
        const pct = Number(draft[k]);
        if (!Number.isFinite(pct) || pct < 0 || pct > 50) {
          return setMsg("Fees must be between 0% and 50%.");
        }
        map[k] = pct;
      }
    }
    const clear = keys.filter((k) => k !== "default" && draft[k] === "");
    await saveFeeSettings(map, clear);
    playStamp();
    setMsg("Saved — Creator Studio now uses these fees.");
    reload();
  };

  return (
    <div className="p5-panel max-w-lg p-6">
      <p className="mb-4 text-sm text-white/75">
        Referral fee per category. Leave a category blank to use the general fee.
      </p>
      <div className="space-y-3">
        {keys.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <label htmlFor={`fee-${k}`} className="font-display text-sm uppercase tracking-wider text-white">
              {k === "default" ? "General (default)" : categories.find((c) => c.slug === k)?.slug}
            </label>
            <div className="flex items-center gap-1.5">
              <Input
                id={`fee-${k}`}
                type="number"
                min={0}
                max={50}
                step={0.5}
                className="p5-input w-24 text-right font-bold"
                placeholder={String(fees["default"])}
                value={draft[k] ?? ""}
                onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
              />
              <span className="font-display text-[#ffe600]">%</span>
            </div>
          </div>
        ))}
      </div>
      <button className="p5-btn-yellow mt-6 text-xs" onClick={save}>
        ▶ Save fees
      </button>
      {msg && <p className="mt-3 text-sm font-bold text-[#ffe600]">{msg}</p>}
    </div>
  );
}
