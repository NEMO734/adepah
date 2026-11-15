import { createFileRoute } from "@tanstack/react-router";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { searchProducts } from "@/data/catalog";

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Search results — Adepah" },
      { name: "description", content: "Search millions of Adepah products with fast free delivery." },
      { property: "og:title", content: "Search results — Adepah" },
      { property: "og:description", content: "Find products across every Adepah department." },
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1540px] px-4 py-8">
        <div className="p5-panel mb-6 p-5">
          <RansomText
            text={q ? `RESULTS FOR "${q}"` : "ALL PRODUCTS"}
            as="h1"
            size="md"
          />
          <p className="mt-2 font-display text-xs uppercase tracking-widest text-[#ffe600]">
            ★ {results.length} results found
          </p>
        </div>

        {results.length === 0 ? (
          <div className="p5-panel p-10 text-center">
            <p className="font-display text-lg uppercase tracking-wider text-white">
              No matches. Try &ldquo;monitor&rdquo;, &ldquo;mug&rdquo; or &ldquo;headphones&rdquo;.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-5 md:grid-cols-3 xl:grid-cols-5">
            {results.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
