import { Link, useNavigate } from "@tanstack/react-router";
import { Menu, MapPin, Search, ShoppingCart, Truck } from "lucide-react";
import { useState } from "react";

import { categories } from "@/data/catalog";
import { useStore } from "@/lib/store";

export function StoreHeader() {
  const { cartCount, hydrated } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-3 py-2.5">
        <Link to="/" className="font-display text-2xl font-extrabold tracking-tight">
          marketly<span className="text-accent">.</span>
        </Link>
        <div className="hidden items-start gap-1 rounded px-2 py-1 sm:flex">
          <MapPin className="mt-2.5 size-4 shrink-0" />
          <div className="leading-tight">
            <div className="text-[11px] text-primary-foreground/70">Deliver to</div>
            <div className="text-sm font-semibold">Seattle 98101</div>
          </div>
        </div>

        <form
          className="flex min-w-0 flex-1 overflow-hidden rounded-md focus-within:outline focus-within:outline-2 focus-within:outline-accent"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ to: "/search", search: { q } });
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search Marketly"
            aria-label="Search Marketly"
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

        <Link to="/courier" className="hidden items-center gap-1.5 text-sm font-semibold md:flex">
          <Truck className="size-5" /> Courier
        </Link>
        <Link to="/orders" className="hidden leading-tight lg:block">
          <div className="text-[11px] text-primary-foreground/70">Returns</div>
          <div className="text-sm font-semibold">&amp; Orders</div>
        </Link>
        <Link to="/cart" className="flex items-end gap-1" aria-label="Cart">
          <span className="relative">
            <ShoppingCart className="size-7" />
            <span className="absolute -top-1 left-4 font-display text-sm font-bold text-accent">
              {hydrated ? cartCount : 0}
            </span>
          </span>
          <span className="hidden text-sm font-semibold sm:inline">Cart</span>
        </Link>
      </div>

      <nav className="bg-nav text-nav-foreground">
        <ul className="mx-auto flex max-w-[1500px] items-center gap-1 overflow-x-auto px-3 py-1.5 text-sm">
          <li>
            <Link
              to="/search"
              search={{ q: "" }}
              className="flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 font-semibold hover:outline hover:outline-nav-foreground/40"
            >
              <Menu className="size-4" /> All
            </Link>
          </li>
          <li>
            <Link
              to="/c/$category"
              params={{ category: "deals" }}
              className="block whitespace-nowrap rounded px-2 py-1 hover:outline hover:outline-nav-foreground/40"
              activeProps={{ className: "outline outline-nav-foreground/60" }}
            >
              Today&apos;s Deals
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                to="/c/$category"
                params={{ category: c.slug }}
                className="block whitespace-nowrap rounded px-2 py-1 hover:outline hover:outline-nav-foreground/40"
                activeProps={{ className: "outline outline-nav-foreground/60" }}
              >
                {c.title}
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/orders"
              className="block whitespace-nowrap rounded px-2 py-1 hover:outline hover:outline-nav-foreground/40"
            >
              Your Orders
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
