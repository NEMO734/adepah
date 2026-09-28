import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { Money } from "@/lib/locale";
import { useStore, type Speed } from "@/lib/store";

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
    const order = placeOrder({ customer: { name, address, city }, speed });
    if (order) navigate({ to: "/order/$id", params: { id: order.id } });
  };

  const input = "mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm";

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1100px] px-3 py-6">
        <h1 className="font-display text-2xl font-bold">Checkout</h1>
        {!hydrated ? null : cartDetailed.length === 0 ? (
          <div className="mt-6 rounded-md bg-card p-8 text-center shadow-sm">
            <p className="text-sm text-muted-foreground">Your cart is empty.</p>
            <Link to="/product/$id" params={{ id: "lumen-27-qhd-monitor" }} className="mt-4 inline-block text-price hover:underline">
              Try the 27" monitor
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="space-y-5 rounded-md bg-card p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold">1. Delivery address</h2>
              <label className="block text-sm">Full name<input required value={name} onChange={(e) => setName(e.target.value)} className={input} /></label>
              <label className="block text-sm">Street address<input required value={address} onChange={(e) => setAddress(e.target.value)} className={input} /></label>
              <label className="block text-sm">City<input required value={city} onChange={(e) => setCity(e.target.value)} className={input} /></label>
              <h2 className="font-display text-lg font-bold">2. Delivery speed</h2>
              {(["standard", "express"] as Speed[]).map((s) => (
                <label key={s} className={`flex cursor-pointer items-center gap-3 rounded border p-3 text-sm ${speed === s ? "border-accent" : "border-border"}`}>
                  <input type="radio" checked={speed === s} onChange={() => setSpeed(s)} />
                  <span className="flex-1">
                    <strong>{s === "standard" ? "Standard" : "Express"}</strong> — demo delivers in {s === "standard" ? "~2.5 min" : "~70 sec"}
                  </span>
                  <span>{s === "standard" ? "FREE" : "$9.99"}</span>
                </label>
              ))}
              <h2 className="font-display text-lg font-bold">3. Items</h2>
              {cartDetailed.map(({ product, qty }) => (
                <div key={product.id} className="flex items-center gap-3 text-sm">
                  <img src={product.images[0]} alt="" width={64} height={64} className="size-14 rounded object-cover" />
                  <span className="flex-1 line-clamp-2">{product.name} × {qty}</span>
                  <span><Money value={product.price * qty} /></span>
                </div>
              ))}
            </section>
            <aside className="h-fit space-y-2 rounded-md bg-card p-5 text-sm shadow-sm">
              <button type="submit" className="w-full rounded-full bg-accent px-4 py-2 font-semibold text-accent-foreground">Place your order</button>
              <p className="text-xs text-muted-foreground">Demo only — no payment is taken.</p>
              <div className="flex justify-between"><span>Items</span><span><Money value={cartSubtotal} /></span></div>
              <div className="flex justify-between"><span>Delivery</span><span><Money value={shipping} /></span></div>
              <div className="flex justify-between border-t border-border pt-2 font-display text-lg font-bold text-price"><span>Total</span><span><Money value={cartSubtotal + shipping} /></span></div>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
