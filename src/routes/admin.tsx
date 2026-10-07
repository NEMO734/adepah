import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categories, products } from "@/data/catalog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { feeRate, fetchFees, type FeeMap } from "@/lib/fees";
import { Money } from "@/lib/locale";
import { loadSellerProducts } from "@/lib/sellerCatalog";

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
    const { data } = await supabase.rpc("claim_first_admin");
    if (data) window.location.reload();
    else setAdminExists(true);
  };

  let body;
  if (!ready) body = <p className="text-muted-foreground">Loading…</p>;
  else if (!user)
    body = <Gate text="Sign in with an admin account to open the console."><Button asChild><Link to="/auth">Sign in</Link></Button></Gate>;
  else if (!isAdmin)
    body = adminExists === false ? (
      <Gate text="No admin has been set up yet. As the first admin, you can claim the console for this account."><Button onClick={claim}>Make me the admin</Button></Gate>
    ) : (
      <Gate text="This area is only for marketplace admins." />
    );
  else body = <Console />;

  return (
    <div className="min-h-screen bg-muted/40">
      <StoreHeader />
      <main className="mx-auto max-w-[1300px] p-4">
        <h1 className="mb-4 flex items-center gap-2 font-display text-2xl font-extrabold"><ShieldCheck className="size-6" /> Master Admin Console</h1>
        {body}
      </main>
    </div>
  );
}

function Gate({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-lg border bg-card p-8 text-center">
      <p className="mb-4">{text}</p>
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
    setOrders((o.data ?? []).map((r) => ((r.data as { items?: OrderItem[] })?.items ?? [])));
    setDisputes(d.count ?? 0);
    setFees(f);
  }, []);
  useEffect(() => { load(); }, [load]);

  const kpi = useMemo(() => {
    const sellerCat = new Map(listings.map((l) => [l.id, l.category]));
    let gmv = 0, revenue = 0;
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
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Gross merchandise volume"><Money value={kpi.gmv} /></Kpi>
        <Kpi label="Platform referral revenue"><Money value={kpi.revenue} /></Kpi>
        <Kpi label="Active third-party shops">{kpi.active}</Kpi>
        <Kpi label="Pending disputes">{disputes}</Kpi>
      </div>
      <Tabs defaultValue="sellers">
        <TabsList>
          <TabsTrigger value="sellers">Sellers</TabsTrigger>
          <TabsTrigger value="catalog">Catalog & ads</TabsTrigger>
          <TabsTrigger value="fees">Commission</TabsTrigger>
        </TabsList>
        <TabsContent value="sellers"><Sellers shops={shops} reload={load} /></TabsContent>
        <TabsContent value="catalog"><Catalog listings={listings} reload={load} /></TabsContent>
        <TabsContent value="fees"><Fees fees={fees} reload={load} /></TabsContent>
      </Tabs>
    </>
  );
}

function Kpi({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{children}</div>
    </div>
  );
}

const statusVariant = (s: string) => (s === "approved" ? "default" : s === "suspended" ? "destructive" : "secondary") as "default" | "destructive" | "secondary";

function Sellers({ shops, reload }: { shops: ShopRow[]; reload: () => void }) {
  const [q, setQ] = useState("");
  const setStatus = async (owner: string, status: string) => {
    await supabase.from("shops").update({ status }).eq("owner_id", owner);
    reload();
    loadSellerProducts();
  };
  const shown = shops.filter((s) => (s.name + s.description + s.status).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="rounded-lg border bg-card p-4">
      <Input placeholder="Search shops…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-3 max-w-sm" />
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground"><tr><th className="py-2">Shop</th><th>Joined</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-muted-foreground">No shops found.</td></tr>}
          {shown.map((s) => (
            <tr key={s.owner_id} className="border-b last:border-0">
              <td className="py-2"><div className="font-semibold">{s.name}</div><div className="line-clamp-1 text-xs text-muted-foreground">{s.description}</div></td>
              <td>{new Date(s.created_at).toLocaleDateString()}</td>
              <td><Badge variant={statusVariant(s.status)} className="capitalize">{s.status}</Badge></td>
              <td className="space-x-2 text-right">
                {s.status !== "approved" && <Button size="sm" onClick={() => setStatus(s.owner_id, "approved")}>Approve</Button>}
                {s.status !== "suspended" && <Button size="sm" variant="destructive" onClick={() => setStatus(s.owner_id, "suspended")}>Ban</Button>}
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
  const after = () => { reload(); loadSellerProducts(); };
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
    <div className="overflow-x-auto rounded-lg border bg-card p-4">
      <Input placeholder="Search listings…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-3 max-w-sm" />
      <table className="w-full text-sm">
        <thead className="border-b text-left text-muted-foreground"><tr><th className="py-2">Product</th><th>Shop</th><th>Category</th><th className="text-right">Price</th><th className="text-right">Stock</th><th className="text-right">Actions</th></tr></thead>
        <tbody>
          {shown.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">No seller listings.</td></tr>}
          {shown.map((l) => (
            <tr key={l.id} className="border-b last:border-0">
              <td className="py-2"><Link to="/product/$id" params={{ id: l.id }} className="hover:underline">{l.title}</Link>{l.sponsored && <Badge className="ml-2">Sponsored</Badge>}</td>
              <td>{l.shop_name}</td>
              <td>
                <select value={l.category} onChange={(e) => update(l.id, { category: e.target.value })} className="rounded border bg-background px-1 py-0.5">
                  {categories.map((c) => <option key={c.slug} value={c.slug}>{c.slug}</option>)}
                </select>
              </td>
              <td className="text-right"><Money value={Number(l.price)} /></td>
              <td className="text-right">{l.stock}</td>
              <td className="space-x-2 whitespace-nowrap text-right">
                <Button size="sm" variant="outline" onClick={() => update(l.id, { sponsored: !l.sponsored })}>{l.sponsored ? "Unpin" : "Sponsor"}</Button>
                <Button size="sm" variant="destructive" onClick={() => remove(l.id)}>Remove</Button>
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
    if (rows.some((r) => !Number.isFinite(r.percent) || r.percent < 0 || r.percent > 50)) return setMsg("Fees must be between 0% and 50%.");
    const clear = keys.filter((k) => k !== "default" && draft[k] === "");
    const { error } = await supabase.from("fee_settings").upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })));
    if (!error && clear.length) await supabase.from("fee_settings").delete().in("category", clear);
    setMsg(error ? "Couldn't save fees." : "Saved — Seller Central now uses these fees.");
    reload();
  };

  return (
    <div className="max-w-lg rounded-lg border bg-card p-4">
      <p className="mb-3 text-sm text-muted-foreground">Referral fee per category. Leave a category blank to use the general fee.</p>
      <div className="space-y-2">
        {keys.map((k) => (
          <div key={k} className="flex items-center justify-between gap-3">
            <label htmlFor={`fee-${k}`} className="capitalize">{k === "default" ? "General (default)" : categories.find((c) => c.slug === k)?.slug}</label>
            <div className="flex items-center gap-1">
              <Input id={`fee-${k}`} type="number" min={0} max={50} step={0.5} className="w-24" placeholder={String(fees["default"])} value={draft[k] ?? ""} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
              <span>%</span>
            </div>
          </div>
        ))}
      </div>
      <Button className="mt-4" onClick={save}>Save fees</Button>
      {msg && <p className="mt-2 text-sm">{msg}</p>}
    </div>
  );
}
