import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { getFirebaseAuth, isFirebaseConfigured } from "@/integrations/firebase/config";
import { getUserProfile, upsertUserProfile, type AppRole } from "@/integrations/firebase/db";

export type Role = AppRole;

export type AppUser = {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  /** Backwards-compatible alias used by Creator Studio verification gate. */
  email_confirmed_at: string | null;
};

type AuthResult = { error: string | null; message?: string | undefined };

type AuthValue = {
  user: AppUser | null;
  roles: Role[];
  ready: boolean;
  isDemoMode: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (input: { email: string; password: string; displayName: string; role: Role }) => Promise<AuthResult>;
  resendVerification: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  refreshRoles: () => Promise<void>;
};

const DEMO_SESSION_KEY = "adepah.demo_auth_session.v1";
const DEMO_ACCOUNTS_KEY = "adepah.demo_auth_accounts.v1";

type DemoAccount = {
  id: string;
  email: string;
  password: string;
  displayName: string;
  roles: Role[];
  emailVerified: boolean;
};

function readLS<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [ready, setReady] = useState(false);

  const loadRoles = useCallback(async (uid: string, fallbackRoles: Role[] = ["shopper"]) => {
    const profile = await getUserProfile(uid);
    if (profile?.roles?.length) {
      setRoles(profile.roles);
    } else {
      setRoles(fallbackRoles);
    }
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      // Local / Dummy Hub Demo Auth Mode (works immediately with zero Firebase keys)
      const session = readLS<AppUser | null>(DEMO_SESSION_KEY, null);
      if (session) {
        setUser(session);
        loadRoles(session.id).finally(() => setReady(true));
      } else {
        setReady(true);
      }
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setRoles([]);
        setReady(true);
        return;
      }
      const mapped: AppUser = {
        id: fbUser.uid,
        email: fbUser.email ?? "",
        displayName: fbUser.displayName ?? fbUser.email?.split("@")[0] ?? "User",
        emailVerified: fbUser.emailVerified,
        email_confirmed_at: fbUser.emailVerified ? new Date().toISOString() : null,
      };
      setUser(mapped);
      await loadRoles(fbUser.uid);
      setReady(true);
    });

    return () => unsub();
  }, [loadRoles]);

  const signIn: AuthValue["signIn"] = async (email, password) => {
    const cleanEmail = email.trim().toLowerCase();
    const auth = getFirebaseAuth();

    if (auth) {
      try {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        return { error: null };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Could not sign in." };
      }
    }

    // Local Demo Auth fallback
    const accounts = readLS<DemoAccount[]>(DEMO_ACCOUNTS_KEY, []);
    const found = accounts.find((a) => a.email === cleanEmail);
    if (!found) {
      // Auto-create a convenient demo account on sign-in if none exists yet
      const uid = `demo-${Date.now().toString(36)}`;
      const rolesInit: Role[] = ["shopper", "admin", "driver"];
      const acc: DemoAccount = {
        id: uid,
        email: cleanEmail,
        password,
        displayName: cleanEmail.split("@")[0] || "Operator",
        roles: rolesInit,
        emailVerified: true,
      };
      writeLS(DEMO_ACCOUNTS_KEY, [...accounts, acc]);
      await upsertUserProfile({
        uid,
        email: cleanEmail,
        displayName: acc.displayName,
        roles: rolesInit,
        emailVerified: true,
        createdAt: Date.now(),
      });
      const appUser: AppUser = {
        id: uid,
        email: cleanEmail,
        displayName: acc.displayName,
        emailVerified: true,
        email_confirmed_at: new Date().toISOString(),
      };
      writeLS(DEMO_SESSION_KEY, appUser);
      setUser(appUser);
      setRoles(rolesInit);
      return { error: null };
    }

    if (found.password !== password) {
      return { error: "Incorrect password for local demo account." };
    }

    const appUser: AppUser = {
      id: found.id,
      email: found.email,
      displayName: found.displayName,
      emailVerified: found.emailVerified,
      email_confirmed_at: found.emailVerified ? new Date().toISOString() : null,
    };
    writeLS(DEMO_SESSION_KEY, appUser);
    setUser(appUser);
    await loadRoles(found.id, found.roles);
    return { error: null };
  };

  const signUp: AuthValue["signUp"] = async ({ email, password, displayName, role }) => {
    const cleanEmail = email.trim().toLowerCase();
    const auth = getFirebaseAuth();

    if (auth) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await upsertUserProfile({
          uid: cred.user.uid,
          email: cleanEmail,
          displayName: displayName.trim() || cleanEmail.split("@")[0] || "User",
          roles: [role],
          emailVerified: cred.user.emailVerified,
          createdAt: Date.now(),
        });
        await sendEmailVerification(cred.user).catch(() => {});
        setRoles([role]);
        return {
          error: null,
          message: "Account created! Check your email to verify your address, or sign right in.",
        };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Could not create account." };
      }
    }

    // Local Demo Auth fallback
    const accounts = readLS<DemoAccount[]>(DEMO_ACCOUNTS_KEY, []);
    if (accounts.some((a) => a.email === cleanEmail)) {
      return { error: "An account with that email already exists locally. Try signing in." };
    }
    const uid = `demo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const initialRoles: Role[] = role === "seller" ? ["seller", "shopper"] : [role];
    const acc: DemoAccount = {
      id: uid,
      email: cleanEmail,
      password,
      displayName: displayName.trim() || cleanEmail.split("@")[0] || "User",
      roles: initialRoles,
      emailVerified: true,
    };
    writeLS(DEMO_ACCOUNTS_KEY, [...accounts, acc]);
    await upsertUserProfile({
      uid,
      email: cleanEmail,
      displayName: acc.displayName,
      roles: initialRoles,
      emailVerified: true,
      createdAt: Date.now(),
    });
    const appUser: AppUser = {
      id: uid,
      email: cleanEmail,
      displayName: acc.displayName,
      emailVerified: true,
      email_confirmed_at: new Date().toISOString(),
    };
    writeLS(DEMO_SESSION_KEY, appUser);
    setUser(appUser);
    setRoles(initialRoles);
    return { error: null, message: "Local Demo Account created and signed in automatically!" };
  };

  const resendVerification: AuthValue["resendVerification"] = async () => {
    const auth = getFirebaseAuth();
    if (auth?.currentUser) {
      try {
        await sendEmailVerification(auth.currentUser);
        return { error: null, message: "Verification email sent via Firebase Auth." };
      } catch (err) {
        return { error: err instanceof Error ? err.message : "Could not resend verification email." };
      }
    }
    return { error: null, message: "Email is already verified in Local Demo Mode." };
  };

  const signOut = async () => {
    const auth = getFirebaseAuth();
    if (auth) {
      await firebaseSignOut(auth);
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
    }
    setUser(null);
    setRoles([]);
  };

  const refreshRoles = useCallback(async () => {
    if (user) await loadRoles(user.id);
  }, [user, loadRoles]);

  return (
    <AuthContext.Provider
      value={{
        user,
        roles,
        ready,
        isDemoMode: !isFirebaseConfigured,
        signIn,
        signUp,
        resendVerification,
        signOut,
        refreshRoles,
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
