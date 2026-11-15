import { Link } from "@tanstack/react-router";

import type { Product } from "@/data/catalog";
import { deliveryInfo, useLocale } from "@/lib/locale";
import { P5BurstBadge } from "@/components/p5/P5StarBurst";

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const filled = i < Math.round(rating);
        return (
          <svg
            key={i}
            viewBox="0 0 24 24"
            className={`size-3 sm:size-3.5 ${filled ? "text-[#ffe600]" : "text-white/25"}`}
            aria-hidden="true"
          >
            <polygon
              points="12,1 15,8.5 23,9.2 17,14.5 19,22.5 12,18 5,22.5 7,14.5 1,9.2 9,8.5"
              fill="currentColor"
              stroke="#080808"
              strokeWidth="1.2"
            />
          </svg>
        );
      })}
    </span>
  );
}

export function Price({ value }: { value: number }) {
  const { money } = useLocale();
  return (
    <span className="inline-block -skew-x-6 border-2 border-[#080808] bg-[#ffe600] px-1.5 py-0.5 sm:px-2 font-display text-xl sm:text-2xl leading-none text-[#080808] shadow-[3px_3px_0_#e60012] transition-colors duration-200 group-hover:bg-[#e60012] group-hover:text-white group-hover:border-white group-hover:shadow-[3px_3px_0_#ffe600]">
      {money(value)}
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const { money, t, region } = useLocale();
  const d = deliveryInfo(region, product.prime, product.regions);
  const discountPct = product.was ? Math.round((1 - product.price / product.was) * 100) : 0;

  return (
    <article className="p5-card group relative flex min-w-0 flex-col justify-between p-2.5 pt-5 sm:p-3.5 sm:pt-5">
      {/* Interactive Unclipped Discount Starburst Badge */}
      {product.was ? (
        <div className="absolute -top-3.5 right-1.5 sm:right-2 z-30">
          <P5BurstBadge variant="crimson">
            ★ {discountPct}% {t("off")}
          </P5BurstBadge>
        </div>
      ) : null}

      <div className="min-w-0">
        <Link to="/product/$id" params={{ id: product.id }} className="block">
          {/* Themed Color-Shifting Image Frame */}
          <div className="p5-img-frame">
            <img
              src={product.images[0]}
              alt={product.name}
              loading="lazy"
              width={1024}
              height={1024}
              className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105 group-hover:rotate-1"
            />
          </div>

          <h3 className="mt-2.5 sm:mt-3 line-clamp-2 break-words font-sans text-xs sm:text-sm font-bold text-white transition-colors duration-200 group-hover:text-[#ffe600]">
            {product.name}
          </h3>
        </Link>

        {product.shop ? (
          <p className="mt-1 truncate text-[11px] sm:text-xs text-white/70">
            Sold by{" "}
            <span className="border-b border-[#e60012] font-bold text-white">{product.shop}</span>
          </p>
        ) : null}

        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] sm:text-xs text-white/75">
          <Stars rating={product.rating} />
          <span className="font-mono font-semibold leading-none">({product.reviews.toLocaleString()})</span>
        </div>
      </div>

      <div className="mt-2.5 sm:mt-3 min-w-0 border-t border-white/20 pt-2.5">
        <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
          <Price value={product.price} />
          {product.was ? (
            <span className="font-mono text-[11px] sm:text-xs font-semibold text-white/55 line-through">
              {money(product.was)}
            </span>
          ) : null}
        </div>

        {d.eligible ? (
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] leading-snug font-medium text-white/80">
            {product.prime ? (
              <span className="inline-block -skew-x-6 bg-[#e60012] px-1.5 py-0.5 font-display text-[10px] leading-none uppercase tracking-wider text-white">
                {t("freeDelivery")}
              </span>
            ) : (
              <span>{`${t("deliveryFrom")} ${money(4.99)} · `}</span>
            )}
            <span className="text-white/70">
              {t("arrives")} {d.days[0]}–{d.days[1]} {t("days")}
            </span>
          </p>
        ) : (
          <p className="mt-2 inline-block bg-[#e60012] px-2 py-0.5 font-display text-[10px] sm:text-[11px] uppercase tracking-wider text-white">
            ✕ {t("noShip")} {d.regionName}
          </p>
        )}
      </div>
    </article>
  );
}
