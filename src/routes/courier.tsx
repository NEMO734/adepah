import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { STAGES, currentStage, stageLabel, useStore, type Stage } from "@/lib/store";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/courier")({
  head: () => ({
    meta: [
      { title: "Courier dashboard — Marketly" },
      { name: "description", content: "Accept delivery jobs and update their status live." },
      { property: "og:title", content: "Courier dashboard — Marketly" },
      { property: "og:description", content: "Accept Marketly delivery jobs and update status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CourierPage,
});

const NEXT: Partial<Record<Stage, { to: Stage; label: string }>> = {
  placed: { to: "packed", label: "Mark packed" },
  packed: { to: "picked_up", label: "Accept & pick up" },
  picked_up: { to: "out_for_delivery", label: "Start delivery" },
  out_for_delivery: { to: "delivered", label: "Mark delivered" },
};

function CourierPage() {
  const { orders, now, courierAction, hydrated } = useStore();
  const [name, setName] = useState("Morgana (Phantom Courier)");
  const active = orders.filter((o) => currentStage(o, now) !== "delivered");
  const done = orders.filter((o) => currentStage(o, now) === "delivered");

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1060px] px-4 py-8">
        <div className="flex items-center gap-3">
          <P5Star className="size-7" spin />
          <RansomText text="COURIER DASHBOARD" as="h1" size="lg" />
        </div>

        <div className="p5-panel mt-5 p-5">
          <label className="flex flex-wrap items-center gap-3 font-display text-xs uppercase tracking-wider text-[#ffe600]">
            <span>Courier Callsign:</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="p5-input w-64 text-sm font-bold"
            />
          </label>
          <p className="mt-2 text-xs text-white/75">
            Actions here update the customer&apos;s tracking radar instantly (open it in another tab). Jobs auto-advance if you do nothing.
          </p>
        </div>

        <div className="mt-8 flex items-center gap-2">
          <P5Star className="size-5" />
          <h2 className="font-display text-xl uppercase tracking-wider text-[#ffe600]">
            Active jobs ({active.length})
          </h2>
        </div>

        {hydrated && active.length === 0 && (
          <div className="p5-panel mt-3 p-6 text-center">
            <p className="text-sm text-white/75">No jobs waiting. Place an order to create one.</p>
          </div>
        )}

        <div className="mt-4 space-y-4">
          {active.map((o) => {
            const st = currentStage(o, now);
            const next = NEXT[st];
            return (
              <div key={o.id} className="p5-panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="text-sm">
                    <p className="font-display text-lg uppercase tracking-wider text-white">
                      {o.id} · <span className="text-[#ffe600]">{o.speed}</span>
                    </p>
                    <p className="text-white/80">
                      {o.customer.name}, {o.customer.address}, {o.customer.city}
                    </p>
                    <p className="text-xs text-white/60">
                      {o.items.reduce((n, i) => n + i.qty, 0)} item(s)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-sm uppercase tracking-wider text-[#ffe600]">
                      ★ {stageLabel[st]}
                    </p>
                    {next && (
                      <button
                        onClick={() => {
                          playStamp();
                          courierAction(o.id, next.to, name);
                        }}
                        className="p5-btn-yellow mt-2 text-xs"
                      >
                        ▶ {next.label}
                      </button>
                    )}
                  </div>
                </div>

                {/* Segmented P5 Stage Bar */}
                <div className="mt-4 flex gap-1.5">
                  {STAGES.map((s, i) => (
                    <span
                      key={s}
                      className={`h-2.5 flex-1 -skew-x-12 border border-white/40 ${
                        i <= STAGES.indexOf(st) ? "bg-[#e60012]" : "bg-[#181418]"
                      }`}
                    />
                  ))}
                </div>
                <Link
                  to="/order/$id"
                  params={{ id: o.id }}
                  className="mt-3 inline-block font-display text-xs uppercase tracking-wider text-[#ffe600] hover:underline"
                >
                  ▶ Customer radar view
                </Link>
              </div>
            );
          })}
        </div>

        {done.length > 0 && (
          <div className="p5-panel mt-8 p-5">
            <h2 className="font-display text-lg uppercase tracking-wider text-[#ffe600]">
              Completed ({done.length})
            </h2>
            <ul className="mt-3 space-y-1.5 text-sm text-white/80">
              {done.map((o) => (
                <li key={o.id} className="flex items-center gap-2">
                  <span className="text-[#e60012]">★</span>
                  <span>
                    {o.id} — delivered to <strong>{o.customer.name}</strong>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
