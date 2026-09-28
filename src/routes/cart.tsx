import { createFileRoute, Link } from "@tanstack/react-router";

import { StoreHeader } from "@/components/StoreHeader";
import { Money } from "@/lib/locale";
import { useStore } from "@/lib/store";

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
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1200px] px-3 py-6">
        <h1 className="font-display text-2xl font-bold">Shopping cart</h1>

        {!hydrated ? null : cartDetailed.length === 0 ? (
          <div className="mt-6 rounded-md bg-card p-8 text-center shadow-sm">
            <p className="text-sm text-muted-foreground">Your cart is empty.</p>
            <Link
              to="/c/$category"
              params={{ category: "monitors" }}
              className="mt-4 inline-block rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground"
            >
              Browse monitors
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section className="rounded-md bg-card p-5 shadow-sm">
              {cartDetailed.map(({ product, qty }) => (
                <article key={product.id} className="flex gap-4 border-b border-border py-4 last:border-0">
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    loading="lazy"
                    width={1024}
                    height={1024}
                    className="size-24 shrink-0 rounded bg-secondary object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/product/$id"
                      params={{ id: product.id }}
                      className="line-clamp-2 text-sm font-medium hover:text-price"
                    >
                      {product.name}
                    </Link>
                    <p className="mt-1 text-xs text-price">In stock</p>
                    <div className="mt-2 flex items-center gap-3 text-sm">
                      <label>
                        Qty:{" "}
                        <select
                          value={qty}
                          onChange={(e) => setQty(product.id, Number(e.target.value))}
                          className="rounded border border-border bg-background px-2 py-1"
                        >
                          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        onClick={() => removeFromCart(product.id)}
                        className="text-price hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                  <div className="font-display text-lg font-bold"><Money value={product.price * qty} /></div>
                </article>
              ))}
            </section>

            <aside className="h-fit rounded-md bg-card p-5 shadow-sm">
              <p className="text-sm">
                Subtotal ({cartDetailed.reduce((n, l) => n + l.qty, 0)} items):{" "}
                <strong className="font-display text-lg"><Money value={cartSubtotal} /></strong>
              </p>
              <Link
                to="/checkout"
                className="mt-4 block rounded-full bg-accent px-4 py-2 text-center text-sm font-semibold text-accent-foreground"
              >
                Proceed to checkout
              </Link>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
