import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { ProductCard } from "@/components/ProductCard";
import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5BurstBadge, P5Star } from "@/components/p5/P5StarBurst";
import { products } from "@/data/catalog";
import { useLocale } from "@/lib/locale";
import { useAuth } from "@/lib/auth";
import { buildFeed, type FeedItem } from "@/lib/recommend";
import { fetchCategoryScores, SCORES_EVENT } from "@/lib/tracking";

import hero from "@/assets/hero.jpg";
import catElectronics from "@/assets/cat-electronics.jpg";
import catHome from "@/assets/cat-home.jpg";
import catFashion from "@/assets/cat-fashion.jpg";
import catKitchen from "@/assets/cat-kitchen.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Adepah — Steal the Deals & Track Deliveries Live" },
      {
        name: "description",
        content:
          "Shop electronics, home, fashion and kitchen essentials with fast free delivery and daily deals on Adepah.",
      },
      { property: "og:title", content: "Adepah — Steal the Deals & Track Deliveries Live" },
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
  { code: "01", title: "Electronics & tech", img: catElectronics, link: "Shop all tech", slug: "electronics" },
  { code: "02", title: "Cozy home picks", img: catHome, link: "Discover home", slug: "home" },
  { code: "03", title: "Everyday fashion", img: catFashion, link: "See more styles", slug: "fashion" },
  { code: "04", title: "Kitchen essentials", img: catKitchen, link: "Explore kitchen", slug: "kitchen" },
];

