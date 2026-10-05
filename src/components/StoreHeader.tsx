import { Link, useNavigate } from "@tanstack/react-router";
import { Globe, Menu, MapPin, Search, ShoppingCart, Truck, Store, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useState } from "react";

import { LocationDialog } from "@/components/LocationDialog";
import { categories } from "@/data/catalog";
import { CURRENCIES, LANGS, REGIONS, useLocale, type Currency, type Lang } from "@/lib/locale";
import { useStore } from "@/lib/store";

const tab =
  "block whitespace-nowrap rounded px-2 py-1 hover:outline hover:outline-nav-foreground/40";

export function StoreHeader() {
  const { cartCount, hydrated } = useStore();
  const { roles } = useAuth();
  const { t, lang, setLang, currency, setCurrency, region } = useLocale();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [locOpen, setLocOpen] = useState(false);

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-[1500px] items-center gap-3 px-3 py-2.5">
        <Link to="/" className="font-display text-2xl font-extrabold tracking-tight">
          marketly<span className="text-accent">.</span>
        </Link>
        <button
          type="button"
          onClick={() => setLocOpen(true)}
          className="hidden items-start gap-1 rounded px-2 py-1 text-left hover:outline hover:outline-primary-foreground/40 sm:flex"
        >
          <MapPin className="mt-2.5 size-4 shrink-0" />
          <span className="leading-tight">
            <span className="block text-[11px] text-primary-foreground/70">{t("deliverTo")}</span>
            <span className="block max-w-[140px] truncate text-sm font-semibold">
              {REGIONS[region.country].name} {region.zip}
            </span>
          </span>
        </button>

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
            placeholder={t("search")}
            aria-label={t("search")}
            className="min-w-0 flex-1 bg-card px-3 py-2 text-sm text-card-foreground outline-none"
          />
          <button type="submit" aria-label="Search" className="bg-accent px-4 text-accent-foreground transition-colors hover:brightness-95">
            <Search className="size-5" />
          </button>
        </form>

        <div className="hidden items-center gap-1 md:flex">
          <Globe className="size-4" />
          <select
            aria-label={t("language")}
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
            className="rounded bg-transparent text-sm font-semibold outline-none [&>option]:text-foreground"
          >
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
          </select>
          <select
            aria-label={t("currency")}
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="rounded bg-transparent text-sm font-semibold outline-none [&>option]:text-foreground"
          >
            {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
              <option key={c} value={c}>{c} {CURRENCIES[c].symbol}</option>
            ))}
          </select>
        </div>

        <Link to="/seller-dashboard" className="hidden items-center gap-1.5 text-sm font-semibold md:flex">
          <Store className="size-5" /> Sell on Bazaar
        </Link>
        {roles.includes("admin") && (
          <Link to="/admin" className="flex items-center gap-1.5 text-sm font-semibold">
            <ShieldCheck className="size-5" /> Admin
          </Link>
        )}
        <Link to="/courier" className="hidden items-center gap-1.5 text-sm font-semibold md:flex">
          <Truck className="size-5" /> {t("courier")}
        </Link>
        <Link to="/orders" className="hidden leading-tight lg:block">
          <div className="text-[11px] text-primary-foreground/70">{t("returns")}</div>
          <div className="text-sm font-semibold">{t("andOrders")}</div>
        </Link>
        <Link to="/cart" className="flex items-end gap-1" aria-label={t("cart")}>
          <span className="relative">
            <ShoppingCart className="size-7" />
            <span className="absolute -top-1 left-4 font-display text-sm font-bold text-accent">
              {hydrated ? cartCount : 0}
            </span>
          </span>
          <span className="hidden text-sm font-semibold sm:inline">{t("cart")}</span>
        </Link>
      </div>

      <nav className="bg-nav text-nav-foreground">
        <ul className="mx-auto flex max-w-[1500px] items-center gap-1 overflow-x-auto px-3 py-1.5 text-sm">
          <li>
            <Link to="/search" search={{ q: "" }} className={`${tab} flex items-center gap-1 font-semibold`}>
              <Menu className="size-4" /> {t("all")}
            </Link>
          </li>
          <li>
            <Link to="/c/$category" params={{ category: "deals" }} className={tab} activeProps={{ className: "outline outline-nav-foreground/60" }}>
              {t("deals")}
            </Link>
          </li>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link to="/c/$category" params={{ category: c.slug }} className={tab} activeProps={{ className: "outline outline-nav-foreground/60" }}>
                {c.title}
              </Link>
            </li>
          ))}
          <li>
            <Link to="/info/$slug" params={{ slug: "gift-cards" }} className={tab} activeProps={{ className: "outline outline-nav-foreground/60" }}>
              {t("giftCards")}
            </Link>
          </li>
          <li>
            <Link to="/info/$slug" params={{ slug: "help" }} className={tab} activeProps={{ className: "outline outline-nav-foreground/60" }}>
              {t("help")}
            </Link>
          </li>
          <li>
            <Link to="/orders" className={tab}>{t("yourOrders")}</Link>
          </li>
          <li className="md:hidden">
            <button onClick={() => setLocOpen(true)} className={tab}>
              {t("deliverTo")}: {region.country}
            </button>
          </li>
        </ul>
      </nav>
      <LocationDialog open={locOpen} onOpenChange={setLocOpen} />
    </header>
  );
}
