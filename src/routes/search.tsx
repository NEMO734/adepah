import { createFileRoute } from "@tanstack/react-router";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { searchProducts } from "@/data/catalog";

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Search results — Marketly" },
      { name: "description", content: "Search millions of Marketly products with fast free delivery." },
      { property: "og:title", content: "Search results — Marketly" },
      { property: "og:description", content: "Find products across every Marketly department." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q } = Route.useSearch();
  const results = searchProducts(q);

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1500px] px-3 py-6">
        <h1 className="font-display text-xl font-bold">
          {q ? <>Results for &ldquo;{q}&rdquo;</> : "All products"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{results.length} results</p>
        {results.length === 0 ? (
          <p className="mt-10 text-sm text-muted-foreground">
            No matches. Try &ldquo;monitor&rdquo;, &ldquo;mug&rdquo; or &ldquo;headphones&rdquo;.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-5 rounded-md bg-card p-5 shadow-sm md:grid-cols-3 xl:grid-cols-5">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
