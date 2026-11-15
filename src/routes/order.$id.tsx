import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Stamp, P5Star } from "@/components/p5/P5StarBurst";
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

  if (!hydrated)
    return (
      <div className="min-h-screen bg-background">
        <StoreHeader />
      </div>
    );
  if (!order)
    return (
      <div className="min-h-screen font-sans text-foreground">
        <StoreHeader />
        <main className="mx-auto max-w-xl p-10 text-center">
          <div className="p5-panel p-8">
            <p className="font-display text-xl uppercase">Order not found.</p>
            <Link to="/orders" className="p5-btn-primary mt-4">
              ▶ Your orders
            </Link>
          </div>
        </main>
      </div>
    );

  const stage = currentStage(order, now);
  const idx = STAGES.indexOf(stage);
  const p = progress(order, now);
  const eta = stage === "delivered" ? 0 : etaSeconds(order, now);

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1160px] px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 border-2 border-white bg-[#e60012] px-2.5 py-0.5 font-display text-xs uppercase tracking-widest text-[#ffe600] -rotate-1">
              <P5Star className="size-3.5" spin /> LIVE INFILTRATION ROUTE RADAR
            </div>
            <RansomText text={stageLabel[stage]} as="h1" size="lg" />
            <p className="mt-2 text-sm text-white/80">
              Order <strong className="text-[#ffe600]">{order.id}</strong> · {order.speed} delivery to{" "}
              {order.customer.name}, {order.customer.address}, {order.customer.city}
            </p>
          </div>

          <div className="p5-panel px-5 py-3 text-right">
            <p className="font-display text-xs uppercase tracking-widest text-white/75">
              {stage === "delivered" ? "MISSION COMPLETE" : "ARRIVING IN"}
            </p>
            <p className="font-display text-3xl text-[#ffe600]">
              {stage === "delivered" ? "★ DELIVERED ★" : formatCountdown(eta)}
            </p>
          </div>
        </div>

        {/* Mementos / Infiltration Route SVG Radar */}
        <section className="p5-panel relative mt-6 overflow-hidden p-5">
          {stage === "delivered" && (
            <div className="absolute top-4 right-4 z-20">
              <P5Stamp label="MISSION COMPLETE" sub="PACKAGE DELIVERED" />
            </div>
          )}

          <svg viewBox="0 0 700 260" className="w-full bg-[#070608] border-2 border-white/30">
            {/* Radar Tactical Grid Lines */}
            <defs>
              <pattern id="p5-grid" width="35" height="35" patternUnits="userSpaceOnUse">
                <path d="M 35 0 L 0 0 0 35" fill="none" stroke="rgba(230,0,18,0.18)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="700" height="260" fill="url(#p5-grid)" />

            {/* Base Route Track */}
            <path
              d={PATH}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth={12}
              strokeLinecap="square"
              strokeDasharray="10 6"
            />

            {/* Active Crimson & Yellow Route Slash */}
            <path
              d={PATH}
              fill="none"
              pathLength={1}
              strokeDasharray={`${p} 1`}
              stroke="#e60012"
              strokeWidth={12}
              strokeLinecap="square"
              style={{ transition: "stroke-dasharray 1s linear" }}
            />
            <path
              d={PATH}
              fill="none"
              pathLength={1}
              strokeDasharray={`${p} 1`}
              stroke="#ffe600"
              strokeWidth={4}
              strokeLinecap="square"
              style={{ transition: "stroke-dasharray 1s linear" }}
            />

            {/* Origin Node: Warehouse */}
            <polygon
              points="40,184 54,200 40,216 26,200"
              fill="#e60012"
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text
              x={45}
              y={242}
              textAnchor="middle"
              className="fill-white font-display text-xs uppercase tracking-wider"
            >
              Warehouse
            </text>

            {/* Target Node: You */}
            <polygon
              points="660,162 666,174 678,176 668,184 671,196 660,189 649,196 652,184 642,176 654,174"
              fill="#ffe600"
              stroke="#080808"
              strokeWidth="2.5"
            />
            <text
              x={660}
              y={222}
              textAnchor="middle"
              className="fill-[#ffe600] font-display text-xs uppercase tracking-wider"
            >
              ★ You
            </text>

            <Parcel p={p} />
          </svg>

          {order.courier && (
            <p className="mt-3 font-display text-xs uppercase tracking-wider text-white/80">
              Assigned Courier: <strong className="text-[#ffe600]">{order.courier}</strong>
            </p>
          )}
        </section>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {/* Mission Timeline */}
          <ol className="p5-panel space-y-4 p-6">
            {STAGES.map((s, i) => {
              const ev = [...order.events].reverse().find((e) => e.stage === s);
              const reached = i <= idx;
              return (
                <li key={s} className="flex items-start gap-3">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center border-2 font-display text-xs -skew-x-6 ${
                      reached
                        ? "border-white bg-[#e60012] text-[#ffe600] shadow-[3px_3px_0_#000]"
                        : "border-white/30 bg-[#141114] text-white/50"
                    }`}
                  >
                    {reached ? <Check className="size-4 skew-x-6" /> : <span className="skew-x-6">{i + 1}</span>}
                  </span>
                  <div className="text-sm">
                    <p
                      className={`font-display text-base uppercase tracking-wider ${
                        reached ? "text-[#ffe600]" : "text-white/50"
                      }`}
                    >
                      {stageLabel[s]}
                    </p>
                    {ev && (
                      <p className="text-xs text-white/65">
                        {new Date(ev.at).toLocaleTimeString()} {ev.by === "courier" ? "· by courier" : ""}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Order Manifest */}
          <div className="p5-panel flex flex-col justify-between p-6">
            <div className="space-y-3">
              {order.items.map((it) => (
                <div
                  key={it.productId}
                  className="flex items-center gap-3 border-b border-white/20 pb-3 text-sm last:border-0"
                >
                  <img
                    src={it.image}
                    alt=""
                    width={56}
                    height={56}
                    className="size-14 border-2 border-white object-cover"
                  />
                  <span className="flex-1 font-bold">
                    {it.name} × {it.qty}
                  </span>
                  <span className="font-display text-base text-[#ffe600]">
                    <Money value={it.price * it.qty} />
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t-2 border-white pt-4">
              <p className="flex items-baseline justify-between font-display text-xl">
                <span>Total</span>
                <span className="border-2 border-[#080808] bg-[#ffe600] px-2.5 py-0.5 text-[#080808] -skew-x-6">
                  <Money value={order.total} />
                </span>
              </p>
              <Link
                to="/courier"
                className="p5-btn-secondary mt-4 w-full text-xs"
              >
                ▶ Open the courier view (try it in another tab)
              </Link>
            </div>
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
      <polygon
        points="-18,-14 18,-14 14,14 -14,14"
        fill="#ffe600"
        stroke="#080808"
        strokeWidth={3}
      />
      <text y={5} textAnchor="middle" fontSize={14}>
        📦
      </text>
    </g>
  );
}
