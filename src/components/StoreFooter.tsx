import { Link } from "@tanstack/react-router";

import { useLocale } from "@/lib/locale";

const cols: { h: string; i: [string, string][] }[] = [
  { h: "Get to know us", i: [["About Marketly", "about"], ["Careers", "careers"], ["Press", "press"], ["Sustainability", "sustainability"]] },
  { h: "Make money with us", i: [["Sell products", "sell"], ["Become an affiliate", "affiliate"], ["Advertise", "advertise"], ["Self-publish", "self-publish"]] },
  { h: "Payment products", i: [["Marketly Card", "card"], ["Shop with points", "points"], ["Reload balance", "reload"], ["Gift cards", "gift-cards"]] },
  { h: "Let us help you", i: [["Your account", "account"], ["Your orders", "@orders"], ["Shipping rates", "shipping"], ["Returns", "returns"]] },
];

export function StoreFooter() {
  const { t } = useLocale();
  return (
    <footer className="bg-primary text-primary-foreground">
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="w-full bg-nav py-3 text-sm font-medium text-nav-foreground hover:brightness-110"
      >
        {t("backToTop")}
      </button>
      <div className="mx-auto grid max-w-[1500px] gap-8 px-6 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {cols.map((col) => (
          <div key={col.h}>
            <h3 className="font-display text-sm font-bold">{col.h}</h3>
            <ul className="mt-3 space-y-2 text-sm text-primary-foreground/75">
              {col.i.map(([label, slug]) => (
                <li key={label}>
                  {slug === "@orders" ? (
                    <Link to="/orders" className="hover:underline">{label}</Link>
                  ) : (
                    <Link to="/info/$slug" params={{ slug }} className="hover:underline">{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-primary-foreground/15 py-6 text-center text-xs text-primary-foreground/60">
        <Link to="/" className="font-display text-lg font-extrabold text-primary-foreground">
          marketly<span className="text-accent">.</span>
        </Link>
        <p className="mt-2">© 2026 Marketly — a fictional demo storefront.</p>
      </div>
    </footer>
  );
}
