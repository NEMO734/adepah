import { Link } from "@tanstack/react-router";
import { Bike, Menu, User, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { useAuth } from "@/lib/auth";
import { useLogistics } from "@/lib/logisticsStore";

export function AppShell({ children }: { children: ReactNode }) {
  const { shipments, couriers } = useLogistics();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const alertCount =
    shipments.filter(
      (s) =>
        s.status === "CANCEL_REQUESTED_RTO" ||
        (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
    ).length + couriers.filter((c) => c.approvalStatus === "pending").length;

  const onlineCouriers = couriers.filter(
    (c) => c.approvalStatus === "approved" && c.isOnline && !c.busyTrackingId,
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      {/* Bold Coeur Crimson Brand Header */}
      <header className="sticky top-0 z-40 bg-gradient-to-r from-[#b50d28] via-[#C8102E] to-[#9b0b22] text-white shadow-md">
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

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1.5 text-sm font-semibold sm:flex">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              activeProps={{ className: "bg-white text-[#C8102E] shadow-sm" }}
              className="rounded-lg px-3.5 py-1.5 text-white transition hover:bg-white/15"
            >
              Track &amp; Ship
            </Link>

            <Link
              to="/courier"
              activeProps={{ className: "bg-white text-[#C8102E] shadow-sm" }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-white transition hover:bg-white/15"
            >
              <Bike className="size-4" />
              <span>Courier &amp; Profile</span>
              {onlineCouriers > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  {onlineCouriers}
                </span>
              )}
            </Link>

            <Link
              to="/ops"
              activeProps={{ className: "bg-white text-[#C8102E] shadow-sm" }}
              className="inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-white transition hover:bg-white/15"
            >
              <span>Staff &amp; Hubs</span>
              {alertCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-zinc-950 text-[11px] font-bold text-white">
                  {alertCount}
                </span>
              )}
            </Link>

            {user && (
              <Link
                to="/courier"
                className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/20 px-3 py-1 text-xs font-bold text-white hover:bg-black/30"
              >
                <User className="size-3.5" />
                <span className="max-w-[100px] truncate">{user.displayName}</span>
              </Link>
            )}
          </nav>

          {/* Mobile Hamburger */}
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
          <div className="border-t border-white/20 bg-[#8e0a20] px-4 py-3 sm:hidden">
            <div className="flex flex-col gap-2 text-sm font-semibold">
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2 text-white hover:bg-white/10"
              >
                Track &amp; Ship
              </Link>
              <Link
                to="/courier"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between rounded-md px-3 py-2 text-white hover:bg-white/10"
              >
                <span>Courier Workspace &amp; Profile</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-200">
                  {onlineCouriers} online
                </span>
              </Link>
              <Link
                to="/ops"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between rounded-md px-3 py-2 text-white hover:bg-white/10"
              >
                <span>Staff &amp; Warehouses</span>
                {alertCount > 0 && (
                  <span className="rounded-full bg-zinc-950 px-2 py-0.5 text-xs">{alertCount} pending</span>
                )}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t-4 border-[#C8102E] bg-zinc-950 py-8 text-xs text-zinc-300">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2 font-bold text-white">
            <span className="italic uppercase text-[#ff3b57]">COEUR</span>
            <span>Logistics · Multi-Hub Dispatch, Live Map &amp; Courier Network</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-white">Track &amp; Ship</Link>
            <Link to="/courier" className="hover:text-white">Courier &amp; Profile</Link>
            <Link to="/ops" className="hover:text-white">Staff &amp; Hubs</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