const promos = [
  { code: "I", t: "Sign in for the best experience", b: "Your account", slug: "account" },
  { code: "II", t: "Adepah Prime members save more", b: "Learn about Prime", slug: "prime" },
  { code: "III", t: "Sell on Adepah", b: "Start selling", slug: "sell" },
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />

      <main>
        {/* Calling-Card Split-Screen Hero */}
        <section className="relative overflow-hidden border-b-4 border-white bg-[#090709]">
          {/* Diagonal Crimson Slash Backdrop */}
          <div
            aria-hidden="true"
            className="p5-stripes absolute inset-y-0 right-0 w-full lg:w-[58%] lg:[clip-path:polygon(14%_0%,100%_0%,100%_100%,0%_100%)] opacity-85"
          />

          <div className="relative mx-auto grid max-w-[1540px] items-center gap-8 px-4 py-10 lg:grid-cols-12 lg:py-14">
            {/* Left Column: Ransom-Note Headline & Speech Bubble Callout */}
            <div className="relative z-10 lg:col-span-6">
              <div className="mb-4">
                <P5BurstBadge variant="crimson">
                  <P5Star className="size-3.5" spin />
                  <span>{t("heroKicker")} // CALLING CARD DISPATCH</span>
                </P5BurstBadge>
              </div>

              <RansomText text={t("heroTitle")} as="h1" size="xl" />

              <div className="p5-speech-bubble mt-5 max-w-xl p-4">
                <p className="font-sans text-sm font-bold text-[#080808] sm:text-base">
                  “{t("heroBody")}”
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  to="/c/$category"
                  params={{ category: "deals" }}
                  className="p5-btn-yellow text-base"
                >
                  ▶ {t("shopDeals")}
                </Link>
                <Link
                  to="/search"
                  search={{ q: "" }}
                  className="p5-btn-secondary text-sm"
                >
                  Explore Full Catalog
                </Link>
              </div>
            </div>

            {/* Right Column: Jagged Comic Hero Artwork */}
            <div className="relative z-10 lg:col-span-6">
              <div className="p5-img-frame relative mx-auto max-w-2xl -rotate-1 border-4 border-white bg-[#080808] p-2 shadow-[10px_10px_0_#ffe600,-6px_-6px_0_#080808]">
                <img
                  src={hero}
                  alt="Colorful parcels, headphones and sneakers"
                  width={1536}
                  height={768}
                  className="h-[240px] w-full object-cover contrast-125 saturate-125 sm:h-[340px]"
                />
                <div className="absolute bottom-4 right-4 z-20">
                  <P5BurstBadge variant="yellow" className="text-base">
                    ★ TAKE YOUR HEART ★
                  </P5BurstBadge>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1540px] px-4 py-10">
          {/* 4 Skewed Department Confidant Blades with Interactive Unclipped DEPT Tags */}
          <section className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c, idx) => (
              <article
                key={c.title}
                className={`p5-panel group relative flex flex-col justify-between p-5 pt-6 transition-transform duration-200 hover:-translate-y-2 ${
                  idx % 2 === 0 ? "rotate-[-0.5deg]" : "rotate-[0.5deg]"
                }`}
              >
                {/* Interactive Unclipped Department Blade Tag */}
                <div className="absolute -top-3.5 left-3 z-30">
                  <P5BurstBadge variant="crimson">DEPT // {c.code}</P5BurstBadge>
                </div>

                <div>
                  <h2 className="mt-1 border-b-2 border-[#e60012] pb-1.5 font-display text-xl uppercase tracking-wider text-white transition-colors duration-200 group-hover:text-[#ffe600]">
                    {c.title}
                  </h2>
                  <Link
                    to="/c/$category"
                    params={{ category: c.slug }}
                    className="p5-img-frame mt-3 block"
                  >
                    <img
                      src={c.img}
                      alt={c.title}
                      loading="lazy"
                      width={816}
                      height={816}
                      className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-1"
                    />
                  </Link>
                </div>

                <Link
                  to="/c/$category"
                  params={{ category: c.slug }}
                  className="mt-4 inline-flex items-center justify-between border-2 border-white bg-[#080808] px-3 py-1.5 font-display text-xs uppercase tracking-wider text-[#ffe600] -skew-x-6 transition-colors duration-200 group-hover:bg-[#ffe600] group-hover:text-[#080808] group-hover:border-[#080808]"
                >
                  <span className="skew-x-6">▶ {c.link}</span>
                  <ChevronRight className="size-4 skew-x-6" />
                </Link>
              </article>
            ))}
          </section>

          {/* Today's Deals Panel */}
          <section className="p5-panel mt-12 p-3.5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 border-b-2 border-white/25 pb-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <P5Star className="size-6 sm:size-7" spin />
                <RansomText text={t("todaysDeals")} size="md" />
              </div>
              <Link
                to="/c/$category"
                params={{ category: "deals" }}
                className="p5-btn-primary text-xs"
              >
                ▶ {t("seeAllDeals")}
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-6 md:grid-cols-3 xl:grid-cols-6">
              {deals.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>

          {/* Personalized "Picked For You" Confidant Feed */}
          {feed && (
            <section className="p5-panel mt-12 p-3.5 sm:p-6">
              <div className="border-b-2 border-white/25 pb-4">
                <div className="flex items-center gap-2 sm:gap-3">
                  <P5Star className="size-5 sm:size-6" />
                  <RansomText text="PICKED FOR YOU" size="md" />
                </div>
                <p className="mt-2 font-display text-xs uppercase tracking-widest text-[#ffe600]">
                  ★ Tailored to what you view, save and acquire
                </p>
              </div>
              <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-6 md:grid-cols-3 xl:grid-cols-5">
                {feed.map((f) => (
                  <div key={f.product.id} className="relative min-w-0">
                    {f.source === "recommended" && (
                      <div className="absolute -top-3.5 left-1.5 sm:left-2 z-30">
                        <P5BurstBadge variant="yellow">★ TARGET PICK</P5BurstBadge>
                      </div>
                    )}
                    <ProductCard product={f.product} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Bottom 3 Calling Card Promo Panels */}
          <section className="my-12 grid gap-6 md:grid-cols-3">
            {promos.map((c) =>
              c.slug === "account" ? (
                <article
                  key={c.t}
                  className="p5-panel-red relative flex flex-col justify-between p-6 pt-7 text-center"
                >
                  <div className="absolute -top-3 left-4 z-20">
                    <P5BurstBadge variant="yellow">CARD // {c.code}</P5BurstBadge>
                  </div>
                  <h2 className="my-4 font-display text-xl uppercase tracking-wider text-white drop-shadow-[2px_2px_0_#080808]">
                    {user ? `Signed in: ${user.email}` : c.t}
                  </h2>
                  <Link to="/auth" className="p5-btn-yellow w-full text-sm">
                    ▶ {user ? "Your account" : "Sign in / Create account"}
                  </Link>
                </article>
              ) : (
                <article
                  key={c.t}
                  className="p5-panel relative flex flex-col justify-between p-6 pt-7 text-center"
                >
                  <div className="absolute -top-3 left-4 z-20">
                    <P5BurstBadge variant="crimson">CARD // {c.code}</P5BurstBadge>
                  </div>
                  <h2 className="my-4 font-display text-xl uppercase tracking-wider text-white">
                    {c.t}
                  </h2>
                  <Link
                    to="/info/$slug"
                    params={{ slug: c.slug }}
                    className="p5-btn-primary w-full text-sm"
                  >
                    ▶ {c.b}
                  </Link>
                </article>
              ),
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
