import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Crown, Lock, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { getShopByOwner, listCreatorTiers, listSellerProducts } from "@/integrations/firebase/db";
import { Money } from "@/lib/locale";
import { rowToProduct, upsertLocal, type SellerRow } from "@/lib/sellerCatalog";
import { useStore } from "@/lib/store";
import { playStamp } from "@/lib/p5-sfx";
import type { CreatorTier } from "./seller-dashboard";

export const Route = createFileRoute("/creator/$id")({
  head: () => ({
    meta: [{ title: "Creator Page — Adepah" }],
  }),
  component: CreatorPublicPage,
});

type CreatorShop = {
  owner_id: string;
  name: string;
  tagline?: string | undefined;
  description: string;
  phone_verified?: boolean | undefined;
};

function CreatorPublicPage() {
  const { id } = Route.useParams();
  const { addToCart } = useStore();
  const navigate = useNavigate();
  const [shop, setShop] = useState<CreatorShop | null>(null);
  const [tiers, setTiers] = useState<CreatorTier[]>([]);
  const [packs, setPacks] = useState<SellerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [shopData, rows, tierRows] = await Promise.all([
        getShopByOwner(id),
        listSellerProducts(id),
        listCreatorTiers(id),
      ]);
      setShop(shopData);
      rows.forEach(upsertLocal);
      setPacks(rows);
      setTiers(tierRows);
      setLoading(false);
    })();
  }, [id]);

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 py-8">
        {loading ? (
          <p className="font-display text-lg uppercase text-white/75">Loading creator page…</p>
        ) : !shop ? (
          <div className="p5-panel p-10 text-center">
            <h1 className="font-display text-2xl uppercase text-[#ffe600]">Creator not found</h1>
            <Link to="/" className="p5-btn-primary mt-4">
              ▶ Back to Adepah
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Patreon-style Hero Banner */}
            <section className="p5-panel relative overflow-hidden p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 border-2 border-white bg-[#e60012] px-2.5 py-0.5 font-display text-xs uppercase text-[#ffe600] -skew-x-6">
                      <P5Star className="size-3.5" spin /> ADEPAH CREATOR
                    </span>
                    <span className="inline-flex items-center gap-1 border border-[#22c55e] bg-[#0b1f13] px-2 py-0.5 font-mono text-[11px] text-[#86efac]">
                      <CheckCircle2 className="size-3.5" /> VERIFIED SELLER
                    </span>
                  </div>
                  <RansomText text={shop.name} as="h1" size="lg" />
                  <p className="mt-2 max-w-2xl text-sm text-white/85">
                    {shop.tagline || shop.description || "Exclusive digital editing packs, presets, and monthly creator drops."}
                  </p>
                </div>
                <div className="text-right font-display text-xs uppercase text-white/75">
                  <p>{tiers.length} Membership Tier(s)</p>
                  <p className="text-[#ffe600]">{packs.length} Digital Pack(s) &amp; Items</p>
                </div>
              </div>
            </section>

            {/* Membership Tiers (Patreon Style) */}
            {tiers.length > 0 && (
              <section>
                <div className="mb-4 flex items-center gap-2">
                  <Crown className="size-5 text-[#ffe600]" />
                  <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
                    Choose Your Membership Tier
                  </h2>
                </div>
                <div className="grid gap-5 md:grid-cols-3">
                  {tiers.map((tier) => (
                    <div key={tier.id} className="p5-panel flex flex-col justify-between p-6">
                      <div>
                        <span className="inline-block bg-[#e60012] px-2.5 py-0.5 font-display text-xs uppercase text-[#ffe600] -skew-x-6">
                          {tier.badge}
                        </span>
                        <h3 className="mt-3 font-display text-2xl uppercase text-white">{tier.name}</h3>
                        <p className="mt-1 font-display text-3xl text-[#ffe600]">
                          <Money value={tier.price} />
                          <span className="text-xs text-white/65"> / month</span>
                        </p>
                        {tier.description && <p className="mt-2 text-xs text-white/80">{tier.description}</p>}
                        <ul className="mt-4 space-y-2 border-t border-white/20 pt-4 text-xs text-white/90">
                          {tier.perks.map((perk, idx) => (
                            <li key={idx}>★ {perk}</li>
                          ))}
                        </ul>
                      </div>
                      <Link to="/checkout" className="p5-btn-yellow mt-6 w-full text-center text-xs">
                        ▶ Join via Mobile Money
                      </Link>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Digital Editing Packs Vault */}
            <section>
              <div className="mb-4 flex items-center gap-2">
                <ShoppingBag className="size-5 text-[#ffe600]" />
                <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
                  Editing Packs &amp; Digital Vault
                </h2>
              </div>
              {packs.length === 0 ? (
                <div className="p5-panel p-8 text-center text-sm text-white/75">
                  No packs dropped yet — check back soon!
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {packs.map((row) => {
                    const prod = rowToProduct(row);
                    return (
                      <div key={row.id} className="p5-panel flex flex-col justify-between overflow-hidden">
                        <div>
                          <div className="relative aspect-[16/10] bg-[#080709]">
                            <img src={prod.images[0]} alt={prod.name} className="size-full object-cover" />
                            <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 border border-white bg-[#e60012] px-2 py-0.5 font-display text-[10px] uppercase text-[#ffe600] -skew-x-6">
                              <Lock className="size-3" /> UNLOCKS AFTER MOMO
                            </span>
                          </div>
                          <div className="p-4">
                            <Link to="/product/$id" params={{ id: prod.id }} className="font-display text-base uppercase text-white hover:text-[#ffe600]">
                              {prod.name}
                            </Link>
                            {prod.fileFormat && (
                              <p className="mt-1 font-mono text-[11px] text-white/70">{prod.fileFormat}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-white/20 p-4">
                          <span className="font-display text-xl text-[#ffe600]">
                            <Money value={prod.price} />
                          </span>
                          <button
                            onClick={() => {
                              playStamp();
                              addToCart(prod.id, 1);
                              navigate({ to: "/checkout" });
                            }}
                            className="p5-btn-primary text-xs"
                          >
                            Buy Pack
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
