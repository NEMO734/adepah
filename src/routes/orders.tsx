import { createFileRoute, Link } from "@tanstack/react-router";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { Money } from "@/lib/locale";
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
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1060px] px-4 py-8">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text="YOUR ORDERS" as="h1" size="lg" />
        </div>

        {hydrated && orders.length === 0 && (
          <div className="p5-panel mt-6 p-8 text-center">
            <p className="text-sm text-white/80">
              No orders yet.{" "}
              <Link
                to="/product/$id"
                params={{ id: "lumen-27-qhd-monitor" }}
                className="font-display uppercase tracking-wider text-[#ffe600] underline"
              >
                Buy the 27&quot; monitor
              </Link>{" "}
              to try it out.
            </p>
          </div>
        )}

        <div className="mt-6 space-y-4">
          {orders.map((o, idx) => (
            <Link
              key={o.id}
              to="/order/$id"
              params={{ id: o.id }}
              className={`p5-card flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap ${
                idx % 2 === 0 ? "-rotate-[0.3deg]" : "rotate-[0.3deg]"
              }`}
            >
              <img
                src={o.items[0]?.image}
                alt=""
                width={64}
                height={64}
                className="size-16 border-2 border-white object-cover -skew-x-3"
              />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-display text-lg uppercase tracking-wider text-white">
                  {o.id} ·{" "}
                  <span className="text-[#ffe600]">
                    <Money value={o.total} />
                  </span>
                </p>
                <p className="line-clamp-1 text-white/75">
                  {o.items.map((i) => i.name).join(", ")}
                </p>
              </div>
              <span className="border-2 border-white bg-[#e60012] px-3 py-1 font-display text-xs uppercase tracking-wider text-[#ffe600] -skew-x-6 shadow-[3px_3px_0_#000]">
                <span className="inline-block skew-x-6">▶ {stageLabel[currentStage(o, now)]}</span>
              </span>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
