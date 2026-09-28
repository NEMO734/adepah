import { createFileRoute, Link } from "@tanstack/react-router";
import { Money } from "@/lib/locale";
import { useState } from "react";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { categories, categoryTitle, productsByCategory } from "@/data/catalog";

export const Route = createFileRoute("/c/$category")({
  head: ({ params }) => {
    const title = params.category === "deals" ? "Today's deals" : categoryTitle(params.category);
    return {
      meta: [
        { title: `${title} — Marketly` },
        { name: "description", content: `Browse ${title.toLowerCase()} on Marketly with fast delivery.` },
        { property: "og:title", content: `${title} — Marketly` },
        { property: "og:description", content: `Browse ${title.toLowerCase()} on Marketly.` },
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
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1500px] gap-6 px-3 py-6 md:flex">
        <aside className="mb-6 w-full shrink-0 md:mb-0 md:w-56">
          <h2 className="font-display text-sm font-bold">Department</h2>
          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link
                  to="/c/$category"
                  params={{ category: c.slug }}
                  className={c.slug === category ? "font-semibold text-price" : "hover:text-price"}
                >
                  {c.title}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-5 font-display text-sm font-bold">Filters</h2>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={dealsOnly} onChange={(e) => setDealsOnly(e.target.checked)} />
            On sale only
          </label>
          <label className="mt-3 block text-sm">
            Max price: <Money value={maxPrice} />
            <input
              type="range"
              min={20}
              max={1000}
              step={10}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="mt-1 w-full accent-accent"
            />
          </label>
        </aside>

        <section className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <label className="text-sm text-muted-foreground">
              Sort by{" "}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="rounded border border-border bg-card px-2 py-1 text-foreground"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="rating">Average rating</option>
              </select>
            </label>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{list.length} results</p>

          {list.length === 0 ? (
            <p className="mt-10 text-sm text-muted-foreground">
              Nothing matches those filters. Try raising the max price.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-5 rounded-md bg-card p-5 shadow-sm md:grid-cols-3 xl:grid-cols-4">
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
