import { trackInteraction } from "@/lib/tracking";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { ShieldCheck, Truck, Undo2, Heart } from "lucide-react";
import { useEffect, useState } from "react";

import { Price, ProductCard, Stars } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Stamp, P5Star } from "@/components/p5/P5StarBurst";
import { getProduct, products } from "@/data/catalog";
import { useStore } from "@/lib/store";
import { Money } from "@/lib/locale";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/product/$id")({
  loader: ({ params }) => {
    const product = getProduct(params.id);
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "Product unavailable — Adepah" }, { name: "robots", content: "noindex" }] };
    const p = loaderData.product;
    return {
      meta: [
        { title: `${p.name} — Adepah` },
        { name: "description", content: p.description.slice(0, 155) },
        { property: "og:title", content: `${p.name} — Adepah` },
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="p5-panel p-8">
          <div className="flex justify-center">
            <RansomText text="PRODUCT NOT FOUND" size="md" />
          </div>
          <Link to="/" className="p5-btn-primary mt-6">
            ▶ Back to the homepage
          </Link>
        </div>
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1540px] px-4 py-6">
        {/* Tactical Breadcrumb Trail */}
        <nav className="inline-flex items-center gap-2 border-2 border-white bg-[#0d0b0e] px-3 py-1 font-display text-xs uppercase tracking-wider -skew-x-6 shadow-[3px_3px_0_#e60012]">
          <Link to="/" className="skew-x-6 text-white hover:text-[#ffe600]">
            Home
          </Link>
          <span className="skew-x-6 text-[#e60012]">▶</span>
          <Link
            to="/c/$category"
            params={{ category: product.category }}
            className="skew-x-6 text-white hover:text-[#ffe600]"
          >
            {product.category}
          </Link>
          <span className="skew-x-6 text-[#e60012]">▶</span>
          <span className="skew-x-6 text-[#ffe600]">{product.brand}</span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_340px]">
          {/* Left Column: Jagged Inspection Frame (Iwai's Untouchable Style) */}
          <div>
            <div className="p5-panel group relative p-4 pt-6">
              <div className="absolute -top-3 left-3 z-20">
                <P5BurstBadge variant="black">
                  ITEM // {product.id.slice(0, 10).toUpperCase()}
                </P5BurstBadge>
              </div>
              <div className="p5-img-frame relative overflow-hidden">
                <img
                  src={product.images[active]}
                  alt={product.name}
                  width={1024}
                  height={1024}
                  className="aspect-square w-full object-contain transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            </div>

            {product.images.length > 1 && (
              <div className="mt-4 flex flex-wrap gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={img}
                    onClick={() => setActive(i)}
                    aria-label={`View image ${i + 1}`}
                    className={`size-20 overflow-hidden border-2 -skew-x-6 transition-transform ${
                      i === active
                        ? "border-[#ffe600] scale-105 shadow-[4px_4px_0_#e60012]"
                        : "border-white/50 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" loading="lazy" width={128} height={128} className="size-full skew-x-6 object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Center Column: Specs & Details */}
          <div className="p5-panel p-6">
            <div className="inline-block border-2 border-white bg-[#e60012] px-2.5 py-0.5 font-display text-xs uppercase tracking-widest text-[#ffe600] -rotate-2">
              by {product.brand}
            </div>
            <h1 className="mt-3 font-display text-3xl uppercase tracking-wide text-white leading-tight sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-b-2 border-white/25 pb-4 text-sm">
              <Stars rating={product.rating} />
              <span className="font-mono font-bold text-[#ffe600]">
                {product.rating} · {product.reviews.toLocaleString()} ratings
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              {product.was ? (
                <P5BurstBadge variant="crimson">
                  -{Math.round((1 - product.price / product.was) * 100)}% OFF
                </P5BurstBadge>
              ) : null}
              <Price value={product.price} />
              {product.was ? (
                <span className="font-mono text-sm text-white/60">
                  List: <span className="line-through"><Money value={product.was} /></span>
                </span>
              ) : null}
            </div>

            <p className="mt-3 text-sm text-white/80">
              {product.prime ? (
                <span className="mr-2 inline-block bg-[#ffe600] px-2 py-0.5 font-display text-xs uppercase text-[#080808] -skew-x-6">
                  FREE DELIVERY
                </span>
              ) : (
                <>Delivery from <Money value={4.99} /> </>
              )}
              <strong className="text-[#ffe600]">{deliveryDate}</strong>
            </p>

            <div className="mt-6 flex items-center gap-2">
              <P5Star className="size-5" />
              <h2 className="font-display text-lg uppercase tracking-wider text-[#ffe600]">
                About this item
              </h2>
            </div>

            <ul className="mt-3 space-y-2.5 text-sm">
              {product.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <span className="mt-0.5 font-display text-[#e60012]">★</span>
                  <span className="font-medium text-white/90">{b}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 border-l-4 border-[#e60012] bg-[#09080a] p-3 text-sm text-white/80">
              {product.description}
            </p>
          </div>

          {/* Right Column: Requisition Command Box + Stamp Slam */}
          <aside className="p5-panel relative h-fit p-6">
            {added && (
              <div className="absolute -top-5 -right-3 z-30">
                <P5Stamp label="TAKE YOUR HEART" sub="ADDED TO CART ✓" />
              </div>
            )}

            <div className="border-b-2 border-white/25 pb-3">
              <span className="block font-display text-xs uppercase tracking-widest text-white/70">
                REQUISITION PRICE
              </span>
              <div className="mt-1">
                <Price value={product.price} />
              </div>
            </div>

            <p className="mt-3 text-sm">
              {product.prime ? "FREE delivery " : "Delivery "}
              <strong className="text-[#ffe600]">{deliveryDate}</strong>
            </p>

            <p className="mt-2 inline-block border border-[#ffe600] bg-[#080808] px-2.5 py-0.5 font-display text-xs uppercase tracking-wider text-[#ffe600]">
              {product.stock > 0 ? `★ In stock — ${product.stock} left` : "✕ Currently unavailable"}
            </p>

            <label className="mt-4 flex items-center justify-between font-display text-xs uppercase tracking-wider">
              <span>Quantity:</span>
              <select
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="p5-input w-24 py-1 text-center font-bold"
              >
                {Array.from({ length: Math.min(10, Math.max(1, product.stock)) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n} className="bg-[#080808]">
                    {n}
                  </option>
                ))}
              </select>
            </label>

            <div className="mt-5 space-y-3">
              <button
                onClick={() => {
                  addToCart(product.id, qty);
                  setAdded(true);
                  playStamp();
                }}
                disabled={product.stock === 0}
                className="p5-btn-yellow w-full text-sm disabled:opacity-50"
              >
                ▶ {added ? "Added to cart ✓" : "Add to cart"}
              </button>

              <button
                onClick={() => {
                  addToCart(product.id, qty);
                  playStamp();
                  navigate({ to: "/checkout" });
                }}
                disabled={product.stock === 0}
                className="p5-btn-primary w-full text-sm disabled:opacity-50"
              >
                ★ Buy now
              </button>

              <button
                onClick={() => toggleWishlist(product.id)}
                className="p5-btn-secondary w-full text-xs"
              >
                <Heart className={`size-4 ${saved ? "fill-[#e60012] text-[#e60012]" : ""}`} />
                {saved ? "Saved to wishlist ✓" : "Add to wishlist"}
              </button>
            </div>

            {added && (
              <Link
                to="/cart"
                className="mt-4 block border-2 border-white bg-[#e60012] py-1.5 text-center font-display text-xs uppercase tracking-widest text-[#ffe600] hover:bg-white hover:text-[#080808]"
              >
                ▶ Proceed to Cart
              </Link>
            )}

            <ul className="mt-5 space-y-2 border-t-2 border-white/20 pt-4 text-xs text-white/75">
              <li className="flex items-center gap-2">
                <Truck className="size-4 text-[#ffe600]" /> Ships from Adepah
              </li>
              <li className="flex items-center gap-2">
                <Undo2 className="size-4 text-[#ffe600]" /> 30-day returns
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-[#ffe600]" /> 2-year limited warranty
              </li>
            </ul>
          </aside>
        </div>

        {/* Customer Reviews Styled as Persona 5 IM / SNS Chat Speech Bubbles */}
        {product.reviewList && product.reviewList.length > 0 && (
          <section className="p5-panel mt-10 p-6">
            <div className="flex items-center gap-3 border-b-2 border-white/25 pb-4">
              <P5Star className="size-6" spin />
              <RansomText text="CUSTOMER REVIEWS" size="md" />
            </div>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {product.reviewList.map((r, idx) => (
                <article
                  key={r.title}
                  className={`relative border-3 border-white p-5 ${
                    idx % 2 === 0
                      ? "bg-[#09080b] -rotate-1 shadow-[6px_6px_0_#e60012]"
                      : "bg-[#171318] rotate-1 shadow-[6px_6px_0_#ffe600]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Stars rating={r.rating} />
                    <span className="bg-[#e60012] px-2 py-0.5 font-display text-[10px] uppercase tracking-widest text-white -skew-x-6">
                      CONFIDANT LOG
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base uppercase tracking-wider text-[#ffe600]">
                    “{r.title}”
                  </h3>
                  <p className="text-xs font-semibold text-white/60">
                    {r.author} · {r.date}
                  </p>
                  <p className="mt-2 text-sm text-white/90">{r.body}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {related.length > 0 && (
          <section className="p5-panel mt-10 p-3.5 sm:p-6">
            <div className="flex items-center gap-2 sm:gap-3 border-b-2 border-white/25 pb-4">
              <P5Star className="size-5 sm:size-6" />
              <RansomText text="MORE IN THIS CATEGORY" size="md" />
            </div>
            <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-5 md:grid-cols-3 xl:grid-cols-5">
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
