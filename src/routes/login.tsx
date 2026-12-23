import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LogOut, ShieldCheck, User } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/AppShell";
import type { UserRole } from "@/integrations/firebase/db";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [{ title: "Sign In & Role Access — Coeur Logistics" }],
  }),
  component: LoginPage,
});

const ROLES: { value: UserRole; label: string; desc: string }[] = [
  { value: "customer", label: "Customer", desc: "Book deliveries, track live, request reroutes/cancellations" },
  { value: "driver", label: "Driver", desc: "Scan pickups, upload R2 proof-of-delivery, handle RTO & reroutes" },
  { value: "warehouse_manager", label: "Warehouse Manager", desc: "Manage hubs, shelf capacity, and bay dispatches" },
  { value: "admin", label: "Ops Admin", desc: "Full access across hubs, dispatch ledger, and exception overrides" },
];

function LoginPage() {
  const { user, isDemoMode, signIn, signUp, switchDemoRole, signOut } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("admin");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const res =
      mode === "in"
        ? await signIn(email, password)
        : await signUp({ email, password, displayName, role });
    setBusy(false);
    if (res.error) return setErr(res.error);
    navigate({ to: role === "driver" ? "/driver" : role === "customer" ? "/" : "/ops" });
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-6">
        {isDemoMode && (
          <div className="coeur-card border-amber-500/30 bg-amber-500/5 p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <ShieldCheck className="size-4" /> Local Demo Mode — 1-Click Role Switcher
            </div>
            <p className="mt-1.5 text-xs text-slate-300">
              Firebase keys aren&apos;t in <code className="font-mono text-amber-200">.env</code> yet, so you can
              instantly switch roles to test every portal. Drop your Firebase keys in anytime for live Auth.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => switchDemoRole(r.value)}
                  className={`rounded-lg border p-2.5 text-left text-xs transition ${
                    user?.role === r.value
                      ? "border-sky-400 bg-sky-500/15 text-white"
                      : "border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <p className="font-semibold">{r.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{r.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {user && (
          <div className="coeur-card p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-sky-500/15 text-sky-400">
                  <User className="size-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">{user.displayName}</p>
                  <p className="font-mono text-xs text-slate-400">
                    {user.email} · role: <span className="text-sky-300">{user.role}</span>
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => void signOut()} className="coeur-btn-secondary text-xs">
                <LogOut className="size-3.5" /> Sign Out
              </button>
            </div>
          </div>
        )}

        <form onSubmit={submit} className="coeur-card space-y-4 p-6">
          <h1 className="text-lg font-bold text-white">
            {mode === "in" ? "Sign in to Coeur Logistics" : "Create Operator / Customer Account"}
          </h1>

          {mode === "up" && (
            <label className="block text-xs text-slate-300">
              Full Name
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="coeur-input mt-1"
              />
            </label>
          )}

          <label className="block text-xs text-slate-300">
            Email
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="coeur-input mt-1"
              placeholder="you@coeur.logistics"
            />
          </label>

          <label className="block text-xs text-slate-300">
            Password
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="coeur-input mt-1"
            />
          </label>

          {mode === "up" && (
            <label className="block text-xs text-slate-300">
              Role
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="coeur-input mt-1"
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value} className="bg-slate-900">
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {err && <p className="text-xs font-medium text-rose-400">{err}</p>}

          <button type="submit" disabled={busy} className="coeur-btn-primary w-full py-2.5">
            {busy ? "Please wait…" : mode === "in" ? "Sign In" : "Create Account"}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === "in" ? "up" : "in");
              setErr("");
            }}
            className="w-full text-center text-xs text-sky-400 hover:underline"
          >
            {mode === "in" ? "Need an account? Create one" : "Already have an account? Sign in"}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
