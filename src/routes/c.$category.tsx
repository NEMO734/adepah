import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { categories, categoryTitle, productsByCategory } from "@/data/catalog";
import { Money } from "@/lib/locale";

export const Route = createFileRoute("/c/$category")({
  head: ({ params }) => {
    const title = params.category === "deals" ? "Today's deals" : categoryTitle(params.category);
    return {
      meta: [
        { title: `${title} — Adepah` },
        { name: "description", content: `Browse ${title.toLowerCase()} on Adepah with fast delivery.` },
        { property: "og:title", content: `${title} — Adepah` },
        { property: "og:description", content: `Browse ${title.toLowerCase()} on Adepah.` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: CategoryPage,
});

type Sort = "featured" | "price-asc" | "price-desc" | "rating";

function CategoryPage() {
  const { category } = Route.useParams();
  const [sort, setSort] = useState<Sort>("featured");
  const [dealsOnly, setDealsOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(1000);

  const title = category === "deals" ? "Today's deals" : categoryTitle(category);
  let list = productsByCategory(category).filter((p) => p.price <= maxPrice);
  if (dealsOnly) list = list.filter((p) => p.was);
  list = [...list].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "rating") return b.rating - a.rating;
    return 0;
  });

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1540px] gap-8 px-4 py-8 md:flex">
        {/* Tactical P5 Filter Blade Sidebar */}
        <aside className="mb-6 w-full shrink-0 md:mb-0 md:w-64">
          <div className="p5-panel p-5">
            <div className="flex items-center gap-2 border-b-2 border-[#e60012] pb-2">
              <P5Star className="size-4" />
              <h2 className="font-display text-base uppercase tracking-wider text-[#ffe600]">
                Department
              </h2>
            </div>

            <ul className="mt-3 space-y-1.5 text-sm">
              <li>
                <Link
                  to="/c/$category"
                  params={{ category: "deals" }}
                  className={`flex items-center gap-2 px-2.5 py-1 font-display uppercase tracking-wider -skew-x-6 transition-all ${
                    category === "deals"
                      ? "bg-[#e60012] text-[#ffe600] border-2 border-white shadow-[3px_3px_0_#000]"
                      : "text-white/80 hover:bg-white/10 hover:text-[#ffe600]"
                  }`}
                >
                  <span className="skew-x-6">▶ Today&apos;s Deals</span>
                </Link>
              </li>
              {categories.map((c) => {
                const active = c.slug === category;
                return (
                  <li key={c.slug}>
                    <Link
                      to="/c/$category"
                      params={{ category: c.slug }}
                      className={`flex items-center gap-2 px-2.5 py-1 font-display uppercase tracking-wider -skew-x-6 transition-all ${
                        active
                          ? "bg-[#e60012] text-[#ffe600] border-2 border-white shadow-[3px_3px_0_#000]"
                          : "text-white/80 hover:bg-white/10 hover:text-[#ffe600]"
                      }`}
                    >
                      <span className="skew-x-6">
                        {active ? "▶ " : ""}
                        {c.title}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-6 flex items-center gap-2 border-b-2 border-[#e60012] pb-2">
              <P5Star className="size-4" />
              <h2 className="font-display text-base uppercase tracking-wider text-[#ffe600]">
                Filters
              </h2>
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2.5 border-2 border-white/40 bg-[#080808] px-3 py-2 text-sm font-bold hover:border-[#ffe600]">
              <input
                type="checkbox"
                checked={dealsOnly}
                onChange={(e) => setDealsOnly(e.target.checked)}
                className="size-4 accent-[#e60012]"
              />
              <span>On sale only</span>
            </label>

            <label className="mt-4 block text-sm font-bold">
              <div className="flex items-center justify-between">
                <span className="font-display uppercase tracking-wider text-white/80">Max price:</span>
                <span className="bg-[#ffe600] px-2 py-0.5 font-display text-sm text-[#080808] -skew-x-6">
                  <Money value={maxPrice} />
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={1000}
                step={10}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="mt-3 w-full cursor-pointer accent-[#e60012]"
              />
            </label>
          </div>
        </aside>

        {/* Main Category Listing Panel */}
        <section className="min-w-0 flex-1">
          <div className="p5-panel mb-6 flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <RansomText text={title} as="h1" size="md" />
              <p className="mt-2 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                ★ {list.length} target(s) located
              </p>
            </div>

            <label className="flex items-center gap-2 font-display text-xs uppercase tracking-wider text-white">
              <span>Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="p5-input py-1.5 text-xs font-bold"
              >
                <option value="featured" className="bg-[#080808]">Featured</option>
                <option value="price-asc" className="bg-[#080808]">Price: low to high</option>
                <option value="price-desc" className="bg-[#080808]">Price: high to low</option>
                <option value="rating" className="bg-[#080808]">Average rating</option>
              </select>
            </label>
          </div>

          {list.length === 0 ? (
            <div className="p5-panel p-10 text-center">
              <p className="font-display text-lg uppercase tracking-wider text-[#ffe600]">
                Nothing matches those filters. Try raising the max price.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {list.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
