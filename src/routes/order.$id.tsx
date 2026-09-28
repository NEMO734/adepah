import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { StoreHeader } from "@/components/StoreHeader";
import { Money } from "@/lib/locale";
import { STAGES, currentStage, etaSeconds, formatCountdown, progress, stageLabel, useStore } from "@/lib/store";

export const Route = createFileRoute("/order/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Tracking ${params.id} — Marketly` },
      { name: "description", content: "Live delivery tracking for your Marketly order." },
      { property: "og:title", content: `Tracking ${params.id} — Marketly` },
      { property: "og:description", content: "Live delivery tracking for your Marketly order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TrackingPage,
});

const PATH = "M 40 200 C 140 40, 260 260, 380 120 S 560 60, 660 180";

function TrackingPage() {
  const { id } = Route.useParams();
  const { orders, now, hydrated } = useStore();
  const order = orders.find((o) => o.id === id);

  if (!hydrated) return <div className="min-h-screen bg-background"><StoreHeader /></div>;
  if (!order)
    return (
      <div className="min-h-screen bg-background font-sans text-foreground">
        <StoreHeader />
        <main className="p-10 text-center"><p>Order not found.</p><Link to="/orders" className="text-price hover:underline">Your orders</Link></main>
      </div>
    );

  const stage = currentStage(order, now);
  const idx = STAGES.indexOf(stage);
  const p = progress(order, now);
  const eta = stage === "delivered" ? 0 : etaSeconds(order, now);

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1100px] px-3 py-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold">{stageLabel[stage]}</h1>
            <p className="text-sm text-muted-foreground">Order {order.id} · {order.speed} delivery to {order.customer.name}, {order.customer.address}, {order.customer.city}</p>
          </div>
          <div className="rounded-md bg-card px-4 py-2 text-right shadow-sm">
            <p className="text-xs text-muted-foreground">{stage === "delivered" ? "Arrived" : "Arriving in"}</p>
            <p className="font-display text-2xl font-bold text-price">{stage === "delivered" ? "✓" : formatCountdown(eta)}</p>
          </div>
        </div>

        <section className="mt-5 rounded-md bg-card p-4 shadow-sm">
          <svg viewBox="0 0 700 260" className="w-full">
            <path d={PATH} fill="none" className="stroke-border" strokeWidth={10} strokeLinecap="round" />
            <path d={PATH} fill="none" pathLength={1} strokeDasharray={`${p} 1`} className="stroke-accent" strokeWidth={10} strokeLinecap="round" style={{ transition: "stroke-dasharray 1s linear" }} />
            <circle cx={40} cy={200} r={12} className="fill-primary" />
            <text x={40} y={235} textAnchor="middle" className="fill-muted-foreground text-xs">Warehouse</text>
            <circle cx={660} cy={180} r={12} className="fill-deal" />
            <text x={660} y={215} textAnchor="middle" className="fill-muted-foreground text-xs">You</text>
            <Parcel p={p} />
          </svg>
          {order.courier && <p className="text-sm text-muted-foreground">Courier: <strong className="text-foreground">{order.courier}</strong></p>}
        </section>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <ol className="rounded-md bg-card p-5 shadow-sm">
            {STAGES.map((s, i) => {
              const ev = [...order.events].reverse().find((e) => e.stage === s);
              return (
                <li key={s} className="flex gap-3 pb-4 last:pb-0">
                  <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${i <= idx ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground"}`}>
                    {i <= idx ? <Check className="size-4" /> : i + 1}
                  </span>
                  <div className="text-sm">
                    <p className={i <= idx ? "font-semibold" : "text-muted-foreground"}>{stageLabel[s]}</p>
                    {ev && <p className="text-xs text-muted-foreground">{new Date(ev.at).toLocaleTimeString()} {ev.by === "courier" ? "· by courier" : ""}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="rounded-md bg-card p-5 shadow-sm">
            {order.items.map((it) => (
              <div key={it.productId} className="flex items-center gap-3 py-2 text-sm">
                <img src={it.image} alt="" width={56} height={56} className="size-14 rounded object-cover" />
                <span className="flex-1">{it.name} × {it.qty}</span>
                <span><Money value={it.price * it.qty} /></span>
              </div>
            ))}
            <p className="mt-2 border-t border-border pt-2 text-right font-display font-bold">Total <Money value={order.total} /></p>
            <Link to="/courier" className="mt-4 block text-center text-sm text-price hover:underline">Open the courier view (try it in another tab)</Link>
          </div>
        </div>
      </main>
    </div>
  );
}

function Parcel({ p }: { p: number }) {
  if (typeof document === "undefined") return null;
  const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
  el.setAttribute("d", PATH);
  const pt = el.getPointAtLength(el.getTotalLength() * p);
  return (
    <g transform={`translate(${pt.x} ${pt.y})`} style={{ transition: "transform 1s linear" }}>
      <rect x={-14} y={-14} width={28} height={28} rx={5} className="fill-price stroke-card" strokeWidth={3} />
      <text y={5} textAnchor="middle" fontSize={14}>📦</text>
    </g>
  );
}
