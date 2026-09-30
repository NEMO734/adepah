import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";

import type { Product } from "@/data/catalog";
import { deliveryInfo, useLocale } from "@/lib/locale";

export function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star
          key={i}
          className={
            i < Math.round(rating) ? "size-3.5 fill-star text-star" : "size-3.5 text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

export function Price({ value }: { value: number }) {
  const { money } = useLocale();
  return <span className="font-display text-2xl leading-none text-price">{money(value)}</span>;
}

export function ProductCard({ product }: { product: Product }) {
  const { money, t, region } = useLocale();
  const d = deliveryInfo(region, product.prime, product.regions);
  return (
    <article className="group">
      <Link to="/product/$id" params={{ id: product.id }} className="block">
        <div className="overflow-hidden rounded bg-secondary">
          <img
            src={product.images[0]}
            alt={product.name}
            loading="lazy"
            width={1024}
            height={1024}
            className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
        {product.was ? (
          <span className="mt-2 inline-block rounded bg-deal px-2 py-0.5 text-xs font-bold text-primary-foreground">
            {Math.round((1 - product.price / product.was) * 100)}% {t("off")}
          </span>
        ) : null}
        <h3 className="mt-1 line-clamp-2 text-sm group-hover:text-price">{product.name}</h3>
      </Link>
      {product.shop ? (
        <p className="mt-0.5 text-xs text-muted-foreground">
          Sold by <span className="font-semibold text-foreground">{product.shop}</span>
        </p>
      ) : null}
      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Stars rating={product.rating} />
        <span>{product.reviews.toLocaleString()}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <Price value={product.price} />
        {product.was ? (
          <span className="text-xs text-muted-foreground line-through">{money(product.was)}</span>
        ) : null}
      </div>
      {d.eligible ? (
        <p className="text-xs text-muted-foreground">
          {product.prime ? t("freeDelivery") : `${t("deliveryFrom")} ${money(4.99)}`} ·{" "}
          {t("arrives")} {d.days[0]}–{d.days[1]} {t("days")}
        </p>
      ) : (
        <p className="text-xs font-semibold text-destructive">
          {t("noShip")} {d.regionName}
        </p>
      )}
    </article>
  );
}
