import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { products } from "@/data/catalog";
import { useLocale } from "@/lib/locale";
import { useAuth } from "@/lib/auth";
import { buildFeed, type FeedItem } from "@/lib/recommend";
import { fetchCategoryScores, SCORES_EVENT } from "@/lib/tracking";
import { useEffect, useState } from "react";

import hero from "@/assets/hero.jpg";
import catElectronics from "@/assets/cat-electronics.jpg";
import catHome from "@/assets/cat-home.jpg";
import catFashion from "@/assets/cat-fashion.jpg";
import catKitchen from "@/assets/cat-kitchen.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Marketly — Everyday deals on millions of products" },
      {
        name: "description",
        content:
          "Shop electronics, home, fashion and kitchen essentials with fast free delivery and daily deals on Marketly.",
      },
      { property: "og:title", content: "Marketly — Everyday deals on millions of products" },
      {
        property: "og:description",
        content: "Fast free delivery, daily deals and millions of products across every category.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const cards = [
  { title: "Electronics & tech", img: catElectronics, link: "Shop all tech", slug: "electronics" },
  { title: "Cozy home picks", img: catHome, link: "Discover home", slug: "home" },
  { title: "Everyday fashion", img: catFashion, link: "See more styles", slug: "fashion" },
  { title: "Kitchen essentials", img: catKitchen, link: "Explore kitchen", slug: "kitchen" },
];

const promos = [
  { t: "Sign in for the best experience", b: "Your account", slug: "account" },
  { t: "Marketly Prime members save more", b: "Learn about Prime", slug: "prime" },
  { t: "Sell on Marketly", b: "Start selling", slug: "sell" },
];

function Index() {
  const { t } = useLocale();
  const deals = products.filter((p) => p.was).slice(0, 6);
  const { user } = useAuth();
  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  useEffect(() => {
    if (!user) return setFeed(null);
    const load = () =>
      fetchCategoryScores().then((s) => setFeed(Object.keys(s).length ? buildFeed(s, 20) : null));
    load();
    window.addEventListener(SCORES_EVENT, load);
    return () => window.removeEventListener(SCORES_EVENT, load);
  }, [user?.id]);
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main>
        <section className="relative">
          <img src={hero} alt="Colorful parcels, headphones and sneakers" width={1536} height={768} className="h-[280px] w-full object-cover sm:h-[420px]" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
          <div className="absolute inset-0">
            <div className="mx-auto flex h-full max-w-[1500px] items-center px-6">
              <div className="max-w-md">
                <p className="font-display text-sm font-bold uppercase tracking-widest text-price">{t("heroKicker")}</p>
                <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">{t("heroTitle")}</h1>
                <p className="mt-3 text-sm text-muted-foreground sm:text-base">{t("heroBody")}</p>
                <Link to="/c/$category" params={{ category: "deals" }} className="mt-5 inline-block rounded-full bg-accent px-6 py-2.5 font-semibold text-accent-foreground shadow-sm transition-transform hover:-translate-y-0.5">
                  {t("shopDeals")}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1500px] px-3">
          <section className="-mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <article key={c.title} className="rounded-md bg-card p-5 shadow-sm">
                <h2 className="font-display text-lg font-bold">{c.title}</h2>
                <Link to="/c/$category" params={{ category: c.slug }}>
                  <img src={c.img} alt={c.title} loading="lazy" width={816} height={816} className="mt-3 aspect-square w-full rounded object-cover" />
                </Link>
                <Link to="/c/$category" params={{ category: c.slug }} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-price hover:underline">
                  {c.link} <ChevronRight className="size-4" />
                </Link>
              </article>
            ))}
          </section>

          <section className="mt-6 rounded-md bg-card p-5 shadow-sm">
            <div className="flex items-baseline gap-4">
              <h2 className="font-display text-xl font-bold">{t("todaysDeals")}</h2>
              <Link to="/c/$category" params={{ category: "deals" }} className="text-sm text-price hover:underline">{t("seeAllDeals")}</Link>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              {deals.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>

          {feed && (
            <section className="mt-6 rounded-md bg-card p-5 shadow-sm">
              <h2 className="font-display text-xl font-bold">Picked for you</h2>
              <p className="text-xs text-muted-foreground">Based on what you view, save and buy.</p>
              <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
                {feed.map((f) => (
                  <div key={f.product.id} className="relative">
                    {f.source === "recommended" && (
                      <span className="absolute left-2 top-2 z-10 rounded bg-card/90 px-2 py-0.5 text-[10px] font-semibold text-price shadow-sm">
                        Recommended for You
                      </span>
                    )}
                    <ProductCard product={f.product} />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="my-6 grid gap-4 md:grid-cols-3">
            {promos.map((c) => c.slug === "account" ? (
              <article key={c.t} className="rounded-md bg-card p-5 text-center shadow-sm">
                <h2 className="font-display text-base font-bold">{user ? `Hi, ${user.email}` : c.t}</h2>
                <Link to="/auth" className="mt-3 block w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground">
                  {user ? "Your account" : "Sign in / Create account"}
                </Link>
              </article>
            ) : (
              <article key={c.t} className="rounded-md bg-card p-5 text-center shadow-sm">
                <h2 className="font-display text-base font-bold">{c.t}</h2>
                <Link to="/info/$slug" params={{ slug: c.slug }} className="mt-3 block w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground">
                  {c.b}
                </Link>
              </article>
            ))}
          </section>
        </div>
      </main>
    </div>
  );
}
