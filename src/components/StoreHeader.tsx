import { Link, useNavigate } from "@tanstack/react-router";
import { Globe, MapPin, Search, ShoppingCart, Truck, Store, ShieldCheck, Volume2, VolumeX, User } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { useAuth } from "@/lib/auth";
import { LocationDialog } from "@/components/LocationDialog";
import { categories } from "@/data/catalog";
import { CURRENCIES, LANGS, REGIONS, useLocale, type Currency, type Lang } from "@/lib/locale";
import { useStore } from "@/lib/store";
import { useP5Audio } from "@/lib/p5-sfx";
import { P5Star } from "@/components/p5/P5StarBurst";

export function StoreHeader() {
  const { cartCount, hydrated } = useStore();
  const { user, roles, isDemoMode } = useAuth();
  const { t, lang, setLang, currency, setCurrency, region } = useLocale();
  const { muted, toggle } = useP5Audio();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [locOpen, setLocOpen] = useState(false);
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [hoveredCmd, setHoveredCmd] = useState<string | null>(null);

  const navItems = [
    { id: "all", label: t("all"), to: "/search" as const, search: { q: "" } },
    { id: "deals", label: `★ ${t("deals")}`, to: "/c/$category" as const, params: { category: "deals" } },
    ...categories.map((c) => ({
      id: c.slug,
      label: c.title,
      to: "/c/$category" as const,
      params: { category: c.slug },
    })),
    { id: "gift-cards", label: t("giftCards"), to: "/info/$slug" as const, params: { slug: "gift-cards" } },
    { id: "help", label: t("help"), to: "/info/$slug" as const, params: { slug: "help" } },
    { id: "orders-tab", label: t("yourOrders"), to: "/orders" as const },
  ];

  return (
    <header className="relative z-40 border-b-4 border-white bg-[#080808] text-white shadow-[0_6px_0_#e60012]">
      {/* Top Crimson Diagonal Accent Tape */}
      <div className="p5-stripes h-2 w-full border-b-2 border-white" />

      {/* Main Command Bar */}
      <div className="mx-auto flex max-w-[1540px] flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-3 py-2.5 sm:py-3">
        {/* Ransom-Note Cutout Brand Logo: ADEPAH */}
        <Link
          to="/"
          className="group relative flex items-center gap-1.5 pr-1 sm:pr-2 select-none"
          aria-label="Adepah Home"
        >
          <P5Star className="size-6 sm:size-7 transition-transform duration-300 group-hover:rotate-90 group-hover:scale-125" spin />
          <div className="flex items-center font-display text-xl sm:text-3xl tracking-wider uppercase">
            <span className="bg-[#e60012] text-white border-2 border-white px-1 sm:px-1.5 -rotate-3 shadow-[2px_2px_0_#000] sm:shadow-[3px_3px_0_#000] transition-colors duration-200 group-hover:bg-[#ffe600] group-hover:text-[#080808]">
              A
            </span>
            <span className="bg-white text-[#080808] border-2 border-[#080808] px-1 sm:px-1.5 rotate-2 -ml-0.5 transition-colors duration-200 group-hover:bg-[#e60012] group-hover:text-white">
              D
            </span>
            <span className="bg-[#080808] text-white border-2 border-white px-1 sm:px-1.5 -rotate-2 -ml-0.5">
              E
            </span>
            <span className="bg-[#e60012] text-[#ffe600] border-2 border-white px-1 sm:px-1.5 rotate-3 -ml-0.5">
              P
            </span>
            <span className="bg-[#ffe600] text-[#080808] border-2 border-[#080808] px-1 sm:px-1.5 -rotate-2 -ml-0.5">
              A
            </span>
            <span className="bg-white text-[#080808] border-2 border-[#e60012] px-1 sm:px-1.5 rotate-2 -ml-0.5 shadow-[2px_2px_0_#e60012] sm:shadow-[3px_3px_0_#e60012]">
              H
            </span>
          </div>
        </Link>

        {/* Tactical Target Location Selector */}
        <button
          type="button"
          onClick={() => setLocOpen(true)}
          className="hidden items-center gap-2 border-2 border-white bg-[#141114] px-3 py-1 text-left -skew-x-6 hover:border-[#ffe600] hover:bg-[#e60012] transition-colors sm:flex shadow-[3px_3px_0_#e60012]"
        >
          <MapPin className="size-4 shrink-0 text-[#ffe600]" />
          <span className="skew-x-6 leading-tight">
            <span className="block font-display text-[10px] uppercase tracking-widest text-white/75">
              {t("deliverTo")}
            </span>
            <span className="block max-w-[130px] truncate font-display text-xs tracking-wider text-[#ffe600]">
              {REGIONS[region.country].name} {region.zip}
            </span>
          </span>
        </button>

        {/* Slash Search Bar — Full width second row on mobile, inline flex-1 on sm+ */}
        <form
          className="relative order-last flex w-full sm:order-none sm:w-auto sm:min-w-[200px] sm:flex-1 items-stretch -skew-x-3 sm:-skew-x-6 border-2 border-white bg-[#0d0b0e] shadow-[4px_4px_0_#e60012] sm:shadow-[5px_5px_0_#e60012] focus-within:border-[#ffe600] focus-within:shadow-[5px_5px_0_#ffe600] transition-all"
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
            className="min-w-0 flex-1 skew-x-3 sm:skew-x-6 bg-transparent px-3 sm:px-4 py-1.5 sm:py-2 font-sans text-sm font-semibold text-white placeholder:text-white/50 outline-none"
          />
          <button
            type="submit"
            aria-label="Search"
            className="flex items-center gap-1.5 border-l-2 border-white bg-[#e60012] px-4 sm:px-5 font-display text-sm uppercase tracking-wider text-white transition-colors hover:bg-[#ffe600] hover:text-[#080808]"
          >
            <Search className="size-4 skew-x-3 sm:skew-x-6" />
            <span className="hidden skew-x-6 sm:inline">GO</span>
          </button>
        </form>

        {/* Right Controls Group */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Locale & Audio HUD Controls */}
          <div className="hidden items-center gap-1.5 border-2 border-white/80 bg-[#121013] px-2.5 py-1 -skew-x-6 xl:flex">
            <Globe className="size-3.5 text-[#ffe600] skew-x-6" />
            <select
              aria-label={t("language")}
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="skew-x-6 bg-transparent font-display text-xs tracking-wider text-white outline-none cursor-pointer [&>option]:bg-[#080808] [&>option]:text-white"
            >
              {LANGS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code.toUpperCase()}
                </option>
              ))}
            </select>
            <span className="text-white/40">|</span>
            <select
              aria-label={t("currency")}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="skew-x-6 bg-transparent font-display text-xs tracking-wider text-[#ffe600] outline-none cursor-pointer [&>option]:bg-[#080808] [&>option]:text-white"
            >
              {(Object.keys(CURRENCIES) as Currency[]).map((c) => (
                <option key={c} value={c}>
                  {c} {CURRENCIES[c].symbol}
                </option>
              ))}
            </select>
          </div>

          {/* SFX Mute / Unmute Button */}
          <button
            type="button"
            onClick={toggle}
            title={muted ? "Unmute Persona 5 UI Sound Effects" : "Mute Persona 5 UI Sound Effects"}
            className={`flex items-center gap-1 border-2 px-2 sm:px-2.5 py-1.5 font-display text-xs uppercase tracking-wider -skew-x-6 transition-all ${
              muted
                ? "border-white/50 bg-[#141215] text-white/60 hover:border-white hover:text-white"
                : "border-white bg-[#ffe600] text-[#080808] shadow-[3px_3px_0_#e60012]"
            }`}
          >
            {muted ? <VolumeX className="size-4 skew-x-6" /> : <Volume2 className="size-4 skew-x-6" />}
            <span className="hidden skew-x-6 sm:inline">{muted ? "SFX OFF" : "SFX ON"}</span>
          </button>

          {/* Command Strip Action Blades with Shared-Layout Flying Reticle */}
          <div
            className="flex items-center gap-1.5 sm:gap-2"
            onMouseLeave={() => setHoveredCmd(null)}
          >
            <Link
              to="/seller-dashboard"
              onMouseEnter={() => setHoveredCmd("sell")}
              className="relative hidden items-center gap-1.5 border-2 border-white bg-[#141114] px-3 py-1.5 font-display text-xs uppercase tracking-wider text-white -skew-x-6 md:flex"
            >
              {hoveredCmd === "sell" && (
                <motion.span
                  layoutId="p5-cmd-reticle"
                  className="absolute inset-0 -z-10 bg-[#e60012]"
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                />
              )}
              <Store className="size-4 skew-x-6 text-[#ffe600]" />
              <span className="skew-x-6">Sell on Adepah</span>
            </Link>

            {(roles.includes("admin") || isDemoMode) && (
              <Link
                to="/admin"
                onMouseEnter={() => setHoveredCmd("admin")}
                className="relative flex items-center gap-1 border-2 border-[#ffe600] bg-[#e60012] px-2.5 sm:px-3 py-1.5 font-display text-xs uppercase tracking-wider text-white -skew-x-6"
              >
                {hoveredCmd === "admin" && (
                  <motion.span
                    layoutId="p5-cmd-reticle"
                    className="absolute inset-0 -z-10 bg-[#ffe600]"
                    transition={{ type: "spring", stiffness: 520, damping: 32 }}
                  />
                )}
                <ShieldCheck className="size-4 skew-x-6 text-[#ffe600]" />
                <span className="hidden skew-x-6 sm:inline">Ops / Hubs</span>
              </Link>
            )}

            <Link
              to="/courier"
              onMouseEnter={() => setHoveredCmd("courier")}
              className="relative hidden items-center gap-1.5 border-2 border-white bg-[#141114] px-3 py-1.5 font-display text-xs uppercase tracking-wider text-white -skew-x-6 md:flex"
            >
              {hoveredCmd === "courier" && (
                <motion.span
                  layoutId="p5-cmd-reticle"
                  className="absolute inset-0 -z-10 bg-[#e60012]"
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                />
              )}
              <Truck className="size-4 skew-x-6 text-[#ffe600]" />
              <span className="skew-x-6">{t("courier")}</span>
            </Link>

            <Link
              to="/orders"
              onMouseEnter={() => setHoveredCmd("orders")}
              className="relative hidden border-2 border-white bg-[#141114] px-3 py-1 leading-tight -skew-x-6 lg:block"
            >
              {hoveredCmd === "orders" && (
                <motion.span
                  layoutId="p5-cmd-reticle"
                  className="absolute inset-0 -z-10 bg-[#e60012]"
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                />
              )}
              <div className="skew-x-6 font-display text-[10px] uppercase tracking-widest text-white/75">
                {t("returns")}
              </div>
              <div className="skew-x-6 font-display text-xs uppercase tracking-wider text-[#ffe600]">
                {t("andOrders")}
              </div>
            </Link>

            <Link
              to="/auth"
              onMouseEnter={() => setHoveredCmd("auth")}
              aria-label={user ? "Account" : "Sign In"}
              className="relative flex items-center gap-1 border-2 border-white bg-[#141114] px-2 sm:px-2.5 py-1.5 font-display text-xs uppercase tracking-wider text-white -skew-x-6"
            >
              {hoveredCmd === "auth" && (
                <motion.span
                  layoutId="p5-cmd-reticle"
                  className="absolute inset-0 -z-10 bg-[#e60012]"
                  transition={{ type: "spring", stiffness: 520, damping: 32 }}
                />
              )}
              <User className="size-4 skew-x-6 text-[#ffe600]" />
              <span className="hidden skew-x-6 sm:inline">{user ? "Account" : "Sign In"}</span>
            </Link>

            {/* High-Impact Cart Blade */}
            <Link
              to="/cart"
              aria-label={t("cart")}
              className="group relative flex items-center gap-1.5 sm:gap-2 border-2 border-white bg-[#e60012] px-2.5 sm:px-3.5 py-1.5 text-white -skew-x-6 shadow-[3px_3px_0_#ffe600] sm:shadow-[4px_4px_0_#ffe600] transition-transform hover:scale-105 hover:bg-[#ffe600] hover:text-[#080808] hover:border-[#080808]"
            >
              <span className="relative skew-x-6 flex items-center">
                <ShoppingCart className="size-4 sm:size-5" />
                <span className="ml-1 sm:ml-1.5 border border-[#080808] bg-[#ffe600] px-1 sm:px-1.5 py-0.2 font-display text-xs font-extrabold text-[#080808] group-hover:bg-[#e60012] group-hover:text-white">
                  {hydrated ? cartCount : 0}
                </span>
              </span>
              <span className="hidden skew-x-6 font-display text-xs uppercase tracking-wider sm:inline">
                {t("cart")}
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Bottom Diagonal Department Strip with Themed Crimson/Yellow Flying Target Reticle */}
      <nav
        className="border-t-2 border-white bg-[#100d10] text-white"
        onMouseLeave={() => setHoveredTab(null)}
      >
        <ul className="mx-auto flex max-w-[1540px] items-center gap-1.5 overflow-x-auto px-3 py-2 text-xs">
          {navItems.map((item) => (
            <li key={item.id} className="relative shrink-0">
              <Link
                to={item.to}
                {...("params" in item ? { params: item.params } : {})}
                {...("search" in item ? { search: item.search } : {})}
                onMouseEnter={() => setHoveredTab(item.id)}
                activeProps={{
                  className: "!bg-[#ffe600] !text-[#080808] !border-[#080808] shadow-[3px_3px_0_#e60012]",
                }}
                className="relative z-10 block border border-white/35 bg-[#080808]/90 px-3 py-1 font-display text-xs uppercase tracking-wider text-white -skew-x-12 transition-colors duration-200 hover:text-[#ffe600]"
              >
                {hoveredTab === item.id && (
                  <motion.span
                    layoutId="p5-nav-reticle"
                    className="absolute inset-0 -z-10 border-2 border-[#ffe600] bg-[#e60012] shadow-[4px_4px_0_#ffe600]"
                    transition={{ type: "spring", stiffness: 500, damping: 32 }}
                  />
                )}
                <span className="inline-block skew-x-12">{item.label}</span>
              </Link>
            </li>
          ))}
          <li className="md:hidden shrink-0">
            <Link
              to="/seller-dashboard"
              className="block border border-white/40 bg-[#141114] px-3 py-1 font-display text-xs uppercase tracking-wider text-[#ffe600] -skew-x-12"
            >
              <span className="inline-block skew-x-12">Sell on Adepah</span>
            </Link>
          </li>
          <li className="md:hidden shrink-0">
            <Link
              to="/courier"
              className="block border border-white/40 bg-[#141114] px-3 py-1 font-display text-xs uppercase tracking-wider text-white -skew-x-12"
            >
              <span className="inline-block skew-x-12">{t("courier")}</span>
            </Link>
          </li>
          <li className="md:hidden shrink-0">
            <button
              onClick={() => setLocOpen(true)}
              className="border border-[#ffe600] bg-[#e60012] px-3 py-1 font-display text-xs uppercase tracking-wider text-white -skew-x-12"
            >
              <span className="inline-block skew-x-12">
                {t("deliverTo")}: {region.country}
              </span>
            </button>
          </li>
        </ul>
      </nav>
      <LocationDialog open={locOpen} onOpenChange={setLocOpen} />
    </header>
  );
}
