import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Crown, ExternalLink, FileUp, Lock, MailCheck, Plus, ShieldCheck, Smartphone, Sparkles, Trash2, UploadCloud } from "lucide-react";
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
import {
  getShopByOwner,
  insertSellerProducts as dbInsertSellerProducts,
  listCreatorTiers,
  listSellerProducts,
  removeCreatorTier,
  saveCreatorTier,
  updateSellerProduct,
  upsertShop,
} from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import { Money, REGIONS, type RegionCode } from "@/lib/locale";
import { upsertLocal, type SellerRow } from "@/lib/sellerCatalog";
import { feeRate, useFees } from "@/lib/fees";
import { useStore } from "@/lib/store";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/seller-dashboard")({
  head: () => ({
    meta: [
      { title: "Creator Studio — Sell Packs & Memberships on Adepah" },
      {
        name: "description",
        content: "Verify via Email + SMS, launch your Patreon-style Creator Page, sell digital editing packs, and manage Mobile Money payouts.",
      },
    ],
  }),
  component: SellerDashboard,
});

const REGION_CODES = Object.keys(REGIONS) as RegionCode[];
const CAT_SLUGS = categories.map((c) => c.slug) as string[];

type Shop = {
  owner_id: string;
  name: string;
  description: string;
  tagline?: string | undefined;
  payout_method: string;
  payout_account: string;
  momo_network?: string | undefined;
  phone_verified?: boolean | undefined;
  verified_phone?: string | undefined;
};

export type CreatorTier = {
  id: string;
  owner_id: string;
  name: string;
  price: number;
  description: string;
  perks: string[];
  badge: string;
  created_at?: string | undefined;
};

const TIERS_LOCAL_KEY = "adepah.creator_tiers.v1";
const PHONE_VERIFIED_KEY = "adepah.seller_phone_verified.v1";

const shopSchema = z.object({
  name: z.string().trim().min(2, "Creator / Shop name is too short").max(80),
  tagline: z.string().trim().max(160).optional().default(""),
  description: z.string().trim().max(1000),
  payout_method: z.enum(["mobile_money", "bank", "paypal"]),
  momo_network: z.enum(["MTN", "Telecel", "AT"]).optional().default("MTN"),
  payout_account: z.string().trim().min(4, "Enter Mobile Money number or payout account").max(120),
});

const productSchema = z.object({
  title: z.string().trim().min(3, "Title is too short").max(200),
  category: z.string().refine((c) => CAT_SLUGS.includes(c), "Unknown category"),
  price: z.coerce.number().positive("Price must be above 0").max(99999),
  stock: z.coerce.number().int().min(0).max(1_000_000),
  regions: z.array(z.string().refine((r) => REGION_CODES.includes(r as RegionCode))).min(1, "Pick at least one region"),
  image: z.string().max(400_000).refine((v) => v === "" || /^(https:\/\/|data:image\/)/.test(v), "Use an https:// image URL"),
  is_digital: z.boolean().optional().default(true),
  file_format: z.string().trim().max(120).optional().default(""),
  file_size_label: z.string().trim().max(40).optional().default(""),
  tier_id: z.string().nullable().optional().default(null),
});
type ProductInput = z.infer<typeof productSchema>;

