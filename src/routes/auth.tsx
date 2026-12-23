import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { StoreHeader } from "@/components/StoreHeader";
import { RansomText } from "@/components/p5/RansomText";
import { P5Star } from "@/components/p5/P5StarBurst";
import { useAuth, type Role } from "@/lib/auth";
import { playStamp } from "@/lib/p5-sfx";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or create an account — Adepah" },
      { name: "description", content: "Sign in to Adepah to save your cart, orders and personal picks." },
      { property: "og:title", content: "Sign in — Adepah" },
      { property: "og:description", content: "Save your cart, orders and personal picks on Adepah." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { user, roles, isDemoMode, signIn, signUp, signOut } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("shopper");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const res = await signIn(email, password);
      setBusy(false);
      if (res.error) return setMsg(res.error);
      playStamp();
      navigate({ to: "/" });
    } else {
      const res = await signUp({ email, password, displayName: name, role });
      setBusy(false);
      if (res.error) return setMsg(res.error);
      playStamp();
      if (isDemoMode) {
        navigate({ to: "/" });
      } else {
        setMsg(res.message || "Check your email to confirm your account, then sign in.");
      }
    }
  };

  return (
    <div className="min-h-screen font-sans text-foreground">
      <StoreHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        {user ? (
          <div className="p5-panel p-8">
            <div className="flex items-center gap-2">
              <P5Star className="size-6" spin />
              <RansomText text="YOUR ACCOUNT" as="h1" size="md" />
            </div>
            <p className="mt-4 border-l-4 border-[#ffe600] bg-[#09080a] p-3 font-mono text-sm text-white">
              {user.email}
            </p>
            <p className="mt-3 font-display text-sm uppercase tracking-wider">
              Role:{" "}
              <span className="bg-[#e60012] px-2 py-0.5 text-[#ffe600] -skew-x-6 inline-block">
                {roles.join(", ") || "shopper"}
              </span>
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/orders" className="p5-btn-yellow text-xs">
                ▶ Your orders
              </Link>
              <button onClick={signOut} className="p5-btn-secondary text-xs">
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="p5-panel space-y-5 p-8">
            <div className="inline-flex items-center gap-2 border-2 border-white bg-[#e60012] px-2.5 py-0.5 font-display text-[11px] uppercase tracking-widest text-[#ffe600] -rotate-2">
              <P5Star className="size-3.5" spin /> I AM THOU, THOU ART I // CONFIDANT PACT
            </div>

            <RansomText
              text={mode === "in" ? "SIGN IN" : "CREATE ACCOUNT"}
              as="h1"
              size="md"
            />

            {mode === "up" && (
              <label className="block text-sm font-bold">
                <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Your name</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="p5-input mt-1 w-full"
                />
              </label>
            )}

            <label className="block text-sm font-bold">
              <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Email</span>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="p5-input mt-1 w-full"
              />
            </label>

            <label className="block text-sm font-bold">
              <span className="font-display text-xs uppercase tracking-wider text-[#ffe600]">Password</span>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="p5-input mt-1 w-full"
              />
            </label>

            {mode === "up" && (
              <fieldset className="border-2 border-white/30 bg-[#09080a] p-3 text-sm">
                <legend className="px-2 font-display text-xs uppercase tracking-wider text-[#ffe600]">
                  Select Your Role
                </legend>
                <div className="mt-1 flex flex-wrap gap-4 font-display uppercase tracking-wider">
                  {(["shopper", "seller", "driver", "admin"] as Role[]).map((r) => (
                    <label key={r} className="flex cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        checked={role === r}
                        onChange={() => setRole(r)}
                        className="accent-[#e60012]"
                      />
                      {r}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {isDemoMode && (
              <p className="border-l-4 border-[#e60012] bg-[#141115] p-2.5 text-[11px] text-white/75">
                <strong className="text-[#ffe600]">Firebase Local Demo Mode:</strong> Add your{" "}
                <code>VITE_FIREBASE_*</code> keys in <code>.env</code> anytime to switch to live Firebase Auth &amp; Firestore. Any email/password works right now!
              </p>
            )}

            {msg && (
              <p className="border-l-4 border-[#ffe600] bg-[#181418] p-3 text-xs font-bold text-[#ffe600]">
                {msg}
              </p>
            )}

            <button disabled={busy} className="p5-btn-yellow w-full text-sm disabled:opacity-50">
              ▶ {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
            </button>

            <button
              type="button"
              onClick={() => {
                setMode(mode === "in" ? "up" : "in");
                setMsg(null);
              }}
              className="w-full font-display text-xs uppercase tracking-wider text-[#ffe600] hover:underline"
            >
              {mode === "in" ? "▶ New here? Create an account" : "▶ Already have an account? Sign in"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
