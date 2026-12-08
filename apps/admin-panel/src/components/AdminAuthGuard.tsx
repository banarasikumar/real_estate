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
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#121110] text-[#F5F4F0] gap-3">
        <div className="w-10 h-10 border-3 border-[#2EC4A0]/30 border-t-[#2EC4A0] rounded-full animate-spin" />
        <p className="text-xs font-medium text-[#A8A29E]">Verifying administrator authorization...</p>
      </div>
    );
  }

  // Access Denied: User logged in, but not an admin
  if (role && role !== "SUPER_ADMIN" && role !== "ADMIN") {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#121110] p-4">
        <div className="max-w-md w-full bg-[#1C1917] border border-[#2E2B27] rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#3A1616] border border-[#7F1D1D] text-[#FCA5A5] flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#F5F4F0] mb-2">Access Restricted</h2>
          <p className="text-sm text-[#A8A29E] mb-6">
            Your account ({session?.user?.email}) is registered as a regular{" "}
            <span className="font-semibold text-[#F5F4F0]">{role}</span> and does not have administrator privileges.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-3 bg-[#C53030] hover:bg-[#9B2C2C] text-white text-sm font-bold rounded-xl transition cursor-pointer"
          >
            Sign Out & Switch Account
          </button>
        </div>
      </div>
    );
  }

  const isSuperAdmin = role === "SUPER_ADMIN";

  return (
    <div className="flex h-screen bg-[#FAF9F6] text-[#1C1917] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-[#1C1917] text-[#F5F4F0] border-r border-[#2E2B27] flex flex-col flex-shrink-0">
        <div className="h-16 flex items-center gap-3 px-6 border-b border-[#2E2B27]">
          <div className="w-8 h-8 rounded-xl bg-[#0D5C4B] border border-[#2EC4A0]/30 flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-black tracking-tight text-[#F5F4F0] leading-none">
              RealEstate Admin
            </span>
            <span className="text-[10px] text-[#A8A29E] uppercase tracking-widest mt-1">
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
                ? "bg-[#0D5C4B] text-white shadow-md shadow-[#0D5C4B]/25"
                : "text-[#A8A29E] hover:text-[#F5F4F0] hover:bg-[#22201D]"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard & Approvals</span>
          </a>

          <a
            href="/properties"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
              pathname.startsWith("/properties")
                ? "bg-[#0D5C4B] text-white shadow-md shadow-[#0D5C4B]/25"
                : "text-[#A8A29E] hover:text-[#F5F4F0] hover:bg-[#22201D]"
            }`}
          >
            <CheckCheck className="w-4 h-4" />
            <span>Listing Moderation</span>
          </a>

          <a
            href="/regions"
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
              pathname.startsWith("/regions")
                ? "bg-[#0D5C4B] text-white shadow-md shadow-[#0D5C4B]/25"
                : "text-[#A8A29E] hover:text-[#F5F4F0] hover:bg-[#22201D]"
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
                  ? "bg-[#0D5C4B] text-white shadow-md shadow-[#0D5C4B]/25"
                  : "text-[#A8A29E] hover:text-[#F5F4F0] hover:bg-[#22201D]"
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Users & Admins</span>
            </a>
          )}
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="p-4 border-t border-[#2E2B27] bg-[#121110]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border ${
                  isSuperAdmin
                    ? "bg-[#282117] text-[#D6B074] border-[#473923]"
                    : "bg-[#132A24] text-[#2EC4A0] border-[#1F4B3F]"
                }`}
              >
                {profileName ? profileName.charAt(0).toUpperCase() : "A"}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-[#F5F4F0] truncate">{profileName}</p>
                <div className="flex items-center gap-1">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full ${
                      isSuperAdmin ? "bg-[#D6B074]" : "bg-[#2EC4A0]"
                    }`}
                  />
                  <p className="text-[10px] font-semibold text-[#A8A29E] uppercase tracking-wider">
                    {isSuperAdmin ? "Super Admin" : "Admin"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold bg-[#22201D] hover:bg-[#2E2B27] text-[#D6D3D1] hover:text-[#F5F4F0] transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col overflow-hidden bg-[#FAF9F6]">
        {/* Top Header */}
        <header className="h-16 bg-[#FFFFFF] border-b border-[#E7E5E0] flex items-center justify-between px-8 shadow-xs">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-[#1C1917]">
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
                  ? "bg-[#FAF5EC] text-[#855D2B] border-[#E9D9BF]"
                  : "bg-[#EEF7F4] text-[#0D5C4B] border-[#CBE5DC]"
              }`}
            >
              {isSuperAdmin ? "Super Admin Access" : "Admin Access"}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-bold text-[#1C1917]">{session?.user?.email}</p>
              <p className="text-[10px] text-[#78716C]">Active Session</p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#57534E] hover:text-[#1C1917] hover:bg-[#F4F2ED] rounded-lg transition cursor-pointer"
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
