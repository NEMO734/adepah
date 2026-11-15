import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { Money } from "@/lib/locale";
import { useStore } from "@/lib/store";
import { playCancel } from "@/lib/p5-sfx";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — Marketly" },
      { name: "description", content: "Review the items in your Marketly cart before checkout." },
      { property: "og:title", content: "Your cart — Marketly" },
      { property: "og:description", content: "Review your Marketly cart." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { cartDetailed, cartSubtotal, setQty, removeFromCart, hydrated } = useStore();

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1260px] px-4 py-8">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text="SHOPPING CART" as="h1" size="lg" />
        </div>

        {!hydrated ? null : cartDetailed.length === 0 ? (
          <div className="p5-panel mt-6 p-10 text-center">
            <p className="font-display text-lg uppercase tracking-wider text-white/80">
              Your cart is empty.
            </p>
            <Link
              to="/c/$category"
              params={{ category: "monitors" }}
              className="p5-btn-yellow mt-5 text-sm"
            >
              ▶ Browse monitors
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="space-y-4">
              {cartDetailed.map(({ product, qty }, idx) => (
                <article
                  key={product.id}
                  className={`p5-panel flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap ${
                    idx % 2 === 0 ? "-rotate-[0.3deg]" : "rotate-[0.3deg]"
                  }`}
                >
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="size-24 shrink-0 border-2 border-white bg-[#181418] object-cover -skew-x-3"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/product/$id"
                      params={{ id: product.id }}
                      className="line-clamp-2 font-display text-lg uppercase tracking-wide text-white hover:text-[#ffe600]"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-1 inline-block bg-[#e60012] px-2 py-0.5 font-display text-[10px] uppercase tracking-widest text-[#ffe600] -skew-x-6">
                      ★ In stock
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
                      <label className="flex items-center gap-2 font-display text-xs uppercase tracking-wider">
                        <span>Qty:</span>
                        <select
                          value={qty}
                          onChange={(e) => setQty(product.id, Number(e.target.value))}
                          className="p5-input py-1 text-xs font-bold"
                        >
                          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n} className="bg-[#080808]">
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        onClick={() => {
                          playCancel();
                          removeFromCart(product.id);
                        }}
                        className="inline-flex items-center gap-1 border border-white/40 bg-[#080808] px-2.5 py-1 font-display text-xs uppercase tracking-wider text-[#e60012] hover:border-[#e60012] hover:bg-[#e60012] hover:text-white"
                      >
                        <Trash2 className="size-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                  <div className="border-2 border-[#080808] bg-[#ffe600] px-3 py-1 font-display text-xl text-[#080808] -skew-x-6 shadow-[3px_3px_0_#e60012]">
                    <Money value={product.price * qty} />
                  </div>
                </article>
              ))}
            </section>

            <aside className="p5-panel h-fit p-6">
              <div className="border-b-2 border-white/25 pb-3 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                ★ CARGO MANIFEST SUMMARY
              </div>
              <p className="mt-4 flex items-baseline justify-between text-sm">
                <span className="font-bold">
                  Subtotal ({cartDetailed.reduce((n, l) => n + l.qty, 0)} items):
                </span>
                <strong className="border-2 border-[#080808] bg-[#ffe600] px-2.5 py-0.5 font-display text-xl text-[#080808] -skew-x-6">
                  <Money value={cartSubtotal} />
                </strong>
              </p>
              <Link
                to="/checkout"
                className="p5-btn-primary mt-6 w-full text-sm"
              >
                ▶ Proceed to checkout
              </Link>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
