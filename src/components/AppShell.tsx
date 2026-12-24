import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useLogistics } from "@/lib/logisticsStore";

export function AppShell({ children }: { children: ReactNode }) {
  const { shipments } = useLogistics();
  const [menuOpen, setMenuOpen] = useState(false);

  const alertCount = shipments.filter(
    (s) =>
      s.status === "CANCEL_REQUESTED_RTO" ||
      (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      {/* Bold Top Brand Header (DHL-inspired clean bar in Coeur Crimson) */}
      <header className="sticky top-0 z-40 bg-[#C8102E] text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          {/* Bold Courier Wordmark */}
          <Link to="/" className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 font-extrabold tracking-tight text-xl sm:text-2xl italic uppercase">
              <span className="inline-flex flex-col gap-[3px]">
                <span className="block h-[2.5px] w-4 bg-white" />
                <span className="block h-[2.5px] w-3 bg-white/80" />
                <span className="block h-[2.5px] w-2 bg-white/60" />
              </span>
              COEUR
            </span>
            <span className="hidden border-l border-white/30 pl-2.5 text-xs font-semibold uppercase tracking-widest text-white/90 sm:inline">
              Logistics
            </span>
          </Link>

          {/* Simple 2-Page Desktop Navigation */}
          <nav className="hidden items-center gap-2 text-sm font-semibold sm:flex">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              activeProps={{ className: "bg-white text-[#C8102E]" }}
              className="rounded-md px-3.5 py-1.5 text-white transition hover:bg-white/15"
            >
              Customer Home
            </Link>
            <Link
              to="/ops"
              activeProps={{ className: "bg-white text-[#C8102E]" }}
              className="inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-white transition hover:bg-white/15"
            >
              <span>Staff &amp; Warehouses</span>
              {alertCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-bold text-white">
                  {alertCount}
                </span>
              )}
            </Link>
          </nav>

          {/* Mobile Hamburger (exact DHL top-right feel) */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            className="rounded-md p-1.5 text-white hover:bg-white/15 sm:hidden"
          >
            {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>

        {/* Mobile Menu Dropdown */}
        {menuOpen && (
          <div className="border-t border-white/20 bg-[#a50d25] px-4 py-3 sm:hidden">
            <div className="flex flex-col gap-2 text-sm font-semibold">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2 text-white hover:bg-white/10"
              >
                Customer Home (Track &amp; Ship)
              </Link>
              <Link
                to="/ops"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between rounded-md px-3 py-2 text-white hover:bg-white/10"
              >
                <span>Staff &amp; Warehouses</span>
                {alertCount > 0 && (
                  <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-xs">{alertCount} alert</span>
                )}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-zinc-200 bg-[#f6f6f7] py-8 text-xs text-zinc-600">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 font-bold text-zinc-900">
            <span className="italic uppercase text-[#C8102E]">COEUR</span>
            <span>Logistics · Ghana &amp; International Parcel Delivery</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-zinc-900">Track a Parcel</Link>
            <Link to="/ops" className="hover:text-zinc-900">Staff &amp; Warehouses</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