const newId = () => `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function SellerDashboard() {
  const { user, ready } = useAuth();
  const { orders, confirmOrderPayment } = useStore();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<SellerRow[]>([]);
  const [tiers, setTiers] = useState<CreatorTier[]>([]);
  const [sales, setSales] = useState<Record<string, { units: number; gross: number }>>({});
  const [activeTab, setActiveTab] = useState<"packs" | "tiers" | "approvals">("packs");
  const [verifiedPhone, setVerifiedPhone] = useState<string>("");

  const emailVerified = Boolean(user?.email_confirmed_at);

  const pendingMomoOrders = useMemo(
    () => orders.filter((o) => o.paymentStatus === "pending_verification"),
    [orders],
  );

  const refresh = useCallback(async () => {
    if (!user) return;
    const [shopData, rows, tierRows] = await Promise.all([
      getShopByOwner(user.id),
      listSellerProducts(user.id),
      listCreatorTiers(user.id),
    ]);

    setShop(shopData);

    const localPhone = readLocalJson<Record<string, string>>(PHONE_VERIFIED_KEY, {})[user.id] ?? "";
    if (shopData?.phone_verified && shopData.verified_phone) {
      setVerifiedPhone(shopData.verified_phone);
    } else if (localPhone) {
      setVerifiedPhone(localPhone);
    }

    rows.forEach(upsertLocal);
    setListings(rows);
    setTiers(tierRows);

    const mineIds = new Set(rows.map((r) => r.id));
    const map: Record<string, { units: number; gross: number }> = {};
    for (const o of orders) {
      for (const it of o.items) {
        if (!mineIds.has(it.productId)) continue;
        const cur = map[it.productId] ?? { units: 0, gross: 0 };
        map[it.productId] = { units: cur.units + it.qty, gross: cur.gross + it.qty * it.price };
      }
    }
    setSales(map);
    setLoading(false);
  }, [user, orders]);

  useEffect(() => {
    if (ready && !user) setLoading(false);
    if (user) refresh();
  }, [ready, user, refresh]);

  const phoneVerified = Boolean(verifiedPhone || shop?.phone_verified);
  const fullyVerified = emailVerified && phoneVerified;

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <P5Star className="size-8" spin />
            <div>
              <RansomText text="CREATOR STUDIO" as="h1" size="lg" />
              <p className="mt-1 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                ★ Patreon-style Tiers · Digital Editing Packs · Verified Mobile Money Payouts
              </p>
            </div>
          </div>

          {shop && user && (
            <Link
              to="/creator/$id"
              params={{ id: user.id }}
              className="p5-btn-yellow inline-flex items-center gap-2 text-xs"
            >
              <ExternalLink className="size-4" /> View Public Creator Page
            </Link>
          )}
        </div>

        {!ready || loading ? (
          <p className="font-display text-lg uppercase text-white/75">Loading…</p>
        ) : !user ? (
          <div className="p5-panel p-10 text-center">
            <h2 className="font-display text-2xl uppercase tracking-wider text-[#ffe600]">
              Sign in to launch your Creator Studio
            </h2>
            <p className="mt-2 text-sm text-white/75">
              You&apos;ll verify both your email and phone number via SMS before publishing digital packs or membership tiers.
            </p>
            <Link to="/auth" className="p5-btn-primary mt-5">
              ▶ Sign in / Create seller account
            </Link>
          </div>
        ) : !fullyVerified ? (
          <SellerVerificationGate
            userId={user.id}
            email={user.email ?? ""}
            emailVerified={emailVerified}
            phoneVerified={phoneVerified}
            verifiedPhone={verifiedPhone}
            onPhoneVerified={(phone) => {
              setVerifiedPhone(phone);
              const map = readLocalJson<Record<string, string>>(PHONE_VERIFIED_KEY, {});
              map[user.id] = phone;
              localStorage.setItem(PHONE_VERIFIED_KEY, JSON.stringify(map));
              refresh();
            }}
          />
        ) : !shop ? (
          <ShopForm userId={user.id} verifiedPhone={verifiedPhone} onSaved={refresh} />
        ) : (
          <div className="space-y-6">
            <ShopForm userId={user.id} shop={shop} verifiedPhone={verifiedPhone} onSaved={refresh} compact />

            {/* Patreon-style Studio Navigation Tabs */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setActiveTab("packs")}
                className={`border-2 px-4 py-2 font-display text-xs uppercase tracking-wider -skew-x-6 transition-all ${
                  activeTab === "packs"
                    ? "border-white bg-[#e60012] text-[#ffe600] shadow-[4px_4px_0_#000]"
                    : "border-white/35 bg-[#0c0a0d] text-white/80 hover:border-white"
                }`}
              >
                <span className="inline-block skew-x-6">⚡ Digital Packs &amp; Shop ({listings.length})</span>
              </button>
              <button
                onClick={() => setActiveTab("tiers")}
                className={`border-2 px-4 py-2 font-display text-xs uppercase tracking-wider -skew-x-6 transition-all ${
                  activeTab === "tiers"
                    ? "border-white bg-[#e60012] text-[#ffe600] shadow-[4px_4px_0_#000]"
                    : "border-white/35 bg-[#0c0a0d] text-white/80 hover:border-white"
                }`}
              >
                <span className="inline-block skew-x-6">👑 Membership Tiers ({tiers.length})</span>
              </button>
              <button
                onClick={() => setActiveTab("approvals")}
                className={`border-2 px-4 py-2 font-display text-xs uppercase tracking-wider -skew-x-6 transition-all ${
                  activeTab === "approvals"
                    ? "border-white bg-[#e60012] text-[#ffe600] shadow-[4px_4px_0_#000]"
                    : "border-white/35 bg-[#0c0a0d] text-white/80 hover:border-white"
                }`}
              >
                <span className="inline-block skew-x-6">
                  📲 Direct MoMo Approvals ({pendingMomoOrders.length})
                </span>
              </button>
            </div>

            {activeTab === "packs" && (
              <div className="space-y-6">
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="p5-panel p-6">
                    <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
                      Drop a Digital Editing Pack or Product
                    </h2>
                    <p className="mt-1 text-sm text-white/75">
                      Upload `.zip`, `.aep`, `.ffx`, `.flp`, `.wav`, or private pack links. Files stay strictly locked until payment is verified.
                    </p>
                    <AddProductDialog shop={shop} tiers={tiers} onAdded={refresh} />
                  </div>
                  <CsvUpload shop={shop} onDone={refresh} />
                </div>
                <Analytics listings={listings} sales={sales} />
              </div>
            )}

            {activeTab === "tiers" && (
              <MembershipTiersManager userId={user.id} tiers={tiers} onChanged={refresh} />
            )}

            {activeTab === "approvals" && (
              <div className="p5-panel p-6">
                <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
                  Pending Direct MoMo Payments
                </h2>
                <p className="mt-1 text-sm text-white/75">
                  When a buyer pays via Direct MoMo Transfer (0% fee), check the Transaction ID on your phone SMS and click confirm to instantly unlock their digital pack download.
                </p>

                {pendingMomoOrders.length === 0 ? (
                  <p className="mt-6 border border-white/20 bg-[#09080a] p-6 text-center text-sm text-white/70">
                    No Direct MoMo receipts waiting for confirmation right now. (Paystack MoMo payments auto-confirm instantly!)
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {pendingMomoOrders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-4 border-2 border-[#ffe600]/60 bg-[#09080a] p-4"
                      >
                        <div className="space-y-1 text-sm">
                          <p className="font-display text-base uppercase text-[#ffe600]">
                            Order {o.id} · <Money value={o.total} />
                          </p>
                          <p className="text-white/85">
                            Buyer: <strong>{o.customer.name}</strong> ({o.momoNetwork} MoMo · {o.momoPhone || o.customer.phone})
                          </p>
                          <p className="font-mono text-xs text-white/75">
                            Transaction ID: <span className="text-[#ffe600]">{o.momoTxId || "N/A"}</span>
                          </p>
                        </div>
                        <button
                          onClick={async () => {
                            playStamp();
                            if (o.paymentReference) {
                              await fetch("/api/payments/verify", {
                                method: "POST",
                                headers: { "content-type": "application/json" },
                                body: JSON.stringify({ reference: o.paymentReference, orderId: o.id }),
                              }).catch(() => {});
                            }
                            confirmOrderPayment(o.id, o.paymentReference);
                          }}
                          className="p5-btn-yellow text-xs"
                        >
                          ✓ Confirm MoMo &amp; Unlock Pack
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function SellerVerificationGate({
  userId,
  email,
  emailVerified,
  phoneVerified,
  verifiedPhone,
  onPhoneVerified,
}: {
  userId: string;
  email: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  verifiedPhone: string;
  onPhoneVerified: (phone: string) => void;
}) {
  const [phone, setPhone] = useState(verifiedPhone || "024");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [info, setInfo] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const { resendVerification } = useAuth();
  const [emailMsg, setEmailMsg] = useState("");

  const resendEmail = async () => {
    setEmailMsg("Sending verification email...");
    const { error, message } = await resendVerification();
    setEmailMsg(error ? error : message || `Verification link sent to ${email}. Confirm it, then refresh this page.`);
  };

  const sendOtp = async () => {
    setErr("");
    setInfo("");
    setBusy(true);
    try {
      const res = await fetch("/api/seller/send-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, phone }),
      });
      const data = (await res.json()) as { ok: boolean; error?: string; message?: string; devCode?: string };
      if (!data.ok) {
        setErr(data.error || "Could not send SMS code.");
      } else {
        setSent(true);
        setInfo(data.message || "SMS code sent!");
        if (data.devCode) setCode(data.devCode);
      }
    } catch {
      setErr("Network error sending SMS OTP.");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async () => {
    setErr("");
    setBusy(true);
    try {
      const res = await fetch("/api/seller/verify-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId, phone, code }),
      });
      const data = (await res.json()) as { ok: boolean; phone?: string; error?: string };
      if (!data.ok) {
        setErr(data.error || "Invalid SMS code.");
      } else {
        playStamp();
        onPhoneVerified(data.phone || phone);
      }
    } catch {
      setErr("Network error verifying SMS OTP.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p5-panel space-y-6 p-7">
      <div className="flex items-center gap-3">
        <ShieldCheck className="size-7 text-[#ffe600]" />
        <div>
          <h2 className="font-display text-2xl uppercase tracking-wider text-[#ffe600]">
            Verified Creator Onboarding (2 Steps Required)
          </h2>
          <p className="text-sm text-white/75">
            To protect buyers from scam packs, every Adepah creator must verify both their email address and phone number via SMS before opening a shop.
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {/* Step 1: Email Verification */}
        <div className={`border-2 p-5 ${emailVerified ? "border-[#22c55e] bg-[#0b1710]" : "border-white/35 bg-[#09080a]"}`}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm uppercase tracking-wider text-[#ffe600]">
              <MailCheck className="size-4" /> Step 1 // Email Verification
            </span>
            <span className={`px-2 py-0.5 font-display text-[11px] uppercase ${emailVerified ? "bg-[#22c55e] text-black" : "bg-[#e60012] text-[#ffe600]"}`}>
              {emailVerified ? "✓ VERIFIED" : "REQUIRED"}
            </span>
          </div>
          <p className="mt-3 font-mono text-xs text-white/85">{email}</p>
          {emailVerified ? (
            <p className="mt-2 text-xs text-[#86efac]">Your email is confirmed and ready for creator payouts and alerts.</p>
          ) : (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-white/70">Open the confirmation link in your inbox, then reload this page.</p>
              <button type="button" onClick={resendEmail} className="p5-btn-secondary text-xs">
                Resend Verification Email
              </button>
              {emailMsg && <p className="text-xs text-[#ffe600]">{emailMsg}</p>}
            </div>
          )}
        </div>

        {/* Step 2: SMS Phone OTP Verification */}
        <div className={`border-2 p-5 ${phoneVerified ? "border-[#22c55e] bg-[#0b1710]" : "border-white/35 bg-[#09080a]"}`}>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 font-display text-sm uppercase tracking-wider text-[#ffe600]">
              <Smartphone className="size-4" /> Step 2 // Phone SMS OTP
            </span>
            <span className={`px-2 py-0.5 font-display text-[11px] uppercase ${phoneVerified ? "bg-[#22c55e] text-black" : "bg-[#e60012] text-[#ffe600]"}`}>
              {phoneVerified ? "✓ VERIFIED" : "REQUIRED"}
            </span>
          </div>

          {phoneVerified ? (
            <p className="mt-3 text-sm text-[#86efac]">Verified number: {verifiedPhone}</p>
          ) : (
            <div className="mt-3 space-y-3">
              <div>
                <Label className="font-display text-[11px] uppercase text-white/80">Ghana Mobile Number</Label>
                <div className="mt-1 flex gap-2">
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0241234567 or +233241234567"
                    className="p5-input"
                  />
                  <button type="button" disabled={busy} onClick={sendOtp} className="p5-btn-yellow shrink-0 text-xs">
                    {busy ? "Sending…" : sent ? "Resend SMS" : "Send SMS"}
                  </button>
                </div>
              </div>

              {sent && (
                <div>
                  <Label className="font-display text-[11px] uppercase text-white/80">Enter 6-Digit SMS Code</Label>
                  <div className="mt-1 flex gap-2">
                    <Input
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      maxLength={6}
                      placeholder="123456"
                      className="p5-input font-mono tracking-widest"
                    />
                    <button type="button" disabled={busy} onClick={verifyOtp} className="p5-btn-primary shrink-0 text-xs">
                      Verify Phone
                    </button>
                  </div>
                </div>
              )}

              {info && <p className="text-xs text-[#ffe600]">{info}</p>}
              {err && <p className="text-xs font-bold text-[#e60012]">{err}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ShopForm({
  userId,
  shop,
  verifiedPhone,
  onSaved,
  compact,
}: {
  userId: string;
  shop?: Shop;
  verifiedPhone: string;
  onSaved: () => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(!compact);
  const [f, setF] = useState({
    name: shop?.name ?? "",
    tagline: shop?.tagline ?? "After Effects presets, Drift Phonk SFX & exclusive creator drops",
    description: shop?.description ?? "",
    payout_method: shop?.payout_method ?? "mobile_money",
    momo_network: (shop?.momo_network as "MTN" | "Telecel" | "AT") ?? "MTN",
    payout_account: shop?.payout_account || verifiedPhone || "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = shopSchema.safeParse(f);
    if (!parsed.success) return setErr(parsed.error.issues[0]?.message ?? "Invalid input");
    setBusy(true);
    try {
      await upsertShop({
        owner_id: userId,
        name: parsed.data.name,
        tagline: parsed.data.tagline,
        description: parsed.data.description,
        payout_method: parsed.data.payout_method,
        momo_network: parsed.data.momo_network,
        payout_account: parsed.data.payout_account,
        phone_verified: true,
        verified_phone: verifiedPhone,
        status: "approved",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      if (shop && shop.name !== parsed.data.name) {
        const mine = await listSellerProducts(userId);
        await Promise.all(mine.map((p) => updateSellerProduct(p.id, { shop_name: parsed.data.name })));
      }
      playStamp();
      setErr("");
      if (compact) setOpen(false);
      onSaved();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Could not save shop profile.");
    } finally {
      setBusy(false);
    }
  };

  if (compact && !open)
    return (
      <div className="p5-panel flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block bg-[#e60012] px-2 py-0.5 font-display text-[10px] uppercase tracking-widest text-[#ffe600] -skew-x-6">
              VERIFIED CREATOR PAGE
            </span>
            <span className="inline-flex items-center gap-1 border border-[#22c55e] bg-[#0b1f13] px-2 py-0.5 font-mono text-[10px] text-[#86efac]">
              <CheckCircle2 className="size-3" /> EMAIL + SMS VERIFIED
            </span>
          </div>
          <h2 className="mt-2 font-display text-2xl uppercase tracking-wider text-white">{shop!.name}</h2>
          <p className="text-sm text-white/75">{shop!.tagline || shop!.description || "Digital packs & creator memberships"}</p>
          <p className="mt-1 font-mono text-xs text-[#ffe600]">
            MoMo / Payouts via {shop!.payout_method.replace("_", " ")} · ••••{shop!.payout_account.slice(-4)}
          </p>
        </div>
        <button onClick={() => setOpen(true)} className="p5-btn-secondary text-xs">
          Edit Creator Profile
        </button>
      </div>
    );

  return (
    <form onSubmit={save} className="p5-panel space-y-4 p-6">
      <h2 className="font-display text-2xl uppercase tracking-wider text-[#ffe600]">
        {shop ? "Edit Creator Profile" : "Launch Your Patreon-Style Creator Page"}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Creator / Brand Name</Label>
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} placeholder="e.g. Team Ator VFX Studio" className="p5-input mt-1" />
        </div>
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Creator Tagline</Label>
          <Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} maxLength={160} placeholder="Editing packs, AE presets & exclusive drops" className="p5-input mt-1" />
        </div>
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Payout Method</Label>
          <select
            className="p5-input mt-1 h-10 w-full text-sm"
            value={f.payout_method}
            onChange={(e) => setF({ ...f, payout_method: e.target.value })}
          >
            <option value="mobile_money" className="bg-[#080808]">Mobile Money (MTN / Telecel / AT)</option>
            <option value="bank" className="bg-[#080808]">Ghana Bank Transfer</option>
            <option value="paypal" className="bg-[#080808]">PayPal</option>
          </select>
        </div>
        <div>
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">MoMo Number / Payout Account</Label>
          <Input value={f.payout_account} onChange={(e) => setF({ ...f, payout_account: e.target.value })} maxLength={120} placeholder="024 000 0000" className="p5-input mt-1" />
        </div>
        <div className="md:col-span-2">
          <Label className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Creator Bio &amp; What Members Get</Label>
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1000} className="p5-input mt-1" />
        </div>
      </div>
      {err && <p className="text-sm font-bold text-[#e60012]">{err}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className="p5-btn-primary text-xs">
          ▶ {busy ? "Saving…" : shop ? "Save Creator Profile" : "Create Creator Page"}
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

function MembershipTiersManager({
  userId,
  tiers,
  onChanged,
}: {
  userId: string;
  tiers: CreatorTier[];
  onChanged: () => void;
}) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("4.99");
  const [badge, setBadge] = useState("PRO");
  const [description, setDescription] = useState("");
  const [perksText, setPerksText] = useState("All monthly editing packs\nProject files (.aep / .flp)\nExclusive Discord role");
  const [busy, setBusy] = useState(false);

  const addTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(price) <= 0) return;
    setBusy(true);
    const tier: CreatorTier = {
      id: crypto.randomUUID(),
      owner_id: userId,
      name: name.trim(),
      price: Number(price),
      badge: badge.trim() || "VIP",
      description: description.trim(),
      perks: perksText
        .split(/\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean),
    };

    await saveCreatorTier(tier);
    playStamp();
    setName("");
    setDescription("");
    setBusy(false);
    onChanged();
  };

  const removeTier = async (tierId: string) => {
    await removeCreatorTier(tierId);
    onChanged();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <form onSubmit={addTier} className="p5-panel space-y-3 p-6">
        <div className="flex items-center gap-2">
          <Crown className="size-5 text-[#ffe600]" />
          <h2 className="font-display text-lg uppercase tracking-wider text-[#ffe600]">Create Patreon-Style Tier</h2>
        </div>
        <div>
          <Label className="font-display text-xs uppercase text-[#ffe600]">Tier Name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Editor Vault Pass" className="p5-input mt-1" required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Monthly Price (USD)</Label>
            <Input type="number" step="0.01" min="0.5" value={price} onChange={(e) => setPrice(e.target.value)} className="p5-input mt-1" required />
          </div>
          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Badge</Label>
            <Input value={badge} onChange={(e) => setBadge(e.target.value)} maxLength={12} placeholder="VIP" className="p5-input mt-1" />
          </div>
        </div>
        <div>
          <Label className="font-display text-xs uppercase text-[#ffe600]">Short Summary</Label>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Unlock every monthly drop automatically" className="p5-input mt-1" />
        </div>
        <div>
          <Label className="font-display text-xs uppercase text-[#ffe600]">Perks (one per line)</Label>
          <Textarea value={perksText} onChange={(e) => setPerksText(e.target.value)} rows={4} className="p5-input mt-1" />
        </div>
        <button type="submit" disabled={busy} className="p5-btn-primary w-full text-xs">
          ▶ {busy ? "Creating…" : "Publish Membership Tier"}
        </button>
      </form>

      <div className="space-y-4">
        {tiers.length === 0 ? (
          <div className="p5-panel p-8 text-center">
            <Sparkles className="mx-auto size-8 text-[#ffe600]" />
            <p className="mt-2 font-display text-lg uppercase text-white">No membership tiers yet</p>
            <p className="mt-1 text-sm text-white/70">
              Add 1–3 Patreon-style monthly tiers so supporters can subscribe via Mobile Money and unlock your digital editing packs automatically.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {tiers.map((t) => (
              <div key={t.id} className="p5-panel flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="bg-[#e60012] px-2 py-0.5 font-display text-[11px] uppercase text-[#ffe600] -skew-x-6">
                      {t.badge}
                    </span>
                    <button onClick={() => removeTier(t.id)} className="text-white/50 hover:text-[#e60012]" title="Delete tier">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <h3 className="mt-2 font-display text-xl uppercase text-white">{t.name}</h3>
                  <p className="mt-1 font-display text-2xl text-[#ffe600]">
                    <Money value={t.price} /> <span className="text-xs text-white/65">/ month</span>
                  </p>
                  {t.description && <p className="mt-2 text-xs text-white/75">{t.description}</p>}
                  <ul className="mt-3 space-y-1.5 border-t border-white/20 pt-3 text-xs text-white/85">
                    {t.perks.map((p, idx) => (
                      <li key={idx}>★ {p}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function insertProducts(shop: Shop, items: ProductInput[]) {
  const nowIso = new Date().toISOString();
  const rows: SellerRow[] = items.map((p) => ({
    id: newId(),
    owner_id: shop.owner_id,
    shop_name: shop.name,
    title: p.title,
    category: p.category,
    price: p.price,
    stock: p.is_digital ? 9999 : p.stock,
    regions: p.regions,
    image: p.image,
    created_at: nowIso,
    is_digital: p.is_digital,
    file_format: p.file_format,
    file_size_label: p.file_size_label,
    tier_id: p.tier_id,
  }));

  await dbInsertSellerProducts(rows);
  rows.forEach(upsertLocal);
  return { error: undefined as string | undefined, inserted: rows };
}

function AddProductDialog({ shop, tiers, onAdded }: { shop: Shop; tiers: CreatorTier[]; onAdded: () => void }) {
  const blank = {
    title: "",
    category: "digital-packs",
    price: "4.99",
    stock: "9999",
    regions: ["GH", "US", "GB", "NG"] as string[],
    image: "",
    is_digital: true,
    file_format: "After Effects (.ffx / .aep) + WAV SFX",
    file_size_label: "",
    tier_id: "" as string,
    external_pack_url: "",
  };
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(blank);
  const [packFile, setPackFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = productSchema.safeParse({
      ...f,
      tier_id: f.tier_id || null,
    });
    if (!parsed.success) return setErr(parsed.error.issues[0]?.message ?? "Invalid input");
    if (f.is_digital && !packFile && !f.external_pack_url.trim()) {
      return setErr("Upload your digital pack file (.zip/.aep/.ffx/.flp) or paste a private download URL.");
    }

    setBusy(true);
    const { error, inserted } = await insertProducts(shop, [parsed.data]);
    if (error || !inserted[0]) {
      setBusy(false);
      return setErr(error || "Could not publish listing.");
    }

    const createdId = inserted[0].id;

    // Upload digital pack to Cloudflare R2 (via /api/media/upload) & save metadata to Firestore
    if (f.is_digital) {
      let assetUrl = f.external_pack_url.trim();
      if (packFile) {
        try {
          const buf = await packFile.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = "";
          for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
          const upRes = await fetch("/api/media/upload", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              folder: "packs",
              fileName: packFile.name,
              contentType: packFile.type || "application/octet-stream",
              base64Data: btoa(bin),
            }),
          });
          const upJson = (await upRes.json()) as { ok: boolean; url?: string };
          if (upJson.ok && upJson.url) assetUrl = upJson.url;
        } catch {
          /* fallback */
        }
      }

      await updateSellerProduct(createdId, {
        is_digital: true,
        file_format: f.file_format,
        file_size_label: f.file_size_label || (packFile ? formatBytes(packFile.size) : ""),
        tier_id: f.tier_id || null,
        asset_url: assetUrl,
        asset_file_name: packFile?.name || `${createdId}.zip`,
      });
    }

    setBusy(false);
    playStamp();
    setF(blank);
    setPackFile(null);
    setErr("");
    setOpen(false);
    onAdded();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button className="p5-btn-yellow mt-4 text-xs">
          <Plus className="size-4" /> Drop New Editing Pack / Product
        </button>
      </DialogTrigger>
      <DialogContent className="p5-panel max-h-[90vh] overflow-y-auto border-4 border-white bg-[#0d0b0e] text-white">
        <DialogHeader>
          <DialogTitle asChild>
            <div>
              <RansomText text="NEW CREATOR DROP" size="sm" />
            </div>
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <label className="flex cursor-pointer items-center gap-2.5 border-2 border-[#ffe600] bg-[#e60012]/20 p-3 text-xs font-bold">
            <input
              type="checkbox"
              checked={f.is_digital}
              onChange={(e) =>
                setF({
                  ...f,
                  is_digital: e.target.checked,
                  category: e.target.checked ? "digital-packs" : "electronics",
                })
              }
              className="size-4 accent-[#ffe600]"
            />
            <span>⚡ Digital Editing Pack (Locked in Vault — Unlocks Automatically After Payment Confirmation)</span>
          </label>

          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Pack / Product Title</Label>
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Drift Phonk After Effects Shake & Glow Pack Vol. 2" maxLength={200} className="p5-input mt-1" />
          </div>

          <div className="grid grid-cols-2 gap-3">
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
              <Label className="font-display text-xs uppercase text-[#ffe600]">Price (USD · auto-converted to GHS)</Label>
              <Input type="number" step="0.01" min="0.5" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} className="p5-input mt-1" />
            </div>
          </div>

          {f.is_digital ? (
            <div className="space-y-3 border border-white/25 bg-[#09080a] p-3.5">
              <div className="flex items-center gap-2 font-display text-xs uppercase text-[#ffe600]">
                <Lock className="size-3.5" /> Private Pack File (Hidden Until Buyer Pays)
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-display text-[11px] uppercase text-white/80">Software / Format</Label>
                  <Input value={f.file_format} onChange={(e) => setF({ ...f, file_format: e.target.value })} placeholder="AE (.ffx/.aep), FL Studio, WAV" className="p5-input mt-1 text-xs" />
                </div>
                <div>
                  <Label className="font-display text-[11px] uppercase text-white/80">Include in Membership Tier</Label>
                  <select
                    className="p5-input mt-1 h-10 w-full text-xs"
                    value={f.tier_id}
                    onChange={(e) => setF({ ...f, tier_id: e.target.value })}
                  >
                    <option value="" className="bg-[#080808]">One-time purchase only</option>
                    {tiers.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#080808]">
                        Included in {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <Label className="font-display text-[11px] uppercase text-white/80">Upload Pack File (.zip, .rar, .aep, .ffx, .flp, .wav)</Label>
                <div className="mt-1 flex items-center gap-2">
                  <UploadCloud className="size-4 text-[#ffe600]" />
                  <Input
                    type="file"
                    accept=".zip,.rar,.7z,.aep,.ffx,.flp,.wav,.mp3,.cube,.pdf"
                    className="p5-input text-xs"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setPackFile(file);
                      if (file) setF((prev) => ({ ...prev, file_size_label: formatBytes(file.size) }));
                    }}
                  />
                </div>
              </div>

              <div>
                <Label className="font-display text-[11px] uppercase text-white/80">Or Private Download Link (Google Drive / MEGA / S3)</Label>
                <Input
                  placeholder="https://… (stored privately, never shown before payment)"
                  value={f.external_pack_url}
                  onChange={(e) => setF({ ...f, external_pack_url: e.target.value })}
                  className="p5-input mt-1 text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <Label className="font-display text-xs uppercase text-[#ffe600]">Stock</Label>
                <Input type="number" min="0" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} className="p5-input mt-1" />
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
            </div>
          )}

          <div>
            <Label className="font-display text-xs uppercase text-[#ffe600]">Cover Art Image URL or Upload</Label>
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
            ▶ {busy ? "Publishing…" : f.is_digital ? "Publish Digital Pack" : "Publish Listing"}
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
      const cat = get("category").toLowerCase() || "digital-packs";
      const parsed = productSchema.safeParse({
        title: get("title"),
        category: cat,
        price: get("price"),
        stock: get("stock") || "9999",
        regions: (get("regions") || "GH|US")
          .split(/[|;\s]+/)
          .filter(Boolean)
          .map((x) => x.toUpperCase()),
        image: get("image"),
        is_digital: cat === "digital-packs",
      });
      if (parsed.success) good.push(parsed.data);
      else bad.push(`row ${i + 2}: ${parsed.error.issues[0]?.message ?? "Invalid input"}`);
    });
    if (!good.length) return setMsg({ ok: false, text: `No valid rows. ${bad.slice(0, 3).join("; ")}` });
    setBusy(true);
    const { error } = await insertProducts(shop, good);
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error });
    playStamp();
    setMsg({
      ok: true,
      text: `Imported ${good.length} listing(s)${bad.length ? `, skipped ${bad.length} (${bad.slice(0, 2).join("; ")})` : ""}.`,
    });
    onDone();
  };

  const sample = useMemo(
    () =>
      "data:text/csv;charset=utf-8," +
      encodeURIComponent(
        "title,category,price,stock,regions,image\nAfter Effects Shake & Glow Pack,digital-packs,4.99,9999,GH|US|GB,\nFL Studio Drift Phonk Drum Kit,digital-packs,6.50,9999,GH|US|GB,\n",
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
      <h2 className="mt-2 font-display text-xl uppercase tracking-wider text-white">Bulk CSV Upload</h2>
      <p className="text-sm text-white/75">Drag a CSV here to import multiple packs or items.</p>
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
        Columns: title, category, price, stock, regions, image ·{" "}
        <a href={sample} download="adepah-packs-sample.csv" className="text-[#ffe600] underline">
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
        Revenue &amp; Payouts
      </h2>
      <p className="text-sm text-white/75">
        Platform fee ({fees["default"]}% default) + Paystack MoMo processing (1.95% on instant MoMo; 0% on Direct MoMo).
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b-2 border-white text-left font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <tr>
              <th className="py-2">Pack / Item</th>
              <th>Type</th>
              <th className="text-right">Units sold</th>
              <th className="text-right">Gross</th>
              <th className="text-right">Fee</th>
              <th className="text-right">Net payout</th>
            </tr>
          </thead>
          <tbody>
            {listings.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-white/65">
                  No packs or products listed yet.
                </td>
              </tr>
            )}
            {listings.map((l) => {
              const s = sales[l.id] ?? { units: 0, gross: 0 };
              const rate = feeRate(fees, l.category);
              const isDig = l.is_digital || l.category === "digital-packs";
              return (
                <tr key={l.id} className="border-b border-white/20 last:border-0">
                  <td className="py-2.5 font-bold">
                    <Link to="/product/$id" params={{ id: l.id }} className="hover:text-[#ffe600] hover:underline">
                      {l.title}
                    </Link>
                  </td>
                  <td>
                    <span className={`px-2 py-0.5 font-mono text-[10px] uppercase ${isDig ? "bg-[#e60012] text-[#ffe600]" : "bg-white/10 text-white/80"}`}>
                      {isDig ? "⚡ DIGITAL" : "PHYSICAL"}
                    </span>
                  </td>
                  <td className="text-right">{s.units}</td>
                  <td className="text-right"><Money value={s.gross} /></td>
                  <td className="text-right text-[#e60012]">
                    −<Money value={s.gross * rate} />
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
                <td className="text-right"><Money value={totals.gross} /></td>
                <td className="text-right text-[#e60012]">−<Money value={totals.fee} /></td>
                <td className="text-right text-[#ffe600]"><Money value={totals.gross - totals.fee} /></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
