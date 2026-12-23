import { Link } from "@tanstack/react-router";
import { Box, Building2, Compass, Database, LogIn, PlusCircle, Truck, User } from "lucide-react";
import type { ReactNode } from "react";

import { getBackendStatusLabel } from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";
import { useLogistics } from "@/lib/logisticsStore";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isDemoMode } = useAuth();
  const { shipments } = useLogistics();

  const alertCount = shipments.filter(
    (s) =>
      s.status === "CANCEL_REQUESTED_RTO" ||
      (s.status === "REROUTED" && s.rerouteAlert && !s.rerouteAlert.acknowledgedByDriver),
  ).length;

  return (
    <div className="coeur-grid-bg min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#090d16]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400">
              <Box className="size-5" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">Coeur Logistics</span>
                <span className="hidden rounded border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 sm:inline">
                  MULTI-HUB
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-400">
                {getBackendStatusLabel()} · R2 Media
              </p>
            </div>
          </Link>

          {/* Main 3-Portal Switcher */}
          <nav className="flex flex-wrap items-center gap-1.5 text-sm">
            <Link
              to="/"
              activeProps={{ className: "bg-sky-500/15 text-sky-300 border-sky-500/40" }}
              activeOptions={{ exact: true }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              <Compass className="size-4" />
              <span>Track</span>
            </Link>

            <Link
              to="/ship"
              activeProps={{ className: "bg-sky-500/15 text-sky-300 border-sky-500/40" }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              <PlusCircle className="size-4" />
              <span>Book Delivery</span>
            </Link>

            <Link
              to="/ops"
              activeProps={{ className: "bg-sky-500/15 text-sky-300 border-sky-500/40" }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              <Building2 className="size-4" />
              <span>Ops &amp; Warehouses</span>
            </Link>

            <Link
              to="/driver"
              activeProps={{ className: "bg-sky-500/15 text-sky-300 border-sky-500/40" }}
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-transparent px-3 py-1.5 font-medium text-slate-300 transition hover:bg-slate-800/70 hover:text-white"
            >
              <Truck className="size-4" />
              <span>Driver App</span>
              {alertCount > 0 && (
                <span className="ml-0.5 flex size-5 items-center justify-center rounded-full bg-rose-500 font-mono text-[10px] font-bold text-white">
                  {alertCount}
                </span>
              )}
            </Link>
          </nav>

          {/* Account / Demo Mode Pill */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] lg:inline-flex ${
                isDemoMode
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                  : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              }`}
            >
              <Database className="size-3" />
              {isDemoMode ? "Demo Storage" : "Firebase Live"}
            </span>

            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              {user ? <User className="size-3.5 text-sky-400" /> : <LogIn className="size-3.5 text-sky-400" />}
              <span>{user ? `${user.displayName} (${user.role})` : "Sign In"}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">{children}</main>

      <footer className="border-t border-slate-800/80 bg-[#070b13] py-5 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4">
          <span>© {new Date().getFullYear()} Coeur Logistics · Multi-Hub Dispatch &amp; Chain-of-Custody Engine</span>
          <span className="font-mono text-[11px] text-slate-400">
            Firebase Firestore + Cloudflare R2 Ready
          </span>
        </div>
      </footer>
    </div>
  );
}
