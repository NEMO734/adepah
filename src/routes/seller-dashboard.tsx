import { createFileRoute, Link } from "@tanstack/react-router";
import { FileUp, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { categories } from "@/data/catalog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Money, REGIONS, type RegionCode } from "@/lib/locale";
import { upsertLocal, type SellerRow } from "@/lib/sellerCatalog";
import { feeRate, useFees } from "@/lib/fees";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/seller-dashboard")({
  head: () => ({
    meta: [
      { title: "Seller Central — Sell on Adepah" },
      { name: "description", content: "Open a shop, list products, bulk-import by CSV and track revenue and payouts." },
      { property: "og:title", content: "Seller Central — Sell on Adepah" },
      { property: "og:description", content: "Open a shop, list products and track your payouts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SellerDashboard,
});

const REGION_CODES = Object.keys(REGIONS) as RegionCode[];
const CAT_SLUGS = categories.map((c) => c.slug) as string[];

type Shop = { owner_id: string; name: string; description: string; payout_method: string; payout_account: string };

const shopSchema = z.object({
  name: z.string().trim().min(2, "Shop name is too short").max(80),
  description: z.string().trim().max(1000),
  payout_method: z.enum(["bank", "mobile_money", "paypal"]),
  payout_account: z.string().trim().min(4, "Enter payout account details").max(120),
});

const productSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(200),
  category: z.string().refine((c) => CAT_SLUGS.includes(c), "Unknown category"),
  price: z.coerce.number().positive("Price must be above 0").max(99999),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  regions: z.array(z.string().refine((r) => REGION_CODES.includes(r as RegionCode))).min(1, "Pick at least one region"),
  image: z.string().max(400_000).refine((v) => v === "" || /^(https:\/\/|data:image\/)/.test(v), "Use an https:// image URL"),
});
type ProductInput = z.infer<typeof productSchema>;

const newId = () => `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function SellerDashboard() {
  const { user, ready } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<SellerRow[]>([]);
  const [sales, setSales] = useState<Record<string, { units: number; gross: number }>>({});

  const refresh = useCallback(async () => {
    if (!user) return;
    const [s, l, r] = await Promise.all([
      supabase.from("shops").select("*").eq("owner_id", user.id).maybeSingle(),
      supabase.from("seller_products").select("*").eq("owner_id", user.id).order("created_at", { ascending: false }),
      supabase.rpc("seller_sales"),
    ]);
    setShop((s.data as Shop) ?? null);
    const rows = (l.data ?? []) as unknown as SellerRow[];
    rows.forEach(upsertLocal);
    setListings(rows);
    const map: Record<string, { units: number; gross: number }> = {};
    for (const x of (r.data ?? []) as { product_id: string; units: number; gross: number }[])
      map[x.product_id] = { units: Number(x.units), gross: Number(x.gross) };
    setSales(map);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (ready && !user) setLoading(false);
    if (user) refresh();
  }, [ready, user, refresh]);

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex items-center gap-3">
          <P5Star className="size-8" spin />
          <div>
            <RansomText text="SELLER CENTRAL" as="h1" size="lg" />
            <p className="mt-1 font-display text-xs uppercase tracking-widest text-[#ffe600]">
              ★ Run your shop, list products and track payouts
            </p>
          </div>
        </div>

        {!ready || loading ? (
          <p className="font-display text-lg uppercase text-white/75">Loading…</p>
        ) : !user ? (
          <div className="p5-panel p-10 text-center">
            <h2 className="font-display text-2xl uppercase tracking-wider text-[#ffe600]">
              Sign in to start selling
            </h2>
            <p className="mt-2 text-sm text-white/75">You need an account to open a shop.</p>
            <Link to="/auth" className="p5-btn-primary mt-5">
              ▶ Sign in / Create account
            </Link>
          </div>
        ) : !shop ? (
          <ShopForm userId={user.id} onSaved={refresh} />
        ) : (
          <div className="space-y-8">
            <ShopForm userId={user.id} shop={shop} onSaved={refresh} compact />
            <div className="grid gap-6 md:grid-cols-2">
              <div className="p5-panel p-6">
                <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
                  Add a single product
                </h2>
                <p className="mt-1 text-sm text-white/75">Goes live in the marketplace immediately.</p>
                <AddProductDialog shop={shop} onAdded={refresh} />
              </div>
              <CsvUpload shop={shop} onDone={refresh} />
            </div>
            <Analytics listings={listings} sales={sales} />
          </div>
        )}
      </main>
    </div>
  );
}

function ShopForm({ userId, shop, onSaved, compact }: { userId: string; shop?: Shop; onSaved: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  const [f, setF] = useState({
    name: shop?.name ?? "",
    description: shop?.description ?? "",
    payout_method: shop?.payout_method ?? "bank",
    payout_account: shop?.payout_account ?? "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = shopSchema.safeParse(f);
    if (!parsed.success) return setErr(parsed.error.issues[0]?.message ?? "Invalid input");
    setBusy(true);
    const { error } = await supabase.from("shops").upsert({ owner_id: userId, ...parsed.data, updated_at: new Date().toISOString() });
    if (!error && shop && shop.name !== parsed.data.name)
      await supabase.from("seller_products").update({ shop_name: parsed.data.name }).eq("owner_id", userId);
    setBusy(false);
    if (error) return setErr(error.message);
    playStamp();
    setErr("");
    if (compact) setOpen(false);
    onSaved();
  };

  if (compact && !open)
    return (
      <div className="p5-panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <span className="inline-block bg-[#e60012] px-2 py-0.5 font-display text-[10px] uppercase tracking-widest text-[#ffe600] -skew-x-6">
            ACTIVE SYNDICATE SHOP
          </span>
          <h2 className="mt-1 font-display text-2xl uppercase tracking-wider text-white">{shop!.name}</h2>
          <p className="text-sm text-white/75">{shop!.description || "No description yet"}</p>
          <p className="mt-1 font-mono text-xs text-[#ffe600]">
            Payouts via {shop!.payout_method.replace("_", " ")} · ••••{shop!.payout_account.slice(-4)}
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="p5-btn-secondary text-xs">
          Edit shop profile
        </button>
      </div>
    );

  return (
    <form onSubmit={save} className="p5-panel space-y-4 p-6">
      <h2 className="font-display text-2xl uppercase tracking-wider text-[#ffe600]">
        {shop ? "Edit shop profile" : "Open your shop"}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Shop name</Label>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} className="p5-input mt-1" />
        </div>
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Payout method</Label>
          <select
            className="p5-input mt-1 h-10 w-full text-sm"
            value={f.payout_method}
            onChange={(e) => setF({ ...f, payout_method: e.target.value })}
          >
            <option value="bank" className="bg-[#080808]">Bank transfer</option>
            <option value="mobile_money" className="bg-[#080808]">Mobile money</option>
            <option value="paypal" className="bg-[#080808]">PayPal</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Description</Label>
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1000} className="p5-input mt-1" />
        </div>
        <div className="md:col-span-2">
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">
            Payout account (account number, phone or email)
          </Label>
          <Input value={f.payout_account} onChange={(e) => setF({ ...f, payout_account: e.target.value })} maxLength={120} className="p5-input mt-1" />
        </div>
      </div>
      <p className="text-xs text-white/60">Demo only — no real payouts are sent.</p>
      {err && <p className="text-sm font-bold text-[#e60012]">{err}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className="p5-btn-primary text-xs">
          ▶ {busy ? "Saving…" : shop ? "Save changes" : "Create shop"}
        </button>
        {compact && (
          <button type="button" onClick={() => setOpen(false)} className="p5-btn-secondary text-xs">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

async function fileToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = url;
  });
  const scale = Math.min(1, 600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg", 0.8);
}

async function insertProducts(shop: Shop, items: ProductInput[]) {
  const rows = items.map((p) => ({ id: newId(), owner_id: shop.owner_id, shop_name: shop.name, ...p }));
  const { data, error } = await supabase.from("seller_products").insert(rows).select("*");
  if (!error) ((data ?? []) as unknown as SellerRow[]).forEach(upsertLocal);
  return error?.message;
}

function AddProductDialog({ shop, onAdded }: { shop: Shop; onAdded: () => void }) {
  const blank = { title: "", category: "electronics", price: "", stock: "10", regions: ["US"] as string[], image: "" };
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(blank);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse(f);
    if (!parsed.success) return setErr(parsed.error.issues[0]?.message ?? "Invalid input");
    setBusy(true);
    const msg = await insertProducts(shop, [parsed.data]);
    setBusy(false);
    if (msg) return setErr(msg);
    playStamp();
    setF(blank);
    setErr("");
    setOpen(false);
    onAdded();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="p5-btn-yellow mt-4 text-xs">
          <Plus className="size-4" /> Add New Product
        </button>
      </DialogTrigger>
      <DialogContent className="p5-panel max-h-[90vh] overflow-y-auto border-4 border-white bg-[#0d0b0e] text-white">
        <DialogHeader>
          <DialogTitle asChild>
            <div>
              <RansomText text="ADD NEW PRODUCT" size="sm" />
            </div>
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Product title</Label>
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={200} className="p5-input mt-1" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="font-display text-xs uppercase text-[#ffe600]">Category</Label>
              <select
                className="p5-input mt-1 h-10 w-full text-xs"
                value={f.category}
                onChange={(e) => setF({ ...f, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug} className="bg-[#080808]">
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="font-display text-xs uppercase text-[#ffe600]">Base price (USD)</Label>
              <Input type="number" step="0.01" min="0" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} className="p5-input mt-1" />
            </div>
            <div>
              <Label className="font-display text-xs uppercase text-[#ffe600]">Stock</Label>
              <Input type="number" min="0" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} className="p5-input mt-1" />
            </div>
          </div>
          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Ships to</Label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {REGION_CODES.map((r) => (
                <label key={r} className="flex cursor-pointer items-center gap-1.5 border border-white/40 bg-[#080808] px-2.5 py-1 text-xs">
                  <input
                    type="checkbox"
                    checked={f.regions.includes(r)}
                    onChange={(e) =>
                      setF({ ...f, regions: e.target.checked ? [...f.regions, r] : f.regions.filter((x) => x !== r) })
                    }
                    className="accent-[#e60012]"
                  />
                  {REGIONS[r].name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Image URL or upload</Label>
            <Input
              placeholder="https://…"
              value={f.image.startsWith("data:") ? "" : f.image}
              onChange={(e) => setF({ ...f, image: e.target.value })}
              className="p5-input mt-1"
            />
            <Input
              type="file"
              accept="image/*"
              className="p5-input mt-2"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setF({ ...f, image: await fileToDataUrl(file) });
              }}
            />
            {f.image && <img src={f.image} alt="Preview" className="mt-2 size-24 border-2 border-white object-cover" />}
          </div>
          {err && <p className="text-sm font-bold text-[#e60012]">{err}</p>}
          <button type="submit" disabled={busy} className="p5-btn-primary w-full text-sm">
            ▶ {busy ? "Publishing…" : "Publish listing"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

function CsvUpload({ shop, onDone }: { shop: Shop; onDone: () => void }) {
  const [drag, setDrag] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const handle = async (file?: File) => {
    if (!file) return;
    if (file.size > 1_000_000) return setMsg({ ok: false, text: "CSV must be under 1 MB" });
    const rows = parseCsv(await file.text());
    const header = rows.shift()?.map((h) => h.trim().toLowerCase()) ?? [];
    const col = (n: string) => header.indexOf(n);
    if (col("title") < 0 || col("price") < 0) return setMsg({ ok: false, text: "Header must include at least title and price" });
    const good: ProductInput[] = [];
    const bad: string[] = [];
    rows.slice(0, 200).forEach((r, i) => {
      const get = (n: string) => (col(n) >= 0 ? (r[col(n)] ?? "").trim() : "");
      const parsed = productSchema.safeParse({
        title: get("title"),
        category: get("category").toLowerCase() || "electronics",
        price: get("price"),
        stock: get("stock") || "0",
        regions: (get("regions") || "US")
          .split(/[|;\s]+/)
          .filter(Boolean)
          .map((x) => x.toUpperCase()),
        image: get("image"),
      });
      if (parsed.success) good.push(parsed.data);
      else bad.push(`row ${i + 2}: ${parsed.error.issues[0]?.message ?? "Invalid input"}`);
    });
    if (!good.length) return setMsg({ ok: false, text: `No valid rows. ${bad.slice(0, 3).join("; ")}` });
    setBusy(true);
    const err = await insertProducts(shop, good);
    setBusy(false);
    if (err) return setMsg({ ok: false, text: err });
    playStamp();
    setMsg({
      ok: true,
      text: `Imported ${good.length} product(s)${bad.length ? `, skipped ${bad.length} (${bad.slice(0, 2).join("; ")})` : ""}.`,
    });
    onDone();
  };

  const sample = useMemo(
    () =>
      "data:text/csv;charset=utf-8," +
      encodeURIComponent(
        "title,category,price,stock,regions,image\nHandwoven Kente Tote,fashion,34.50,20,US|GH|GB,\nCeramic Pour-Over Set,kitchen,28,15,US|CA,\n",
      ),
    [],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files[0]);
      }}
      className={`p5-panel p-6 text-center transition-colors ${drag ? "border-[#ffe600] bg-[#e60012]/20" : ""}`}
    >
      <FileUp className="mx-auto size-8 text-[#ffe600]" />
      <h2 className="mt-2 font-display text-xl uppercase tracking-wider text-white">Bulk CSV upload</h2>
      <p className="text-sm text-white/75">Drag a CSV here, or pick a file.</p>
      <label className="p5-btn-secondary mt-3 text-xs">
        {busy ? "Importing…" : "▶ Choose CSV"}
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <p className="mt-3 text-xs text-white/65">
        Columns: title, category, price, stock, regions (e.g. US|GH), image ·{" "}
        <a href={sample} download="adepah-sample.csv" className="text-[#ffe600] underline">
          sample file
        </a>
      </p>
      {msg && (
        <p className={`mt-2 text-sm font-bold ${msg.ok ? "text-[#ffe600]" : "text-[#e60012]"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

function Analytics({ listings, sales }: { listings: SellerRow[]; sales: Record<string, { units: number; gross: number }> }) {
  const fees = useFees();
  const totals = listings.reduce(
    (a, l) => {
      const s = sales[l.id] ?? { units: 0, gross: 0 };
      return { units: a.units + s.units, gross: a.gross + s.gross, fee: a.fee + s.gross * feeRate(fees, l.category) };
    },
    { units: 0, gross: 0, fee: 0 },
  );
  return (
    <div className="p5-panel p-6">
      <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
        Revenue & referral fees
      </h2>
      <p className="text-sm text-white/75">
        A platform referral fee (set per category, {fees["default"]}% by default) is deducted automatically from each sale.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-white text-left font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <tr>
              <th className="py-2">Item</th>
              <th>Stock</th>
              <th className="text-right">Units sold</th>
              <th className="text-right">Gross revenue</th>
              <th className="text-right">Referral fee</th>
              <th className="text-right">Net payout</th>
            </tr>
          </thead>
          <tbody>
            {listings.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-white/65">
                  No listings yet.
                </td>
              </tr>
            )}
            {listings.map((l) => {
              const s = sales[l.id] ?? { units: 0, gross: 0 };
              const rate = feeRate(fees, l.category);
              return (
                <tr key={l.id} className="border-b border-white/20 last:border-0">
                  <td className="py-2.5 font-bold">
                    <Link to="/product/$id" params={{ id: l.id }} className="hover:text-[#ffe600] hover:underline">
                      {l.title}
                    </Link>
                  </td>
                  <td>{l.stock}</td>
                  <td className="text-right">{s.units}</td>
                  <td className="text-right">
                    <Money value={s.gross} />
                  </td>
                  <td className="text-right text-[#e60012]">
                    −<Money value={s.gross * rate} />{" "}
                    <span className="text-xs text-white/60">({Math.round(rate * 1000) / 10}%)</span>
                  </td>
                  <td className="text-right font-display text-base text-[#ffe600]">
                    <Money value={s.gross * (1 - rate)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
          {listings.length > 0 && (
            <tfoot className="border-t-2 border-white font-display text-base">
              <tr>
                <td className="py-2.5 text-[#ffe600]">Total</td>
                <td />
                <td className="text-right">{totals.units}</td>
                <td className="text-right">
                  <Money value={totals.gross} />
                </td>
                <td className="text-right text-[#e60012]">
                  −<Money value={totals.fee} />
                </td>
                <td className="text-right text-[#ffe600]">
                  <Money value={totals.gross - totals.fee} />
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
