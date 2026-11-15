import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Star } from "@/components/p5/P5StarBurst";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categories, products } from "@/data/catalog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { feeRate, fetchFees, type FeeMap } from "@/lib/fees";
import { Money } from "@/lib/locale";
import { loadSellerProducts } from "@/lib/sellerCatalog";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Master Admin Console — Marketly" },
      { name: "description", content: "Marketplace KPIs, seller moderation, catalogue and sponsored ads, and commission settings." },
      { property: "og:title", content: "Master Admin Console — Marketly" },
      { property: "og:description", content: "Run the marketplace: approve sellers, manage listings and set fees." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type ShopRow = { owner_id: string; name: string; description: string; status: string; created_at: string };
type Listing = { id: string; owner_id: string; shop_name: string; title: string; category: string; price: number; stock: number; sponsored: boolean };
type OrderItem = { productId: string; qty: number; price: number };

function AdminPage() {
  const { user, roles, ready } = useAuth();
  const isAdmin = roles.includes("admin");
  const [adminExists, setAdminExists] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.rpc("admin_exists").then(({ data }) => setAdminExists(!!data));
  }, []);

  const claim = async () => {
    playStamp();
    const { data } = await supabase.rpc("claim_first_admin");
    if (data) window.location.reload();
    else setAdminExists(true);
  };

  let body;
  if (!ready) body = <p className="font-display text-lg uppercase text-white/75">Loading…</p>;
  else if (!user)
    body = (
      <Gate text="Sign in with an admin account to open the console.">
        <Link to="/auth" className="p5-btn-primary text-xs">
          ▶ Sign in
        </Link>
      </Gate>
    );
  else if (!isAdmin)
    body =
      adminExists === false ? (
        <Gate text="No admin has been set up yet. As the first admin, you can claim the console for this account.">
          <button onClick={claim} className="p5-btn-yellow text-xs">
            ★ Make me the admin
          </button>
        </Gate>
      ) : (
        <Gate text="This area is only for marketplace admins." />
      );
  else body = <Console />;

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1360px] px-4 py-8">
        <div className="mb-6 flex items-center gap-3">
          <P5Star className="size-8" spin />
          <RansomText text="MASTER ADMIN CONSOLE" as="h1" size="lg" />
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
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<OrderItem[][]>([]);
  const [disputes, setDisputes] = useState(0);
  const [fees, setFees] = useState<FeeMap>({ default: 15 });

  const load = useCallback(async () => {
    const [s, l, o, d, f] = await Promise.all([
      supabase.from("shops").select("owner_id, name, description, status, created_at").order("created_at", { ascending: false }),
      supabase.from("seller_products").select("id, owner_id, shop_name, title, category, price, stock, sponsored").order("created_at", { ascending: false }),
      supabase.from("orders").select("data").limit(2000),
      supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "pending"),
      fetchFees(),
    ]);
    setShops((s.data ?? []) as ShopRow[]);
    setListings((l.data ?? []) as Listing[]);
    setOrders((o.data ?? []).map((r) => (r.data as { items?: OrderItem[] })?.items ?? []));
    setDisputes(d.count ?? 0);
    setFees(f);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const kpi = useMemo(() => {
    const sellerCat = new Map(listings.map((l) => [l.id, l.category]));
    let gmv = 0,
      revenue = 0;
    for (const items of orders)
      for (const i of items) {
        const line = Number(i.qty) * Number(i.price);
        gmv += line;
        if (sellerCat.has(i.productId)) revenue += line * feeRate(fees, sellerCat.get(i.productId));
      }
    return { gmv, revenue, active: shops.filter((s) => s.status === "approved").length };
  }, [orders, listings, shops, fees]);

  return (
    <>
      <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi code="01" label="Gross merchandise volume">
          <Money value={kpi.gmv} />
        </Kpi>
        <Kpi code="02" label="Platform referral revenue">
          <Money value={kpi.revenue} />
        </Kpi>
        <Kpi code="03" label="Active third-party shops">
          {kpi.active}
        </Kpi>
        <Kpi code="04" label="Pending disputes">
          {disputes}
        </Kpi>
      </div>
      <Tabs defaultValue="sellers">
        <TabsList className="border-2 border-white bg-[#0d0b0e] p-1 -skew-x-6">
          <TabsTrigger value="sellers" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Sellers
          </TabsTrigger>
          <TabsTrigger value="catalog" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Catalog & ads
          </TabsTrigger>
          <TabsTrigger value="fees" className="font-display uppercase tracking-wider data-[state=active]:bg-[#e60012] data-[state=active]:text-[#ffe600]">
            Commission
          </TabsTrigger>
        </TabsList>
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
    <div className="p5-panel relative p-5">
      <span className="absolute -top-2.5 right-3 border-2 border-white bg-[#e60012] px-2 py-0.2 font-display text-xs text-[#ffe600] -rotate-6">
        KPI // {code}
      </span>
      <div className="font-display text-xs uppercase tracking-wider text-white/75">{label}</div>
      <div className="mt-2 font-display text-3xl text-[#ffe600]">{children}</div>
    </div>
  );
}

function Sellers({ shops, reload }: { shops: ShopRow[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const setStatus = async (owner: string, status: string) => {
    await supabase.from("shops").update({ status }).eq("owner_id", owner);
    reload();
    loadSellerProducts();
  };
  const shown = shops.filter((s) => (s.name + s.description + s.status).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="p5-panel p-5">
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

function Catalog({ listings, reload }: { listings: Listing[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const after = () => {
    reload();
    loadSellerProducts();
  };
  const update = async (id: string, patch: { sponsored?: boolean; category?: string }) => {
    await supabase.from("seller_products").update(patch).eq("id", id);
    after();
  };
  const remove = async (id: string) => {
    if (!confirm("Remove this listing for violating policy?")) return;
    await supabase.from("seller_products").delete().eq("id", id);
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
    const rows = keys
      .filter((k) => draft[k] !== "" && draft[k] !== undefined)
      .map((k) => ({ category: k, percent: Number(draft[k]) }));
    if (rows.some((r) => !Number.isFinite(r.percent) || r.percent < 0 || r.percent > 50))
      return setMsg("Fees must be between 0% and 50%.");
    const clear = keys.filter((k) => k !== "default" && draft[k] === "");
    const { error } = await supabase
      .from("fee_settings")
      .upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
    if (!error && clear.length) await supabase.from("fee_settings").delete().in("category", clear);
    playStamp();
    setMsg(error ? "Couldn't save fees." : "Saved — Seller Central now uses these fees.");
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
