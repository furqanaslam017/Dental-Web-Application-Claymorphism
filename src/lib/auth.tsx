import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "superadmin" | "admin" | "doctor" | "receptionist" | "patient";

export type AuthProfile = {
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
};

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  primaryRole: AppRole | null;
  profile: AuthProfile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<AuthContextValue | null>(null);

const ROLE_PRIORITY: AppRole[] = ["superadmin", "admin", "doctor", "receptionist", "patient"];

async function fetchRoles(userId: string): Promise<AppRole[]> {
  const { data } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  return (data ?? []).map((r) => r.role as AppRole);
}

async function fetchProfile(userId: string): Promise<AuthProfile | null> {
  const { data } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, email")
    .eq("id", userId)
    .maybeSingle();
  return (data as AuthProfile) ?? null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (s: Session | null) => {
    setSession(s);
    setUser(s?.user ?? null);
    if (s?.user) {
      const [r, p] = await Promise.all([fetchRoles(s.user.id), fetchProfile(s.user.id)]);
      setRoles(r);
      setProfile(p);
    } else {
      setRoles([]);
      setProfile(null);
    }
    setLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => { if (mounted) load(data.session); });
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, s) => {
      if (mounted) load(s);
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  const primaryRole = useMemo<AppRole | null>(() => {
    for (const r of ROLE_PRIORITY) if (roles.includes(r)) return r;
    return null;
  }, [roles]);

  const value: AuthContextValue = {
    user, session, roles, primaryRole, profile, loading,
    refresh: async () => {
      if (user) {
        const [r, p] = await Promise.all([fetchRoles(user.id), fetchProfile(user.id)]);
        setRoles(r);
        setProfile(p);
      }
    },
    signOut: async () => { await supabase.auth.signOut(); },
  };

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}


export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function dashboardPathFor(role: AppRole | null): string {
  switch (role) {
    case "superadmin": return "/portal/super-admin";
    case "admin": return "/portal/admin";
    case "doctor": return "/portal/doctor";
    case "receptionist": return "/portal/receptionist";
    case "patient": return "/my-appointments";
    default: return "/portal/login";
  }
}
