import { Link } from "@tanstack/react-router";
import { Star } from "lucide-react";

import type { Product } from "@/data/catalog";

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
  const [d, c] = value.toFixed(2).split(".");
  return (
    <span className="text-price">
      <span className="align-super text-xs">$</span>
      <span className="font-display text-2xl leading-none">{d}</span>
      <span className="align-super text-xs">{c}</span>
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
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
            {Math.round((1 - product.price / product.was) * 100)}% off
          </span>
        ) : null}
        <h3 className="mt-1 line-clamp-2 text-sm group-hover:text-price">{product.name}</h3>
      </Link>
      <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
        <Stars rating={product.rating} />
        <span>{product.reviews.toLocaleString()}</span>
      </div>
      <div className="mt-1 flex items-baseline gap-2">
        <Price value={product.price} />
        {product.was ? (
          <span className="text-xs text-muted-foreground line-through">${product.was.toFixed(2)}</span>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        {product.prime ? "Free delivery" : "Delivery from $4.99"}
      </p>
    </article>
  );
}
