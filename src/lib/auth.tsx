import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { getFirebaseAuth, isFirebaseConfigured } from "@/integrations/firebase/config";
import { getUserProfile, upsertUserProfile, type UserRole } from "@/integrations/firebase/db";

export type AppUser = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
};

type AuthResult = { error: string | null };

type AuthValue = {
  user: AppUser | null;
  ready: boolean;
  isDemoMode: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (input: { email: string; password: string; displayName: string; role: UserRole }) => Promise<AuthResult>;
  switchDemoRole: (role: UserRole) => void;
  signOut: () => Promise<void>;
};

const DEMO_SESSION_KEY = "coeur.demo_session.v1";

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      const saved = readLS<AppUser | null>(DEMO_SESSION_KEY, {
        id: "demo-ops-1",
        email: "ops@coeur.logistics",
        displayName: "Demo Operator",
        role: "admin",
      });
      setUser(saved);
      setReady(true);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setReady(true);
        return;
      }
      const profile = await getUserProfile(fbUser.uid);
      setUser({
        id: fbUser.uid,
        email: fbUser.email ?? "",
        displayName: fbUser.displayName ?? profile?.displayName ?? fbUser.email?.split("@")[0] ?? "User",
        role: profile?.role ?? "customer",
      });
      setReady(true);
    });
    return () => unsub();
  }, []);

  const signIn: AuthValue["signIn"] = async (email, password) => {
    const clean = email.trim().toLowerCase();
    const auth = getFirebaseAuth();
    if (auth) {
      try {
        await signInWithEmailAndPassword(auth, clean, password);
        return { error: null };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Could not sign in." };
      }
    }

    const next: AppUser = {
      id: `demo-${clean.replace(/[^a-z0-9]/g, "")}`,
      email: clean,
      displayName: clean.split("@")[0] || "Operator",
      role: "admin",
    };
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    setUser(next);
    return { error: null };
  };

  const signUp: AuthValue["signUp"] = async ({ email, password, displayName, role }) => {
    const clean = email.trim().toLowerCase();
    const auth = getFirebaseAuth();
    if (auth) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, clean, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await upsertUserProfile({
          uid: cred.user.uid,
          email: clean,
          displayName: displayName.trim() || clean.split("@")[0] || "User",
          role,
          createdAt: Date.now(),
        });
        return { error: null };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Could not create account." };
      }
    }

    const next: AppUser = {
      id: `demo-${Date.now().toString(36)}`,
      email: clean,
      displayName: displayName.trim() || clean.split("@")[0] || "User",
      role,
    };
    window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    setUser(next);
    return { error: null };
  };

  const switchDemoRole = useCallback((role: UserRole) => {
    setUser((prev) => {
      const next: AppUser = {
        id: prev?.id ?? "demo-ops-1",
        email: prev?.email ?? "ops@coeur.logistics",
        displayName: prev?.displayName ?? "Demo Operator",
        role,
      };
      if (typeof window !== "undefined") {
        window.localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const signOut = async () => {
    const auth = getFirebaseAuth();
    if (auth) await firebaseSignOut(auth);
    if (typeof window !== "undefined") window.localStorage.removeItem(DEMO_SESSION_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        ready,
        isDemoMode: !isFirebaseConfigured,
        signIn,
        signUp,
        switchDemoRole,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
