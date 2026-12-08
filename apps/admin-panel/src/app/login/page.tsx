"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase, getUserProfile } from "@repo/api";
import { ShieldCheck, Lock, Mail, Eye, EyeOff, AlertCircle } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // If already logged in as Admin, redirect to dashboard
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user?.id) {
        const profile = await getUserProfile(session.user.id);
        if (profile && (profile.role === "SUPER_ADMIN" || profile.role === "ADMIN")) {
          router.replace("/");
        }
      }
    });
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage("Please enter both email and password.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        throw error || new Error("Invalid email or password.");
      }

      // Check role in profiles table
      const profile = await getUserProfile(data.user.id);

      if (!profile || (profile.role !== "SUPER_ADMIN" && profile.role !== "ADMIN")) {
        // Sign out unauthorized user
        await supabase.auth.signOut();
        setErrorMessage(
          "Access Denied: This account does not have administrator privileges. Only Admins and Super Admins may enter."
        );
        return;
      }

      // Success: redirect to dashboard
      window.location.href = "/";
    } catch (err: any) {
      console.error("Login failed:", err);
      setErrorMessage(err?.message || "Failed to authenticate. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#120F11] p-4 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#D61F4C]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-[#B5813C]/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-[#1B1618] border border-[#3A2F35] rounded-3xl p-8 shadow-2xl relative z-10">
        {/* Portal Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#351722] border border-[#5E2538] text-[#F43F68] mb-4 shadow-inner">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[#FDF9FA]">Admin Management Portal</h1>
          <p className="text-sm text-[#B0A4A9] mt-1.5">
            Super Admin & Administrator access for Real Estate Platform
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-[#3A1616] border border-[#7F1D1D] flex items-start gap-3 text-[#FCA5A5] text-xs leading-relaxed animate-in fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-[#FCA5A5]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-[#D6D3D1] uppercase tracking-wider mb-2">
              Administrator Email
            </label>
            <div className="relative flex items-center">
              <Mail className="absolute left-3.5 w-4 h-4 text-[#83777C]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                className="w-full bg-[#261F23] border border-[#3A2F35] rounded-xl pl-10 pr-4 py-3 text-sm text-[#FDF9FA] placeholder:text-[#83777C] outline-none focus:border-[#F43F68] focus:ring-1 focus:ring-[#F43F68] transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#D6D3D1] uppercase tracking-wider mb-2">
              Password
            </label>
            <div className="relative flex items-center">
              <Lock className="absolute left-3.5 w-4 h-4 text-[#83777C]" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                required
                className="w-full bg-[#261F23] border border-[#3A2F35] rounded-xl pl-10 pr-11 py-3 text-sm text-[#FDF9FA] placeholder:text-[#83777C] outline-none focus:border-[#F43F68] focus:ring-1 focus:ring-[#F43F68] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-[#83777C] hover:text-[#D6D3D1] p-1 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-[#B0A4A9] hover:text-[#FDF9FA] select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded bg-[#261F23] border-[#3A2F35] text-[#D61F4C] focus:ring-[#F43F68] w-3.5 h-3.5 cursor-pointer"
              />
              <span>Remember session</span>
            </label>
            <span className="text-[#83777C]">Authorized Personnel Only</span>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 rounded-xl bg-[#D61F4C] hover:bg-[#AC143B] text-white font-bold py-3.5 text-sm transition-all shadow-lg shadow-[#D61F4C]/30 active:scale-[0.99] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Verifying Administrator...</span>
              </>
            ) : (
              <span>Sign In to Admin Portal &rarr;</span>
            )}
          </button>
        </form>

        {/* Access Policy Info Box */}
        <div className="mt-8 pt-6 border-t border-[#3A2F35] text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#261F23] border border-[#3A2F35] text-[11px] text-[#D6D3D1]">
            <ShieldCheck className="w-3 h-3 text-[#F43F68]" />
            <span>Role-verified administrator access</span>
          </div>
          <p className="text-[11px] text-[#83777C] mt-2">
            Restricted to ADMIN and SUPER_ADMIN accounts
          </p>
        </div>
      </div>
    </div>
  );
}
