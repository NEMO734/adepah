import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "fr" | "es";
export type Currency = "USD" | "EUR" | "GBP" | "GHS";

export const LANGS: { code: Lang; label: string }[] = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "es", label: "Español" },
];

/** Preset demo rates: 1 USD = rate. */
export const CURRENCIES: Record<Currency, { symbol: string; rate: number; locale: string }> = {
  USD: { symbol: "$", rate: 1, locale: "en-US" },
  EUR: { symbol: "€", rate: 0.92, locale: "de-DE" },
  GBP: { symbol: "£", rate: 0.79, locale: "en-GB" },
  GHS: { symbol: "₵", rate: 15.5, locale: "en-GH" },
};

export type RegionCode = "US" | "CA" | "GB" | "FR" | "ES" | "DE" | "GH" | "NG";

export const REGIONS: Record<RegionCode, { name: string; days: [number, number]; intl: boolean }> = {
  US: { name: "United States", days: [2, 3], intl: false },
  CA: { name: "Canada", days: [4, 6], intl: true },
  GB: { name: "United Kingdom", days: [5, 7], intl: true },
  FR: { name: "France", days: [5, 8], intl: true },
  ES: { name: "Spain", days: [5, 8], intl: true },
  DE: { name: "Germany", days: [5, 7], intl: true },
  GH: { name: "Ghana", days: [8, 12], intl: true },
  NG: { name: "Nigeria", days: [8, 14], intl: true },
};

export type Region = { country: RegionCode; zip: string };

const dict = {
  deliverTo: { en: "Deliver to", fr: "Livrer à", es: "Enviar a" },
  search: { en: "Search Marketly", fr: "Rechercher sur Marketly", es: "Buscar en Marketly" },
  courier: { en: "Courier", fr: "Livreur", es: "Repartidor" },
  returns: { en: "Returns", fr: "Retours", es: "Devoluciones" },
  andOrders: { en: "& Orders", fr: "et commandes", es: "y pedidos" },
  cart: { en: "Cart", fr: "Panier", es: "Carrito" },
  all: { en: "All", fr: "Tout", es: "Todo" },
  deals: { en: "Today's Deals", fr: "Offres du jour", es: "Ofertas del día" },
  yourOrders: { en: "Your Orders", fr: "Vos commandes", es: "Tus pedidos" },
  giftCards: { en: "Gift Cards", fr: "Cartes cadeaux", es: "Tarjetas regalo" },
  help: { en: "Customer Service", fr: "Service client", es: "Atención al cliente" },
  chooseLocation: { en: "Choose your location", fr: "Choisissez votre lieu", es: "Elige tu ubicación" },
  locationHint: {
    en: "Delivery options and speeds depend on where you are.",
    fr: "Les options de livraison dépendent de votre lieu.",
    es: "Las opciones de envío dependen de tu ubicación.",
  },
  country: { en: "Country / region", fr: "Pays / région", es: "País / región" },
  zip: { en: "Postal / ZIP code", fr: "Code postal", es: "Código postal" },
  apply: { en: "Apply", fr: "Appliquer", es: "Aplicar" },
  cancel: { en: "Cancel", fr: "Annuler", es: "Cancelar" },
  language: { en: "Language", fr: "Langue", es: "Idioma" },
  currency: { en: "Currency", fr: "Devise", es: "Moneda" },
  freeDelivery: { en: "Free delivery", fr: "Livraison gratuite", es: "Envío gratis" },
  deliveryFrom: { en: "Delivery from", fr: "Livraison dès", es: "Envío desde" },
  arrives: { en: "Arrives in", fr: "Arrive sous", es: "Llega en" },
  days: { en: "days", fr: "jours", es: "días" },
  noShip: {
    en: "Doesn't ship to",
    fr: "Pas de livraison vers",
    es: "No se envía a",
  },
  off: { en: "off", fr: "de remise", es: "dto." },
  backToTop: { en: "Back to top", fr: "Haut de page", es: "Volver arriba" },
  seeAllDeals: { en: "See all deals", fr: "Voir toutes les offres", es: "Ver todas las ofertas" },
  shopDeals: { en: "Shop the deals", fr: "Voir les offres", es: "Ver ofertas" },
  heroKicker: { en: "Big Fall Savings", fr: "Grandes économies d'automne", es: "Grandes ahorros de otoño" },
  heroTitle: {
    en: "Up to 60% off everyday essentials",
    fr: "Jusqu'à -60 % sur l'essentiel",
    es: "Hasta 60% de descuento en lo esencial",
  },
  heroBody: {
    en: "Free delivery on qualifying orders. New deals dropping every morning.",
    fr: "Livraison gratuite sur les commandes éligibles. Nouvelles offres chaque matin.",
    es: "Envío gratis en pedidos elegibles. Nuevas ofertas cada mañana.",
  },
  todaysDeals: { en: "Today's deals", fr: "Offres du jour", es: "Ofertas de hoy" },
  shopNow: { en: "Shop now", fr: "Acheter", es: "Comprar" },
} satisfies Record<string, Record<Lang, string>>;

export type TKey = keyof typeof dict;

type LocaleValue = {
  lang: Lang;
  setLang: (l: Lang) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  region: Region;
  setRegion: (r: Region) => void;
  t: (k: TKey) => string;
  money: (usd: number) => string;
};

const KEY = "marketly.locale.v1";
const Ctx = createContext<LocaleValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [region, setRegion] = useState<Region>({ country: "US", zip: "98101" });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (s) {
        if (s.lang in { en: 1, fr: 1, es: 1 }) setLang(s.lang);
        if (s.currency in CURRENCIES) setCurrency(s.currency);
        if (s.region?.country in REGIONS) setRegion(s.region);
      }
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify({ lang, currency, region }));
    if (ready) document.documentElement.lang = lang;
  }, [lang, currency, region, ready]);

  const t = useCallback((k: TKey) => dict[k][lang], [lang]);
  const money = useCallback(
    (usd: number) => {
      const c = CURRENCIES[currency];
      return new Intl.NumberFormat(c.locale, { style: "currency", currency }).format(usd * c.rate);
    },
    [currency],
  );

  return (
    <Ctx.Provider value={{ lang, setLang, currency, setCurrency, region, setRegion, t, money }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLocale() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLocale must be used inside LocaleProvider");
  return v;
}

export function Money({ value }: { value: number }) {
  return <>{useLocale().money(value)}</>;
}

/** Delivery estimate for a product in the selected region. */
export function deliveryInfo(region: Region, prime: boolean, regions?: string[]) {
  const r = REGIONS[region.country];
  const eligible = regions && regions.length ? regions.includes(region.country) : !r.intl || prime;
  return { eligible, days: r.days, regionName: r.name };
}
