import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User, SupabaseClient } from "@supabase/supabase-js";

export type AppRole = "super_admin" | "pharmacy_admin" | "patient";

interface AuthCtx {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  loading: boolean;
  signOut: () => Promise<void>;
  refreshRoles: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | undefined>(undefined);

// Lazy client loader — supabase client touches localStorage at import time,
// which breaks SSR. Only import it in the browser.
let clientPromise: Promise<SupabaseClient> | null = null;
function getClient() {
  if (!clientPromise) {
    clientPromise = import("@/integrations/supabase/client").then((m) => m.supabase);
  }
  return clientPromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;

    (async () => {
      const supabase = await getClient();

      const loadRoles = async (uid: string) => {
        const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid);
        setRoles((data ?? []).map((r: { role: AppRole }) => r.role));
      };

      const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
        setSession(sess);
        setUser(sess?.user ?? null);
        if (sess?.user) {
          setTimeout(() => loadRoles(sess.user.id), 0);
        } else {
          setRoles([]);
        }
      });
      unsub = () => sub.subscription.unsubscribe();

      const { data: { session: sess } } = await supabase.auth.getSession();
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) await loadRoles(sess.user.id);
      setLoading(false);
    })();

    return () => unsub?.();
  }, []);

  const signOut = async () => {
    const supabase = await getClient();
    await supabase.auth.signOut();
  };

  const refreshRoles = async () => {
    if (!user) return;
    const supabase = await getClient();
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    setRoles((data ?? []).map((r: { role: AppRole }) => r.role));
  };

  return (
    <Ctx.Provider value={{ user, session, roles, loading, signOut, refreshRoles }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export function primaryRole(roles: AppRole[]): AppRole {
  if (roles.includes("super_admin")) return "super_admin";
  if (roles.includes("pharmacy_admin")) return "pharmacy_admin";
  return "patient";
}

export function dashboardPathFor(role: AppRole): string {
  if (role === "super_admin") return "/super-admin";
  if (role === "pharmacy_admin") return "/pharmacy-admin";
  return "/patient";
}

export async function getSupabase() {
  return getClient();
}
