import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { Money } from "@/lib/locale";
import { useStore, type Speed } from "@/lib/store";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Marketly" },
      { name: "description", content: "Enter your delivery details and place your Marketly order." },
      { property: "og:title", content: "Checkout — Marketly" },
      { property: "og:description", content: "Place your Marketly order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { cartDetailed, cartSubtotal, placeOrder, hydrated } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [speed, setSpeed] = useState<Speed>("standard");
  const shipping = speed === "express" ? 9.99 : 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    playStamp();
    const order = placeOrder({ customer: { name, address, city }, speed });
    if (order) navigate({ to: "/order/$id", params: { id: order.id } });
  };

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1160px] px-4 py-8">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text="CHECKOUT" as="h1" size="lg" />
        </div>

        {!hydrated ? null : cartDetailed.length === 0 ? (
          <div className="p5-panel mt-6 p-10 text-center">
            <p className="font-display text-lg uppercase tracking-wider text-white/80">
              Your cart is empty.
            </p>
            <Link
              to="/product/$id"
              params={{ id: "lumen-27-qhd-monitor" }}
              className="p5-btn-yellow mt-5 text-sm"
            >
              ▶ Try the 27&quot; monitor
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_350px]">
            <section className="p5-panel space-y-6 p-6">
              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  01 // Delivery address
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-bold sm:col-span-2">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Full name</span>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="p5-input mt-1 w-full"
                      placeholder="Ren Amamiya"
                    />
                  </label>
                  <label className="block text-sm font-bold">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Street address</span>
                    <input
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="p5-input mt-1 w-full"
                      placeholder="Yongen-Jaya Backstreets"
                    />
                  </label>
                  <label className="block text-sm font-bold">
                    <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">City</span>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="p5-input mt-1 w-full"
                      placeholder="Tokyo"
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  02 // Delivery speed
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
                      <input
                        type="radio"
                        checked={speed === s}
                        onChange={() => setSpeed(s)}
                        className="size-4 accent-[#ffe600]"
                      />
                      <span className="flex-1 skew-x-3">
                        <strong className="font-display text-base uppercase tracking-wider text-[#ffe600]">
                          {s === "standard" ? "Standard" : "Express"}
                        </strong>{" "}
                        — demo delivers in {s === "standard" ? "~2.5 min" : "~70 sec"}
                      </span>
                      <span className="skew-x-3 border border-[#080808] bg-[#ffe600] px-2 py-0.5 font-display text-xs text-[#080808]">
                        {s === "standard" ? "FREE" : "$9.99"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <div className="inline-block border-2 border-white bg-[#e60012] px-3 py-0.5 font-display text-sm uppercase tracking-wider text-[#ffe600] -skew-x-6">
                  03 // Items
                </div>
                <div className="mt-3 space-y-2.5">
                  {cartDetailed.map(({ product, qty }) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 border border-white/25 bg-[#09080a] p-2.5 text-sm"
                    >
                      <img
                        src={product.images[0]}
                        alt=""
                        width={64}
                        height={64}
                        className="size-14 border border-white object-cover"
                      />
                      <span className="flex-1 line-clamp-2 font-bold">
                        {product.name} × {qty}
                      </span>
                      <span className="font-display text-base text-[#ffe600]">
                        <Money value={product.price * qty} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <aside className="p5-panel h-fit space-y-4 p-6 text-sm">
              <div className="border-b-2 border-white/25 pb-2 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                ★ CALLING CARD CONFIRMATION
              </div>
              <button type="submit" className="p5-btn-yellow w-full text-base">
                ★ Place your order
              </button>
              <p className="text-xs text-white/65">
                Demo only — no payment is taken.
              </p>
              <div className="space-y-2 border-t border-white/20 pt-3">
                <div className="flex justify-between">
                  <span>Items</span>
                  <span className="font-bold"><Money value={cartSubtotal} /></span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="font-bold"><Money value={shipping} /></span>
                </div>
                <div className="flex items-baseline justify-between border-t-2 border-white pt-3 font-display text-xl text-[#ffe600]">
                  <span>Total</span>
                  <span className="border-2 border-[#080808] bg-[#ffe600] px-2.5 py-0.5 text-[#080808] -skew-x-6">
                    <Money value={cartSubtotal + shipping} />
                  </span>
                </div>
              </div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
