"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, supabase } from "@repo/api";
import { ThemeModeSegmentedControl } from "../../components/WebThemeProvider";

export default function ProfilePage() {
  const { session } = useAuth();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [whatsappAlerts, setWhatsappAlerts] = useState(true);

  const handleSignOut = async () => {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("Sign out failed:", err);
    } finally {
      setLoggingOut(false);
    }
  };

  if (!session) {
    return (
      <div className="flex-1 container mx-auto px-4 py-16 flex flex-col items-center justify-center max-w-md text-center">
        <div className="w-16 h-16 bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] rounded-2xl flex items-center justify-center mb-6 border border-[#CBE5DC] dark:border-[#1F4B3F]">
          <svg
            className="w-8 h-8"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M20 21a8 8 0 0 0-16 0" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0] mb-2">
          Welcome to RealEstate
        </h2>
        <p className="text-[#57534E] dark:text-[#A8A29E] mb-6 text-sm">
          Sign in to manage saved residences, track viewing enquiries, and configure theme appearance.
        </p>
        <div className="w-full space-y-3 mb-8">
          <Link
            href="/login"
            className="w-full block bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] font-bold py-3 px-6 rounded-xl shadow-md transition-all text-center"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="w-full block bg-white dark:bg-[#181614] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] text-[#1C1917] dark:text-[#F5F4F0] font-semibold py-3 px-6 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] transition-all text-center"
          >
            Create an Account
          </Link>
        </div>

        <div className="w-full p-4 rounded-2xl bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] flex items-center justify-between">
          <span className="text-xs font-bold text-[#1C1917] dark:text-[#F5F4F0]">Appearance</span>
          <ThemeModeSegmentedControl />
        </div>
      </div>
    );
  }

  const userEmail = session.user?.email || "User";
  const userInitial = userEmail.charAt(0).toUpperCase();

  return (
    <div className="flex-1 container mx-auto px-4 py-8 md:py-12 max-w-4xl">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-[#181614] rounded-3xl border border-[#E7E5E0] dark:border-[#2E2B27] p-6 md:p-8 shadow-card mb-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="w-20 h-20 rounded-2xl bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] font-bold text-3xl flex items-center justify-center shadow-md flex-shrink-0">
            {userInitial}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
              <h1 className="text-xl md:text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0] truncate">
                {userEmail}
              </h1>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] border border-[#CBE5DC] dark:border-[#1F4B3F] px-2.5 py-0.5 rounded-full">
                <svg
                  className="w-3 h-3"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Verified Account
              </span>
            </div>
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E] mb-3">
              User ID:{" "}
              <span className="font-mono text-[#1C1917] dark:text-[#F5F4F0]">
                {session.user.id ? session.user.id.substring(0, 12) + "..." : "Active"}
              </span>
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-[#57534E] dark:text-[#A8A29E]">
              <span>Member since {new Date().getFullYear()}</span>
              <span>•</span>
              <span>India</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation Hub (Calm Monochrome Icon Tiles) */}
      <div className="mb-8">
        <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F5F4F0] mb-4">
          Quick Navigation
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              href: "/saved",
              title: "Saved Properties",
              desc: "View and manage shortlisted homes",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              ),
            },
            {
              href: "/enquiries",
              title: "My Enquiries",
              desc: "Track viewing requests and host confirmations",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect width="16" height="20" x="4" y="2" rx="2" />
                  <path d="M8 6h8" />
                  <path d="M8 10h8" />
                  <path d="M8 14h6" />
                </svg>
              ),
            },
            {
              href: "/messages",
              title: "Direct Messages",
              desc: "Chat live with verified property owners",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
                </svg>
              ),
            },
            {
              href: "/search",
              title: "Explore Listings",
              desc: "Discover RERA-verified apartments & villas",
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
              ),
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group bg-white dark:bg-[#181614] p-5 rounded-2xl border border-[#E7E5E0] dark:border-[#2E2B27] shadow-xs hover:shadow-md hover:border-[#0D5C4B]/40 dark:hover:border-[#2EC4A0]/40 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#F4F2ED] dark:bg-[#22201D] text-[#1C1917] dark:text-[#F5F4F0] group-hover:text-[#0D5C4B] dark:group-hover:text-[#2EC4A0] flex items-center justify-center transition-colors">
                  {item.icon}
                </div>
                <div>
                  <h3 className="font-bold text-[#1C1917] dark:text-[#F5F4F0] group-hover:text-[#0D5C4B] dark:group-hover:text-[#2EC4A0] transition-colors text-sm">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">{item.desc}</p>
                </div>
              </div>
              <svg
                className="w-5 h-5 text-[#78716C] group-hover:text-[#0D5C4B] dark:group-hover:text-[#2EC4A0] group-hover:translate-x-0.5 transition-all"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </Link>
          ))}
        </div>
      </div>

      {/* Appearance & Account Preferences */}
      <div className="bg-white dark:bg-[#181614] rounded-3xl border border-[#E7E5E0] dark:border-[#2E2B27] p-6 md:p-8 shadow-card mb-8 space-y-6">
        <h2 className="text-lg font-bold text-[#1C1917] dark:text-[#F5F4F0]">
          Appearance &amp; Preferences
        </h2>

        <div className="space-y-4 divide-y divide-[#E7E5E0] dark:divide-[#2E2B27]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0]">
                Theme Appearance
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Switch between Warm Limestone (Light), Warm Obsidian (Dark), or System
              </p>
            </div>
            <ThemeModeSegmentedControl />
          </div>

          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0]">
                Email Notifications
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Receive price drop alerts &amp; viewing confirmations
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEmailAlerts(!emailAlerts)}
              aria-label="Toggle email notifications"
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer ${
                emailAlerts ? "bg-[#0D5C4B] dark:bg-[#2EC4A0]" : "bg-[#E7E5E0] dark:bg-[#2E2B27]"
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${
                  emailAlerts ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0]">
                WhatsApp &amp; SMS Updates
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Instant advisor replies and booking reminders
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWhatsappAlerts(!whatsappAlerts)}
              aria-label="Toggle WhatsApp updates"
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer ${
                whatsappAlerts ? "bg-[#0D5C4B] dark:bg-[#2EC4A0]" : "bg-[#E7E5E0] dark:bg-[#2E2B27]"
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${
                  whatsappAlerts ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0]">
                Default Valuation Currency
              </p>
              <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
                Primary listing display (switchable to US$ / AED on every property page)
              </p>
            </div>
            <span className="text-xs font-bold bg-[#F4F2ED] dark:bg-[#22201D] px-3 py-1.5 rounded-xl text-[#1C1917] dark:text-[#F5F4F0] border border-[#E7E5E0] dark:border-[#2E2B27]">
              INR (₹ Lakh / Cr)
            </span>
          </div>
        </div>
      </div>

      {/* Sign Out Button */}
      <div className="bg-white dark:bg-[#181614] rounded-3xl border border-[#E7E5E0] dark:border-[#2E2B27] p-6 md:p-8 shadow-card flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0]">
            Session Management
          </h3>
          <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
            Sign out of your active session on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={loggingOut}
          className="w-full sm:w-auto px-6 py-2.5 text-sm font-bold text-[#C53030] dark:text-[#F87171] bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-900/50 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loggingOut ? "Signing Out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );
}
