import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or create an account — Marketly" },
      { name: "description", content: "Sign in to Marketly to save your cart, orders and personal picks." },
      { property: "og:title", content: "Sign in — Marketly" },
      { property: "og:description", content: "Save your cart, orders and personal picks on Marketly." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, roles, signOut } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"shopper" | "seller">("shopper");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg(error.message);
      navigate({ to: "/" });
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin, data: { display_name: name, role } },
      });
      setBusy(false);
      if (error) return setMsg(error.message);
      setMsg("Check your email to confirm your account, then sign in.");
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-sm px-3 py-10">
        {user ? (
          <div className="rounded-md bg-card p-6 shadow-sm">
            <h1 className="font-display text-2xl font-bold">Your account</h1>
            <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
            <p className="mt-1 text-sm">Role: <span className="font-semibold capitalize">{roles.join(", ") || "shopper"}</span></p>
            <div className="mt-5 flex gap-2">
              <Link to="/orders" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground">Your orders</Link>
              <button onClick={signOut} className="rounded-full border border-border px-4 py-2 text-sm">Sign out</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4 rounded-md bg-card p-6 shadow-sm">
            <h1 className="font-display text-2xl font-bold">{mode === "in" ? "Sign in" : "Create account"}</h1>
            {mode === "up" && (
              <label className="block text-sm font-medium">Your name
                <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded border border-border bg-background px-3 py-2" />
              </label>
            )}
            <label className="block text-sm font-medium">Email
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded border border-border bg-background px-3 py-2" />
            </label>
            <label className="block text-sm font-medium">Password
              <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded border border-border bg-background px-3 py-2" />
            </label>
            {mode === "up" && (
              <fieldset className="text-sm">
                <legend className="font-medium">I want to</legend>
                <div className="mt-1 flex gap-4">
                  <label className="flex items-center gap-1"><input type="radio" checked={role === "shopper"} onChange={() => setRole("shopper")} /> Shop</label>
                  <label className="flex items-center gap-1"><input type="radio" checked={role === "seller"} onChange={() => setRole("seller")} /> Sell</label>
                </div>
              </fieldset>
            )}
            {msg && <p className="rounded bg-secondary p-2 text-xs">{msg}</p>}
            <button disabled={busy} className="w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground disabled:opacity-50">
              {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
            </button>
            <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="w-full text-sm text-price hover:underline">
              {mode === "in" ? "New here? Create an account" : "Already have an account? Sign in"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
