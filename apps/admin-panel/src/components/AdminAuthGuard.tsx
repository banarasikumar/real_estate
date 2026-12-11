"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/navigation";
import { useAuth, supabase, getUserProfile } from "@repo/api";
import {
  LayoutDashboard,
  Home,
  Users,
  Settings,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Map,
  CheckCheck,
} from "lucide-react";

export function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useAuth();

  const [role, setRole] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  // If on /login, bypass guard
  const isLoginPage = pathname === "/login";

  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      if (isLoginPage) {
        setChecking(false);
        return;
      }

      const { data: { session: currentSession } } = await supabase.auth.getSession();

      if (!currentSession?.user) {
        if (isMounted) {
          setChecking(false);
          router.replace("/login");
        }
        return;
      }

      const profile = await getUserProfile(currentSession.user.id);
      if (isMounted) {
        if (profile) {
          setRole(profile.role);
          setProfileName(profile.full_name || currentSession.user.email?.split("@")[0] || "Admin");
        }
        setChecking(false);
      }
    }

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (!newSession && !isLoginPage) {
        router.replace("/login");
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [pathname, isLoginPage, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  // If on /login, render without dashboard chrome
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Loading spinner
  if (checking) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#0E1417] text-[#F2F6F7] gap-3">
        <div className="w-10 h-10 border-3 border-[#38BAC8]/30 border-t-[#38BAC8] rounded-full animate-spin" />
        <p className="text-xs font-medium text-[#8A9294]">Verifying administrator authorization...</p>
      </div>
    );
  }

  // Access Denied: User logged in, but not an admin
  if (role && role !== "SUPER_ADMIN" && role !== "ADMIN") {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#0E1417] p-4">
        <div className="max-w-md w-full bg-[#161A1B] border border-[#2A393F] rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#3A1616] border border-[#7F1D1D] text-[#FCA5A5] flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#F2F6F7] mb-2">Access Restricted</h2>
          <p className="text-sm text-[#8A9294] mb-6">
            Your account ({session?.user?.email}) is registered as a regular{" "}
            <span className="font-semibold text-[#F2F6F7]">{role}</span> and does not have administrator privileges.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-3 bg-[#B91C1C] hover:bg-[#9B2C2C] text-white text-sm font-bold rounded-xl transition cursor-pointer"
          >
            Sign Out & Switch Account
          </button>
        </div>
      </div>
    );
  }

  const isSuperAdmin = role === "SUPER_ADMIN";

  return (
    <div className="flex h-screen bg-[#FAF7F2] text-[#161A1B] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-[#161A1B] text-[#F2F6F7] border-r border-[#2A393F] flex flex-col flex-shrink-0">
        <div className="h-16 flex items-center gap-3 px-6 border-b border-[#2A393F]">
          <div className="w-8 h-8 rounded-xl bg-[#0D6E7A] border border-[#38BAC8]/30 flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-black tracking-tight text-[#F2F6F7] leading-none">
              RealEstate Admin
            </span>
            <span className="text-[10px] text-[#8A9294] uppercase tracking-widest mt-1">
              Control Center
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-6 space-y-1.5 overflow-y-auto">
          <a
            href="/"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
              pathname === "/"
                ? "bg-[#0D6E7A] text-white shadow-md shadow-[#0D6E7A]/25"
                : "text-[#8A9294] hover:text-[#F2F6F7] hover:bg-[#1D292E]"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard & Approvals</span>
          </a>

          <a
            href="/properties"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
              pathname.startsWith("/properties")
                ? "bg-[#0D6E7A] text-white shadow-md shadow-[#0D6E7A]/25"
                : "text-[#8A9294] hover:text-[#F2F6F7] hover:bg-[#1D292E]"
            }`}
          >
            <CheckCheck className="w-4 h-4" />
            <span>Listing Moderation</span>
          </a>

          <a
            href="/regions"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
              pathname.startsWith("/regions")
                ? "bg-[#0D6E7A] text-white shadow-md shadow-[#0D6E7A]/25"
                : "text-[#8A9294] hover:text-[#F2F6F7] hover:bg-[#1D292E]"
            }`}
          >
            <Map className="w-4 h-4" />
            <span>Boundary Manager</span>
          </a>

          {/* Super Admin exclusive Users & Admins tab */}
          {isSuperAdmin && (
            <a
              href="/users"
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                pathname === "/users"
                  ? "bg-[#0D6E7A] text-white shadow-md shadow-[#0D6E7A]/25"
                  : "text-[#8A9294] hover:text-[#F2F6F7] hover:bg-[#1D292E]"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Users & Admins</span>
            </a>
          )}
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="p-4 border-t border-[#2A393F] bg-[#0E1417]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border ${
                  isSuperAdmin
                    ? "bg-[#272015] text-[#D9A760] border-[#4A3B22]"
                    : "bg-[#112D32] text-[#38BAC8] border-[#1F4E56]"
                }`}
              >
                {profileName ? profileName.charAt(0).toUpperCase() : "A"}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-[#F2F6F7] truncate">{profileName}</p>
                <div className="flex items-center gap-1">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full ${
                      isSuperAdmin ? "bg-[#D9A760]" : "bg-[#38BAC8]"
                    }`}
                  />
                  <p className="text-[10px] font-semibold text-[#8A9294] uppercase tracking-wider">
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold bg-[#1D292E] hover:bg-[#2A393F] text-[#97A8AE] hover:text-[#F2F6F7] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden bg-[#FAF7F2]">
        {/* Top Header */}
        <header className="h-16 bg-[#FFFFFF] border-b border-[#E4DDD2] flex items-center justify-between px-8 shadow-xs">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-[#161A1B]">
              {pathname === "/"
                ? "Overview & Approvals"
                : pathname === "/users"
                ? "Admin & User Management"
                : pathname.startsWith("/regions")
                ? "City Boundary & Polygon Manager"
                : "Listing Moderation & Verification"}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                isSuperAdmin
                  ? "bg-[#FAF2E6] text-[#946526] border-[#E7D4B6]"
                  : "bg-[#E7F4F5] text-[#0D6E7A] border-[#B5DCE0]"
              }`}
            >
              {isSuperAdmin ? "Super Admin Access" : "Admin Access"}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-[#161A1B]">{session?.user?.email}</p>
              <p className="text-[10px] text-[#5E6668]">Active Session</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#3E484B] hover:text-[#161A1B] hover:bg-[#F1ECE4] rounded-lg transition cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className={`flex-1 ${pathname.startsWith("/regions") ? "overflow-hidden p-0" : "overflow-auto p-8"}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
