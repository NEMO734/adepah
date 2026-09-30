import { trackInteraction } from "@/lib/tracking";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Check, ShieldCheck, Truck, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Price, ProductCard, Stars } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { getProduct, products } from "@/data/catalog";
import { useStore } from "@/lib/store";
import { Money } from "@/lib/locale";

export const Route = createFileRoute("/product/$id")({
  loader: ({ params }) => {
    const product = getProduct(params.id);
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Product unavailable — Marketly" }, { name: "robots", content: "noindex" }] };
    const p = loaderData.product;
    return {
      meta: [
        { title: `${p.name} — Marketly` },
        { name: "description", content: p.description.slice(0, 155) },
        { property: "og:title", content: `${p.name} — Marketly` },
        { property: "og:description", content: p.description.slice(0, 155) },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: ProductNotFound,
  component: ProductPage,
});

function ProductNotFound() {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-3 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">We couldn&apos;t find that product</h1>
        <Link to="/" className="mt-4 inline-block text-price hover:underline">
          Back to the homepage
        </Link>
      </main>
    </div>
  );
}

function ProductPage() {
  const { product } = Route.useLoaderData();
  const { addToCart, wishlist, toggleWishlist } = useStore();
  const saved = wishlist.includes(product.id);
  useEffect(() => {
    void trackInteraction(product.category, "view");
  }, [product.id]);
  const navigate = useNavigate();
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const related = products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 5);
  const deliveryDate = new Date(Date.now() + 2 * 86400000).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1500px] px-3 py-5">
        <nav className="text-xs text-muted-foreground">
          <Link to="/" className="hover:underline">
            Home
          </Link>{" "}
          ›{" "}
          <Link to="/c/$category" params={{ category: product.category }} className="hover:underline">
            {product.category}
          </Link>{" "}
          › <span className="text-foreground">{product.brand}</span>
        </nav>

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_300px]">
          <div>
            <div className="overflow-hidden rounded-md bg-card p-3 shadow-sm">
              <img
                src={product.images[active]}
                alt={product.name}
                width={1024}
                height={1024}
                className="aspect-square w-full rounded object-contain"
              />
            </div>
            {product.images.length > 1 && (
              <div className="mt-3 flex gap-2">
                {product.images.map((img, i) => (
                  <button
                    key={img}
                    onClick={() => setActive(i)}
                    aria-label={`View image ${i + 1}`}
                    className={`size-16 overflow-hidden rounded border-2 ${
                      i === active ? "border-accent" : "border-border"
                    }`}
                  >
                    <img src={img} alt="" loading="lazy" width={128} height={128} className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold leading-snug">{product.name}</h1>
            <p className="mt-1 text-sm text-price">by {product.brand}</p>
            <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <Stars rating={product.rating} />
              <span>
                {product.rating} · {product.reviews.toLocaleString()} ratings
              </span>
            </div>
            <hr className="my-4 border-border" />
            <div className="flex items-baseline gap-3">
              {product.was ? (
                <span className="rounded bg-deal px-2 py-0.5 text-xs font-bold text-primary-foreground">
                  -{Math.round((1 - product.price / product.was) * 100)}%
                </span>
              ) : null}
              <Price value={product.price} />
              {product.was ? (
                <span className="text-sm text-muted-foreground">
                  List: <span className="line-through"><Money value={product.was} /></span>
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              {product.prime ? "FREE delivery" : <>Delivery from <Money value={4.99} /></>} <strong>{deliveryDate}</strong>
            </p>

            <h2 className="mt-5 font-display text-base font-bold">About this item</h2>
            <ul className="mt-2 space-y-1.5 text-sm">
              {product.bullets.map((b) => (
                <li key={b} className="flex gap-2">
                  <Check className="mt-0.5 size-4 shrink-0 text-price" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">{product.description}</p>
          </div>

          <aside className="h-fit rounded-md border border-border bg-card p-4 shadow-sm">
            <Price value={product.price} />
            <p className="mt-2 text-sm">
              {product.prime ? "FREE delivery " : "Delivery "}
              <strong>{deliveryDate}</strong>
            </p>
            <p className="mt-2 text-sm font-semibold text-price">
              {product.stock > 0 ? `In stock — ${product.stock} left` : "Currently unavailable"}
            </p>
            <label className="mt-3 block text-sm">
              Qty:{" "}
              <select
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="rounded border border-border bg-background px-2 py-1"
              >
                {Array.from({ length: Math.min(10, Math.max(1, product.stock)) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                addToCart(product.id, qty);
                setAdded(true);
              }}
              disabled={product.stock === 0}
              className="mt-3 w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-50"
            >
              {added ? "Added to cart ✓" : "Add to cart"}
            </button>
            <button
              onClick={() => {
                addToCart(product.id, qty);
                navigate({ to: "/checkout" });
              }}
              disabled={product.stock === 0}
              className="mt-2 w-full rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              Buy now
            </button>
            <button
              onClick={() => toggleWishlist(product.id)}
              className="mt-2 w-full rounded-full border border-border px-4 py-2 text-sm font-semibold"
            >
              {saved ? "Saved to wishlist ✓" : "Add to wishlist"}
            </button>
            {added && (
              <Link to="/cart" className="mt-3 block text-center text-sm text-price hover:underline">
                Go to cart
              </Link>
            )}
            <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
              <li className="flex items-center gap-2">
                <Truck className="size-4" /> Ships from Marketly
              </li>
              <li className="flex items-center gap-2">
                <Undo2 className="size-4" /> 30-day returns
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4" /> 2-year limited warranty
              </li>
            </ul>
          </aside>
        </div>

        {product.reviewList && product.reviewList.length > 0 && (
          <section className="mt-8 rounded-md bg-card p-5 shadow-sm">
            <h2 className="font-display text-xl font-bold">Customer reviews</h2>
            <div className="mt-4 grid gap-5 md:grid-cols-3">
              {product.reviewList.map((r) => (
                <article key={r.title}>
                  <Stars rating={r.rating} />
                  <h3 className="mt-1 text-sm font-semibold">{r.title}</h3>
                  <p className="text-xs text-muted-foreground">
                    {r.author} · {r.date}
                  </p>
                  <p className="mt-1 text-sm">{r.body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="mt-6 rounded-md bg-card p-5 shadow-sm">
            <h2 className="font-display text-xl font-bold">More in this category</h2>
            <div className="mt-4 grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-5">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
