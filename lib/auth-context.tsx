"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getClients } from "./appwrite";

export interface AdminUser {
  $id?: string;
  _id?: string;
  email: string;
  name?: string;
  displayName?: string;
  role?: string;
  supportType?: string;
  permissions?: string[];
  permissionsConfigured?: boolean;
  effectivePermissions?: string[];
  adminPanelAccess?: boolean;
}

type AuthContextType = {
  user: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    checkAuth();
  }, []);

  const isAllowedIntoAdmin = (u: AdminUser | null): boolean => {
    if (!u) return false;
    const role = String(u.role || "").toLowerCase().trim();
    const isFull = role === "admin" || role === "super_admin";
    if (isFull && u.permissionsConfigured !== true) return true;
    // Explicitly revoked Admin Panel access always blocks login (even for GM/Director/legacy emails)
    if (u.permissionsConfigured === true && u.adminPanelAccess === false) return false;
    if (u.adminPanelAccess === true) return true;
    const adminRoles = [
      "admin",
      "super_admin",
      "director",
      "general_manager",
      "manager",
      "management",
    ];
    return adminRoles.includes(role);
  };

  const checkAuth = async () => {
    try {
      if (typeof window !== "undefined" && !localStorage.getItem("admin_jwt")) {
        setUser(null);
        setLoading(false);
        return;
      }
      const { account } = getClients();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Auth verification timeout")), 6000)
      );
      const currentUser = (await Promise.race([account.get(), timeoutPromise])) as AdminUser;
      if (!isAllowedIntoAdmin(currentUser)) {
        await account.deleteSession("current").catch(() => {});
        setUser(null);
        return;
      }
      setUser(currentUser);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const { account } = getClients();

      // Clear any previous token
      await account.deleteSession("current");

      // Login via Express backend
      await account.createEmailSession(email, password);

      // Verify user role & permissions from backend
      const currentUser: AdminUser = await account.get();
      if (!isAllowedIntoAdmin(currentUser)) {
        await account.deleteSession("current");
        throw new Error(
          "Unauthorized: Only admin, management, or staff granted Admin Dashboard access can sign in here."
        );
      }

      setUser(currentUser);

      router.push("/");
    } catch (error: any) {
      throw new Error(error.message || "Login failed");
    }
  };

  const logout = async () => {
    try {
      const { account } = getClients();
      await account.deleteSession("current");
      setUser(null);
      router.push("/login");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
