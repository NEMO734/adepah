import { createFileRoute, Link } from "@tanstack/react-router";

import { StoreHeader } from "@/components/StoreHeader";
import { formatUSD } from "@/data/catalog";
import { currentStage, stageLabel, useStore } from "@/lib/store";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "Your orders — Marketly" },
      { name: "description", content: "See all your Marketly orders and their delivery status." },
      { property: "og:title", content: "Your orders — Marketly" },
      { property: "og:description", content: "Your Marketly orders and delivery status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});

function OrdersPage() {
  const { orders, now, hydrated } = useStore();
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1000px] px-3 py-6">
        <h1 className="font-display text-2xl font-bold">Your orders</h1>
        {hydrated && orders.length === 0 && (
          <p className="mt-6 text-sm text-muted-foreground">No orders yet. <Link to="/product/$id" params={{ id: "lumen-27-qhd-monitor" }} className="text-price hover:underline">Buy the 27" monitor</Link> to try it out.</p>
        )}
        <div className="mt-4 space-y-3">
          {orders.map((o) => (
            <Link key={o.id} to="/order/$id" params={{ id: o.id }} className="flex items-center gap-4 rounded-md bg-card p-4 shadow-sm hover:ring-2 hover:ring-accent">
              <img src={o.items[0]?.image} alt="" width={64} height={64} className="size-16 rounded object-cover" />
              <div className="flex-1 text-sm">
                <p className="font-semibold">{o.id} · {formatUSD(o.total)}</p>
                <p className="line-clamp-1 text-muted-foreground">{o.items.map((i) => i.name).join(", ")}</p>
              </div>
              <span className="text-sm font-semibold text-price">{stageLabel[currentStage(o, now)]}</span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
