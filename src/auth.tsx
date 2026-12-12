import { createContext, useContext, useState, type ReactNode } from "react";
import type { UserAccount } from "./types";

export const ADMIN_SESSION_KEY = "smpn2-blitar-admin-session";

interface AdminAuthValue {
  user: UserAccount;
  logout: () => void;
}

const Ctx = createContext<AdminAuthValue | null>(null);

export function useAdminAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}

export function AdminAuthProvider({
  user,
  logout,
  children,
}: {
  user: UserAccount;
  logout: () => void;
  children: ReactNode;
}) {
  return <Ctx.Provider value={{ user, logout }}>{children}</Ctx.Provider>;
}
