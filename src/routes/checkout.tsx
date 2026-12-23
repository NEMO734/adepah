import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Lock, MapPin, ShieldCheck, Smartphone, Warehouse as WarehouseIcon, Zap } from "lucide-react";
import { useMemo, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { useAuth } from "@/lib/auth";
import { Money } from "@/lib/locale";
import { DELIVERY_ZONES, assignNearestWarehouse, resolveDestination } from "@/lib/logistics";
import { useStore, type PaymentMethod, type Speed } from "@/lib/store";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Mobile Money Checkout — Adepah" },
      { name: "description", content: "Pay securely with Ghana Mobile Money (MTN, Telecel, AT) and unlock digital packs instantly." },
    ],
  }),
  component: CheckoutPage,
});

const USD_TO_GHS = 15.5;
const MERCHANT_MOMO_NUMBER = import.meta.env["VITE_MERCHANT_MOMO_NUMBER"] || "024 000 0000";
const MERCHANT_MOMO_NAME = import.meta.env["VITE_MERCHANT_MOMO_NAME"] || "Adepah Digital";

function CheckoutPage() {
  const { user } = useAuth();
  const { cartDetailed, cartSubtotal, placeOrder, confirmOrderPayment, hydrated, warehouses } = useStore();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("024");
  const [zoneId, setZoneId] = useState(DELIVERY_ZONES[0]!.id);
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Accra");
  const [speed, setSpeed] = useState<Speed>("standard");

  const previewHub = useMemo(() => {
    const dest = resolveDestination({ zoneId, address, city });
    return assignNearestWarehouse(dest, warehouses);
  }, [zoneId, address, city, warehouses]);

  const [momoNetwork, setMomoNetwork] = useState<"MTN" | "Telecel" | "AT">("MTN");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("paystack_momo");
  const [momoTxId, setMomoTxId] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sandboxPrompt, setSandboxPrompt] = useState<{
    orderId: string;
    reference: string;
    amountGhs: number;
    displayText: string;
  } | null>(null);

  const isDigitalOnly =
    cartDetailed.length > 0 &&
    cartDetailed.every(({ product }) => Boolean(product.isDigital || product.category === "digital-packs"));

  const shipping = isDigitalOnly ? 0 : speed === "express" ? 9.99 : 0;
  const totalUsd = cartSubtotal + shipping;
  const totalGhs = Math.round(totalUsd * USD_TO_GHS * 100) / 100;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);

    const orderId = `ADP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    try {
      const res = await fetch("/api/payments/momo-init", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          orderId,
          userId: user?.id,
          email: email.trim() || user?.email || "buyer@adepah.app",
          phone,
          network: momoNetwork,
          amountUsd: totalUsd,
          mode: paymentMethod,
          momoTxId: paymentMethod === "direct_momo" ? momoTxId : undefined,
          productIds: cartDetailed.map((c) => c.product.id),
          origin: window.location.origin,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        mode?: "live" | "sandbox" | "direct_momo";
        reference?: string;
        amountGhs?: number;
        authorizationUrl?: string | null;
        displayText?: string;
        error?: string;
      };

      if (!data.ok || !data.reference) {
        setError(data.error || "Could not start Mobile Money payment.");
        setBusy(false);
        return;
      }

      playStamp();

      const order = placeOrder({
        id: orderId,
        customer: {
          name: name.trim(),
          email: email.trim() || user?.email || "",
          phone: phone.trim(),
          address: isDigitalOnly ? "Instant Digital Delivery" : address.trim(),
          city: isDigitalOnly ? "Online Vault" : city.trim(),
          zoneId: isDigitalOnly ? undefined : zoneId,
        },
        speed,
        paymentMethod,
        paymentStatus: paymentMethod === "direct_momo" ? "pending_verification" : "pending",
        paymentReference: data.reference,
        momoNetwork,
        momoPhone: phone.trim(),
        momoTxId: paymentMethod === "direct_momo" ? momoTxId.trim() : undefined,
      });

      if (!order) {
        setBusy(false);
        return;
      }

      if (data.mode === "live" && data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }

      if (data.mode === "sandbox") {
        setSandboxPrompt({
          orderId: order.id,
          reference: data.reference,
          amountGhs: data.amountGhs ?? totalGhs,
          displayText: data.displayText || "Approve the Mobile Money prompt to unlock your pack.",
        });
        setBusy(false);
        return;
      }

      navigate({ to: "/order/$id", params: { id: order.id } });
    } catch {
      setError("Network error initializing Mobile Money payment.");
    } finally {
      setBusy(false);
    }
  };

  const approveSandboxMomo = async () => {
    if (!sandboxPrompt) return;
    setBusy(true);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: sandboxPrompt.reference, orderId: sandboxPrompt.orderId }),
      });
      const data = (await res.json()) as { ok: boolean };
      if (data.ok) {
        playStamp();
        confirmOrderPayment(sandboxPrompt.orderId, sandboxPrompt.reference);
        navigate({ to: "/order/$id", params: { id: sandboxPrompt.orderId } });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1160px] px-4 py-8">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text="MOMO CHECKOUT" as="h1" size="lg" />
        </div>

        {sandboxPrompt ? (
          <div className="p5-panel mx-auto mt-8 max-w-xl space-y-5 p-8 text-center">
            <span className="inline-flex items-center gap-1.5 border-2 border-white bg-[#e60012] px-3 py-1 font-display text-xs uppercase text-[#ffe600] -skew-x-6">
              <Smartphone className="size-4" /> PAYSTACK MOMO SANDBOX PROMPT
            </span>
            <h2 className="font-display text-2xl uppercase text-white">
              Approve GHS {sandboxPrompt.amountGhs.toFixed(2)} on {momoNetwork} MoMo
            </h2>
            <p className="text-sm text-white/80">{sandboxPrompt.displayText}</p>
            <p className="font-mono text-xs text-[#ffe600]">Reference: {sandboxPrompt.reference}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button disabled={busy} onClick={approveSandboxMomo} className="p5-btn-yellow text-xs">
                ✓ {busy ? "Verifying…" : "Simulate MoMo PIN Approval & Unlock Pack"}
              </button>
              <button
                onClick={() => navigate({ to: "/order/$id", params: { id: sandboxPrompt.orderId } })}
                className="p5-btn-secondary text-xs"
              >
                Leave Unpaid (See Locked Vault)
              </button>
            </div>
          </div>
        ) : !hydrated ? null : cartDetailed.length === 0 ? (
          <div className="p5-panel mt-6 p-10 text-center">
            <p className="font-display text-lg uppercase tracking-wider text-white/80">Your cart is empty.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link
                to="/product/$id"
                params={{ id: "phantom-vfx-editing-pack" }}
                className="p5-btn-yellow text-sm"
              >
                ⚡ Try the Phantom VFX Editing Pack
              </Link>
              <Link to="/c/$category" params={{ category: "digital-packs" }} className="p5-btn-secondary text-sm">
                Browse Digital Packs
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section className="p5-panel space-y-6 p-6">
              {/* 01: Buyer Details */}
              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  01 // Buyer &amp; {isDigitalOnly ? "Instant Digital Delivery" : "Ghana Delivery"}
                </div>

                {isDigitalOnly && (
                  <div className="mt-3 flex items-center gap-2 border border-[#ffe600]/60 bg-[#ffe600]/10 p-3 text-xs text-[#ffe600]">
                    <Zap className="size-4 shrink-0" />
                    <span>
                      <strong>Digital Editing Pack Order:</strong> Zero shipping fees — your private download link unlocks immediately once Mobile Money payment is confirmed!
                    </span>
                  </div>
                )}

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-bold">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Full Name</span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="p5-input mt-1 w-full"
                      placeholder="Castro / Nemo"
                    />
                  </label>
                  <label className="block text-sm font-bold">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Receipt Email</span>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="p5-input mt-1 w-full"
                      placeholder="you@example.com"
                    />
                  </label>

                  {!isDigitalOnly && (
                    <>
                      <label className="block text-sm font-bold sm:col-span-2">
                        <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">
                          Delivery Zone (GPS Proximity Dispatch)
                        </span>
                        <select
                          value={zoneId}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            setZoneId(nextId);
                            const z = DELIVERY_ZONES.find((item) => item.id === nextId);
                            if (z) setCity(z.city);
                          }}
                          className="p5-input mt-1 w-full"
                        >
                          {DELIVERY_ZONES.map((z) => (
                            <option key={z.id} value={z.id} className="bg-[#080808]">
                              {z.label} ({z.city})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-sm font-bold">
                        <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Hostel / Street Address</span>
                        <input
                          required
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="p5-input mt-1 w-full"
                          placeholder="UPSA Hostel / East Legon"
                        />
                      </label>
                      <label className="block text-sm font-bold">
                        <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">City / Region</span>
                        <input
                          required
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="p5-input mt-1 w-full"
                          placeholder="Accra, Greater Accra"
                        />
                      </label>

                      {previewHub && (
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 border-2 border-[#ffe600]/60 bg-[#141016] p-3 text-xs">
                          <div className="flex items-center gap-2">
                            <WarehouseIcon className="size-4 shrink-0 text-[#ffe600]" />
                            <span>
                              <strong className="font-display uppercase text-[#ffe600]">
                                Auto-Assigned Origin Hub:
                              </strong>{" "}
                              <span className="font-bold text-white">{previewHub.warehouse.name}</span>{" "}
                              <span className="font-mono text-white/65">({previewHub.warehouse.code})</span>
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 bg-[#e60012] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                            <MapPin className="size-3" /> {previewHub.distanceKm} km away
                          </span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* 02: Mobile Money Payment */}
              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  02 // Mobile Money Payment (Ghana GHS)
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label
                    className={`cursor-pointer border-2 p-3.5 text-sm transition-all ${
                      paymentMethod === "paystack_momo"
                        ? "border-[#ffe600] bg-[#e60012]/25 shadow-[4px_4px_0_#e60012]"
                        : "border-white/30 bg-[#09080a] hover:border-white"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={paymentMethod === "paystack_momo"}
                        onChange={() => setPaymentMethod("paystack_momo")}
                        className="size-4 accent-[#ffe600]"
                      />
                      <strong className="font-display uppercase text-[#ffe600]">Instant MoMo (Paystack)</strong>
                    </div>
                    <p className="mt-1.5 text-xs text-white/75">
                      Official MoMo PIN prompt · Auto-verified in seconds · Instant pack unlock (1.95% Paystack fee).
                    </p>
                  </label>

                  <label
                    className={`cursor-pointer border-2 p-3.5 text-sm transition-all ${
                      paymentMethod === "direct_momo"
                        ? "border-[#ffe600] bg-[#e60012]/25 shadow-[4px_4px_0_#e60012]"
                        : "border-white/30 bg-[#09080a] hover:border-white"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={paymentMethod === "direct_momo"}
                        onChange={() => setPaymentMethod("direct_momo")}
                        className="size-4 accent-[#ffe600]"
                      />
                      <strong className="font-display uppercase text-[#ffe600]">Direct MoMo Transfer</strong>
                    </div>
                    <p className="mt-1.5 text-xs text-white/75">
                      0% gateway fee · Send via *170# &amp; enter Transaction ID · Pack unlocks once seller confirms.
                    </p>
                  </label>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">MoMo Network</span>
                    <div className="mt-1.5 grid grid-cols-3 gap-2">
                      {(["MTN", "Telecel", "AT"] as const).map((net) => (
                        <button
                          key={net}
                          type="button"
                          onClick={() => setMomoNetwork(net)}
                          className={`border-2 py-2 font-display text-xs uppercase transition-all ${
                            momoNetwork === net
                              ? "border-[#ffe600] bg-[#ffe600] text-black"
                              : "border-white/30 bg-[#09080a] text-white/80 hover:border-white"
                          }`}
                        >
                          {net}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block text-sm font-bold">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">
                      Your {momoNetwork} MoMo Number
                    </span>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="p5-input mt-1 w-full font-mono"
                      placeholder="0241234567"
                    />
                  </label>
                </div>

                {paymentMethod === "direct_momo" && (
                  <div className="mt-4 space-y-3 border-2 border-dashed border-[#ffe600]/60 bg-[#09080a] p-4 text-xs">
                    <p className="text-white/85">
                      Send <strong className="text-[#ffe600]">GHS {totalGhs.toFixed(2)}</strong> to{" "}
                      <strong className="font-mono text-[#ffe600]">{MERCHANT_MOMO_NUMBER}</strong> ({MERCHANT_MOMO_NAME}),
                      then paste your MoMo SMS Transaction ID below:
                    </p>
                    <input
                      required
                      value={momoTxId}
                      onChange={(e) => setMomoTxId(e.target.value)}
                      placeholder="e.g. 48291047281"
                      className="p5-input w-full font-mono"
                    />
                  </div>
                )}
              </div>

              {!isDigitalOnly && (
                <div>
                  <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                    03 // Delivery Speed
                  </div>
                  <div className="mt-3 space-y-3">
                    {(["standard", "express"] as Speed[]).map((s) => (
                      <label
                        key={s}
                        className={`flex cursor-pointer items-center gap-3 border-2 p-3.5 text-sm -skew-x-3 transition-all ${
                          speed === s
                            ? "border-[#ffe600] bg-[#e60012]/25 shadow-[4px_4px_0_#e60012]"
                            : "border-white/35 bg-[#09080a] hover:border-white"
                        }`}
                      >
                        <input type="radio" checked={speed === s} onChange={() => setSpeed(s)} className="size-4 accent-[#ffe600]" />
                        <span className="flex-1 skew-x-3">
                          <strong className="font-display text-base uppercase tracking-wider text-[#ffe600]">
                            {s === "standard" ? "Standard" : "Express"}
                          </strong>
                        </span>
                        <span className="skew-x-3 border border-[#080808] bg-[#ffe600] px-2 py-0.5 font-display text-xs text-[#080808]">
                          {s === "standard" ? "FREE" : "$9.99"}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  Items ({cartDetailed.length})
                </div>
                <div className="mt-3 space-y-2.5">
                  {cartDetailed.map(({ product, qty }) => (
                    <div key={product.id} className="flex items-center gap-3 border border-white/25 bg-[#09080a] p-2.5 text-sm">
                      <img src={product.images[0]} alt="" width={64} height={64} className="size-14 border border-white object-cover" />
                      <div className="flex-1">
                        <p className="line-clamp-2 font-bold">
                          {product.name} × {qty}
                        </p>
                        {(product.isDigital || product.category === "digital-packs") && (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#ffe600]">
                            <Lock className="size-3" /> Digital Pack · Unlocks After Payment
                          </span>
                        )}
                      </div>
                      <span className="font-display text-base text-[#ffe600]">
                        <Money value={product.price * qty} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Right Summary */}
            <aside className="p5-panel h-fit space-y-4 p-6">
              <div className="flex items-center gap-2 font-display text-xs uppercase text-[#ffe600]">
                <ShieldCheck className="size-4" /> Protected Mobile Money Checkout
              </div>
              <div className="space-y-2 border-y border-white/20 py-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/75">Subtotal</span>
                  <span><Money value={cartSubtotal} /></span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/75">Delivery</span>
                  <span>{shipping === 0 ? "FREE" : <Money value={shipping} />}</span>
                </div>
                <div className="flex justify-between pt-2 font-display text-lg">
                  <span>Total (GHS)</span>
                  <span className="text-[#ffe600]">₵{totalGhs.toFixed(2)}</span>
                </div>
              </div>

              {error && <p className="text-xs font-bold text-[#e60012]">{error}</p>}

              <button type="submit" disabled={busy} className="p5-btn-primary w-full py-3 text-sm">
                {busy
                  ? "Connecting to MoMo…"
                  : paymentMethod === "paystack_momo"
                    ? `▶ Pay ₵${totalGhs.toFixed(2)} via ${momoNetwork} MoMo`
                    : `▶ Submit Direct MoMo Receipt (₵${totalGhs.toFixed(2)})`}
              </button>
              <p className="text-center text-[11px] text-white/65">
                Digital editing packs stay locked until Mobile Money payment is verified.
              </p>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
