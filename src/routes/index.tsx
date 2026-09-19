import { createFileRoute } from "@tanstack/react-router";
import { Search, ShoppingCart, MapPin, Menu, Star, ChevronRight } from "lucide-react";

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

const navLinks = [
  "All",
  "Today's Deals",
  "Electronics",
  "Home",
  "Fashion",
  "Kitchen",
  "Books",
  "Toys",
  "Gift Cards",
  "Customer Service",
];

const categories = [
  { title: "Electronics & tech", img: catElectronics, link: "Shop all tech" },
  { title: "Cozy home picks", img: catHome, link: "Discover home" },
  { title: "Everyday fashion", img: catFashion, link: "See more styles" },
  { title: "Kitchen essentials", img: catKitchen, link: "Explore kitchen" },
];

const deals = [
  { name: "Wireless over-ear headphones", price: 89.99, was: 149.99, rating: 4.6, reviews: 12874, img: catElectronics },
  { name: "Speckled ceramic mug set", price: 24.5, was: 34.0, rating: 4.8, reviews: 3401, img: catHome },
  { name: "Canvas everyday tote", price: 18.0, was: 29.0, rating: 4.4, reviews: 908, img: catFashion },
  { name: "Non-stick 6qt stock pot", price: 54.95, was: 79.95, rating: 4.7, reviews: 5620, img: catKitchen },
  { name: "Smartwatch fitness tracker", price: 119.0, was: 179.0, rating: 4.3, reviews: 22140, img: catElectronics },
  { name: "Chunky knit throw blanket", price: 39.99, was: 59.99, rating: 4.9, reviews: 1755, img: catHome },
];

