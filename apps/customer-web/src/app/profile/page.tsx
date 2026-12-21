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
        <div className="w-16 h-16 bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] rounded-2xl flex items-center justify-center mb-6 border border-[#B5DCE0] dark:border-[#1F4E56]">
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
        <h2 className="text-2xl font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-2">
          Welcome to RealEstate
        </h2>
        <p className="text-[#3E484B] dark:text-[#97A8AE] mb-6 text-sm">
          Sign in to manage saved residences, track viewing enquiries, and configure theme appearance.
        </p>
        <div className="w-full space-y-3 mb-8">
          <Link
            href="/login"
            className="w-full block bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-3 px-6 rounded-xl shadow-md transition-all text-center"
          >
            Sign In
          </Link>
          <Link
            href="/signup"
            className="w-full block bg-white dark:bg-[#151E22] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7] font-semibold py-3 px-6 rounded-xl border border-[#E4DDD2] dark:border-[#2A393F] transition-all text-center"
          >
            Create an Account
          </Link>
        </div>

        <div className="w-full p-4 rounded-2xl bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] flex items-center justify-between">
          <span className="text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7]">Appearance</span>
          <ThemeModeSegmentedControl />
        </div>
      </div>
    );
  }

  const displayContact =
    (typeof session.user?.user_metadata?.full_name === "string" &&
      session.user.user_metadata.full_name.trim()) ||
    session.user?.email ||
    session.user?.phone ||
    "Member";
  const userInitial = displayContact.replace(/^\+/, "").charAt(0).toUpperCase() || "U";

  return (
    <div className="flex-1 container mx-auto px-4 py-8 md:py-12 max-w-4xl">
      {/* Profile Header Card */}
      <div className="bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] p-6 md:p-8 shadow-card mb-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
          <div className="w-20 h-20 rounded-2xl bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] font-bold text-3xl flex items-center justify-center shadow-md flex-shrink-0">
            {userInitial}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-1">
              <h1 className="text-xl md:text-2xl font-bold text-[#161A1B] dark:text-[#F2F6F7] truncate">
                {displayContact}
              </h1>
              {session.user?.phone && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#F1ECE4] dark:bg-[#1D292E] text-[#3E484B] dark:text-[#97A8AE] border border-[#E4DDD2] dark:border-[#2A393F] px-2.5 py-0.5 rounded-full">
                  {session.user.phone}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border border-[#B5DCE0] dark:border-[#1F4E56] px-2.5 py-0.5 rounded-full">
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
            <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] mb-3">
              User ID:{" "}
              <span className="font-mono text-[#161A1B] dark:text-[#F2F6F7]">
                {session.user.id ? session.user.id.substring(0, 12) + "..." : "Active"}
              </span>
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-[#3E484B] dark:text-[#97A8AE]">
              <span>Member since {new Date().getFullYear()}</span>
              <span>•</span>
              <span>India</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation Hub (Calm Monochrome Icon Tiles) */}
      <div className="mb-8">
        <h2 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-4">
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
              className="group bg-white dark:bg-[#151E22] p-5 rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-xs hover:shadow-md hover:border-[#0D6E7A]/40 dark:hover:border-[#38BAC8]/40 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#F1ECE4] dark:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7] group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] flex items-center justify-center transition-colors">
                  {item.icon}
                </div>
                <div>
                  <h3 className="font-bold text-[#161A1B] dark:text-[#F2F6F7] group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors text-sm">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">{item.desc}</p>
                </div>
              </div>
              <svg
                className="w-5 h-5 text-[#5E6668] group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] group-hover:translate-x-0.5 transition-all"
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
      <div className="bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] p-6 md:p-8 shadow-card mb-8 space-y-6">
        <h2 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7]">
          Appearance &amp; Preferences
        </h2>

        <div className="space-y-4 divide-y divide-[#E4DDD2] dark:divide-[#2A393F]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                Theme Appearance
              </p>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
                Switch between Warm Travertine (Light), Velvet Obsidian (Dark), or System
              </p>
            </div>
            <ThemeModeSegmentedControl />
          </div>

          <div className="flex items-center justify-between pt-4">
            <div>
              <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                Email Notifications
              </p>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
                Receive price drop alerts &amp; viewing confirmations
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEmailAlerts(!emailAlerts)}
              aria-label="Toggle email notifications"
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer ${
                emailAlerts ? "bg-[#0D6E7A] dark:bg-[#38BAC8]" : "bg-[#E4DDD2] dark:bg-[#2A393F]"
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
              <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                WhatsApp &amp; SMS Updates
              </p>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
                Instant advisor replies and booking reminders
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWhatsappAlerts(!whatsappAlerts)}
              aria-label="Toggle WhatsApp updates"
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors duration-300 cursor-pointer ${
                whatsappAlerts ? "bg-[#0D6E7A] dark:bg-[#38BAC8]" : "bg-[#E4DDD2] dark:bg-[#2A393F]"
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
              <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                Default Valuation Currency
              </p>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
                Primary listing display (switchable to US$ / AED on every property page)
              </p>
            </div>
            <span className="text-xs font-bold bg-[#F1ECE4] dark:bg-[#1D292E] px-3 py-1.5 rounded-xl text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F]">
              INR (₹ Lakh / Cr)
            </span>
          </div>
        </div>
      </div>

      {/* Sign Out Button */}
      <div className="bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] p-6 md:p-8 shadow-card flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#161A1B] dark:text-[#F2F6F7]">
            Session Management
          </h3>
          <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
            Sign out of your active session on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={loggingOut}
          className="w-full sm:w-auto px-6 py-2.5 text-sm font-bold text-[#B91C1C] dark:text-[#F87171] bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-900/50 rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loggingOut ? "Signing Out..." : "Sign Out"}
        </button>
      </div>
    </div>
  );
}
