import { createContext, useContext } from "react";
import type { User, Session } from "@supabase/supabase-js";
import type { Role } from "@/lib/rbac";

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  storeLoaded: boolean;
  storeId: string | null;
  storeName: string | null;
  storeWilaya: string | null;
  storePhone?: string | null;
  userRole: Role | null;
  onboardingCompleted: boolean;
  onboardingStep: number;
}

export interface AuthContextValue extends AuthState {
  signOut: () => Promise<void>;
  refreshStore: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthContext.Provider");
  return ctx;
}
