import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { STAGES, currentStage, stageLabel, useStore, type Stage } from "@/lib/store";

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
  const [name, setName] = useState("Sam (demo courier)");
  const active = orders.filter((o) => currentStage(o, now) !== "delivered");
  const done = orders.filter((o) => currentStage(o, now) === "delivered");

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-[1000px] px-3 py-6">
        <h1 className="font-display text-2xl font-bold">Courier dashboard</h1>
        <label className="mt-2 block text-sm">Your name <input value={name} onChange={(e) => setName(e.target.value)} className="ml-2 rounded border border-border bg-background px-2 py-1" /></label>
        <p className="mt-1 text-xs text-muted-foreground">Actions here update the customer's tracking page instantly (open it in another tab). Jobs auto-advance if you do nothing.</p>

        <h2 className="mt-6 font-display text-lg font-bold">Active jobs ({active.length})</h2>
        {hydrated && active.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No jobs waiting. Place an order to create one.</p>}
        <div className="mt-2 space-y-3">
          {active.map((o) => {
            const st = currentStage(o, now);
            const next = NEXT[st];
            return (
              <div key={o.id} className="rounded-md bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <p className="font-semibold">{o.id} · {o.speed}</p>
                    <p className="text-muted-foreground">{o.customer.name}, {o.customer.address}, {o.customer.city}</p>
                    <p className="text-muted-foreground">{o.items.reduce((n, i) => n + i.qty, 0)} item(s)</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-price">{stageLabel[st]}</p>
                    {next && (
                      <button onClick={() => courierAction(o.id, next.to, name)} className="mt-2 rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-accent-foreground">
                        {next.label}
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex gap-1">
                  {STAGES.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded ${i <= STAGES.indexOf(st) ? "bg-accent" : "bg-secondary"}`} />)}
                </div>
                <Link to="/order/$id" params={{ id: o.id }} className="mt-2 inline-block text-xs text-price hover:underline">Customer view</Link>
              </div>
            );
          })}
        </div>

        {done.length > 0 && (
          <>
            <h2 className="mt-6 font-display text-lg font-bold">Completed ({done.length})</h2>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {done.map((o) => <li key={o.id}>{o.id} — delivered to {o.customer.name}</li>)}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