function Price({ value }: { value: number }) {
  const [d, c] = value.toFixed(2).split(".");
  return (
    <span className="text-price">
      <span className="align-super text-xs">$</span>
      <span className="font-display text-2xl leading-none">{d}</span>
      <span className="align-super text-xs">{c}</span>
    </span>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <Star
          key={i}
          className={
            i < Math.round(rating)
              ? "size-3.5 fill-star text-star"
              : "size-3.5 text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

function Index() {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-3 py-2.5">
          <a href="#" className="font-display text-2xl font-extrabold tracking-tight">
            marketly
            <span className="text-accent">.</span>
          </a>
          <div className="hidden items-start gap-1 rounded px-2 py-1 hover:outline hover:outline-primary-foreground/40 sm:flex">
            <MapPin className="mt-2.5 size-4 shrink-0" />
            <div className="leading-tight">
              <div className="text-[11px] text-primary-foreground/70">Deliver to</div>
              <div className="text-sm font-semibold">Seattle 98101</div>
            </div>
          </div>

          <form
            className="flex min-w-0 flex-1 overflow-hidden rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-accent"
            onSubmit={(e) => e.preventDefault()}
          >
            <select
              aria-label="Category"
              className="hidden bg-secondary px-2 text-xs text-secondary-foreground sm:block"
            >
              <option>All</option>
              <option>Electronics</option>
              <option>Home</option>
              <option>Fashion</option>
            </select>
            <input
              placeholder="Search Marketly"
              className="min-w-0 flex-1 bg-card px-3 py-2 text-sm text-card-foreground outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="bg-accent px-4 text-accent-foreground transition-colors hover:brightness-95"
            >
              <Search className="size-5" />
            </button>
          </form>

          <div className="hidden leading-tight md:block">
            <div className="text-[11px] text-primary-foreground/70">Hello, sign in</div>
            <div className="text-sm font-semibold">Account &amp; Lists</div>
          </div>
          <div className="hidden leading-tight lg:block">
            <div className="text-[11px] text-primary-foreground/70">Returns</div>
            <div className="text-sm font-semibold">&amp; Orders</div>
          </div>
          <button className="flex items-end gap-1" aria-label="Cart">
            <span className="relative">
              <ShoppingCart className="size-7" />
              <span className="absolute -top-1 left-4 font-display text-sm font-bold text-accent">
                3
              </span>
            </span>
            <span className="hidden text-sm font-semibold sm:inline">Cart</span>
          </button>
        </div>

        <nav className="bg-nav text-nav-foreground">
          <ul className="mx-auto flex max-w-[1500px] items-center gap-1 overflow-x-auto px-3 py-1.5 text-sm">
            <li>
              <button className="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 font-semibold hover:outline hover:outline-nav-foreground/40">
                <Menu className="size-4" /> All
              </button>
            </li>
            {navLinks.slice(1).map((l) => (
              <li key={l}>
                <a
                  href="#"
                  className="block whitespace-nowrap rounded px-2 py-1 hover:outline hover:outline-nav-foreground/40"
                >
                  {l}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main>
        <section className="relative">
          <img
            src={hero}
            alt="Colorful parcels, headphones and sneakers"
            width={1536}
            height={768}
            className="h-[280px] w-full object-cover sm:h-[420px]"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/40 to-transparent" />
          <div className="absolute inset-0">
            <div className="mx-auto flex h-full max-w-[1500px] items-center px-6">
              <div className="max-w-md">
                <p className="font-display text-sm font-bold uppercase tracking-widest text-price">
                  Big Fall Savings
                </p>
                <h1 className="mt-2 font-display text-4xl font-extrabold leading-tight sm:text-5xl">
                  Up to 60% off everyday essentials
                </h1>
                <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                  Free delivery on orders over $35. New deals dropping every morning.
                </p>
                <button className="mt-5 rounded-full bg-accent px-6 py-2.5 font-semibold text-accent-foreground shadow-sm transition-transform hover:-translate-y-0.5">
                  Shop the deals
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1500px] px-3">
          <section className="-mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <article key={c.title} className="rounded-md bg-card p-5 shadow-sm">
                <h2 className="font-display text-lg font-bold">{c.title}</h2>
                <img
                  src={c.img}
                  alt={c.title}
                  loading="lazy"
                  width={816}
                  height={816}
                  className="mt-3 aspect-square w-full rounded object-cover"
                />
                <a
                  href="#"
                  className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-price hover:underline"
                >
                  {c.link} <ChevronRight className="size-4" />
                </a>
              </article>
            ))}
          </section>

          <section className="mt-6 rounded-md bg-card p-5 shadow-sm">
            <div className="flex items-baseline gap-4">
              <h2 className="font-display text-xl font-bold">Today&apos;s deals</h2>
              <a href="#" className="text-sm text-price hover:underline">
                See all deals
              </a>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              {deals.map((d) => (
                <article key={d.name} className="group">
                  <div className="overflow-hidden rounded bg-secondary">
                    <img
                      src={d.img}
                      alt={d.name}
                      loading="lazy"
                      width={816}
                      height={816}
                      className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <span className="mt-2 inline-block rounded bg-deal px-2 py-0.5 text-xs font-bold text-primary-foreground">
                    {Math.round((1 - d.price / d.was) * 100)}% off
                  </span>
                  <h3 className="mt-1 line-clamp-2 text-sm hover:text-price">{d.name}</h3>
                  <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Stars rating={d.rating} />
                    <span>{d.reviews.toLocaleString()}</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <Price value={d.price} />
                    <span className="text-xs text-muted-foreground line-through">
                      ${d.was.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">Free delivery Tue, Sep 22</p>
                </article>
              ))}
            </div>
          </section>

          <section className="my-6 grid gap-4 md:grid-cols-3">
            {[
              { t: "Sign in for the best experience", b: "Sign in securely" },
              { t: "Marketly Prime members save more", b: "Try Prime free" },
              { t: "Sell on Marketly", b: "Start selling" },
            ].map((c) => (
              <article key={c.t} className="rounded-md bg-card p-5 text-center shadow-sm">
                <h2 className="font-display text-base font-bold">{c.t}</h2>
                <button className="mt-3 w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground">
                  {c.b}
                </button>
              </article>
            ))}
          </section>
        </div>
      </main>

      <footer className="bg-primary text-primary-foreground">
        <button className="w-full bg-nav py-3 text-sm font-medium text-nav-foreground hover:brightness-110">
          Back to top
        </button>
        <div className="mx-auto grid max-w-[1500px] gap-8 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { h: "Get to know us", i: ["About Marketly", "Careers", "Press", "Sustainability"] },
            { h: "Make money with us", i: ["Sell products", "Become an affiliate", "Advertise", "Self-publish"] },
            { h: "Payment products", i: ["Marketly Card", "Shop with points", "Reload balance", "Gift cards"] },
            { h: "Let us help you", i: ["Your account", "Your orders", "Shipping rates", "Returns"] },
          ].map((col) => (
            <div key={col.h}>
              <h3 className="font-display text-sm font-bold">{col.h}</h3>
              <ul className="mt-3 space-y-2 text-sm text-primary-foreground/75">
                {col.i.map((i) => (
                  <li key={i}>
                    <a href="#" className="hover:underline">
                      {i}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-primary-foreground/15 py-6 text-center text-xs text-primary-foreground/60">
          <span className="font-display text-lg font-extrabold text-primary-foreground">
            marketly<span className="text-accent">.</span>
          </span>
          <p className="mt-2">© 2026 Marketly — a fictional demo storefront.</p>
        </div>
      </footer>
    </div>
  );
}
