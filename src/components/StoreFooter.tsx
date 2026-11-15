import { Link } from "@tanstack/react-router";
import { ArrowUp } from "lucide-react";

import { useLocale } from "@/lib/locale";
import { P5Star } from "@/components/p5/P5StarBurst";
import { RansomText } from "@/components/p5/RansomText";

const cols: { h: string; code: string; i: [string, string][] }[] = [
  {
    h: "Get to know us",
    code: "01",
    i: [
      ["About Marketly", "about"],
      ["Careers", "careers"],
      ["Press", "press"],
      ["Sustainability", "sustainability"],
    ],
  },
  {
    h: "Make money with us",
    code: "02",
    i: [
      ["Sell products", "sell"],
      ["Become an affiliate", "affiliate"],
      ["Advertise", "advertise"],
      ["Self-publish", "self-publish"],
    ],
  },
  {
    h: "Payment products",
    code: "03",
    i: [
      ["Marketly Card", "card"],
      ["Shop with points", "points"],
      ["Reload balance", "reload"],
      ["Gift cards", "gift-cards"],
    ],
  },
  {
    h: "Let us help you",
    code: "04",
    i: [
      ["Your account", "account"],
      ["Your orders", "@orders"],
      ["Shipping rates", "shipping"],
      ["Returns", "returns"],
    ],
  },
];

export function StoreFooter() {
  const { t } = useLocale();
  return (
    <footer className="relative mt-16 border-t-4 border-white bg-[#080808] text-white p5-halftone">
      {/* Skewed Crimson Back-to-Top Slash */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="group flex w-full items-center justify-center gap-2 border-b-4 border-white bg-[#e60012] py-3 font-display text-sm uppercase tracking-widest text-white transition-colors hover:bg-[#ffe600] hover:text-[#080808]"
      >
        <ArrowUp className="size-4 transition-transform group-hover:-translate-y-1" />
        <span>{t("backToTop")}</span>
        <ArrowUp className="size-4 transition-transform group-hover:-translate-y-1" />
      </button>

      <div className="mx-auto grid max-w-[1500px] gap-6 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {cols.map((col) => (
          <div
            key={col.h}
            className="p5-card relative bg-[#110e12] p-5"
          >
            <span className="absolute -top-3 right-3 border-2 border-white bg-[#e60012] px-2 py-0.5 font-display text-xs text-[#ffe600] -rotate-6">
              #{col.code}
            </span>
            <h3 className="inline-block border-b-2 border-[#ffe600] pb-1 font-display text-base uppercase tracking-wider text-white">
              {col.h}
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-white/80">
              {col.i.map(([label, slug]) => (
                <li key={label}>
                  {slug === "@orders" ? (
                    <Link
                      to="/orders"
                      className="group inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-[#ffe600]"
                    >
                      <span className="text-[#e60012] transition-transform group-hover:translate-x-1">▶</span>
                      {label}
                    </Link>
                  ) : (
                    <Link
                      to="/info/$slug"
                      params={{ slug }}
                      className="group inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-[#ffe600]"
                    >
                      <span className="text-[#e60012] transition-transform group-hover:translate-x-1">▶</span>
                      {label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* Bottom Calling Card Signature Bar */}
      <div className="border-t-2 border-white/30 bg-[#050405] py-8 text-center">
        <div className="flex items-center justify-center gap-3">
          <P5Star className="size-6" spin />
          <Link to="/" className="inline-block">
            <RansomText text="MARKETLY" size="sm" as="span" />
          </Link>
          <P5Star className="size-6" spin />
        </div>
        <p className="mt-3 font-display text-xs uppercase tracking-widest text-white/60">
          © 2026 Marketly — Take Your Deals · All Rights Reserved
        </p>
      </div>
    </footer>
  );
}
