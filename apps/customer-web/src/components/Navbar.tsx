"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, supabase } from "@repo/api";
import { ThemeModeToggle } from "./WebThemeProvider";

export function Navbar() {
  const { session } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const navLinkCls = (active: boolean) =>
    `text-sm font-semibold transition-colors ${
      active
        ? "text-[#0D5C4B] dark:text-[#2EC4A0]"
        : "text-[#57534E] dark:text-[#A8A29E] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0]"
    }`;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E7E5E0] dark:border-[#2E2B27] bg-white/90 dark:bg-[#181614]/90 backdrop-blur-xl shadow-xs transition-colors duration-200">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="bg-[#0D5C4B] dark:bg-[#2EC4A0] p-1.5 rounded-xl shadow-xs transition-transform group-hover:scale-105">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5 text-white dark:text-[#0A221C]"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <span className="font-bold text-xl tracking-tight text-[#1C1917] dark:text-[#F5F4F0]">
            RealEstate
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-7">
          <Link href="/search?listType=SALE" className={navLinkCls(pathname === "/search")}>
            Buy
          </Link>
          <Link href="/search?listType=RENT" className={navLinkCls(false)}>
            Rent
          </Link>
          <Link href="/search" className={navLinkCls(pathname.startsWith("/search"))}>
            Explore Map
          </Link>
          <Link href="/saved" className={navLinkCls(pathname.startsWith("/saved"))}>
            Saved
          </Link>
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/profile"
            className="hidden md:inline-flex text-sm font-medium text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0] transition-colors"
          >
            List your property
          </Link>
          <div className="h-6 w-px bg-[#E7E5E0] dark:bg-[#2E2B27] hidden md:block"></div>

          <ThemeModeToggle />

          {session ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Open account menu"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-[#F4F2ED] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] hover:border-[#0D5C4B] dark:hover:border-[#2EC4A0] transition-colors cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4 text-[#1C1917] dark:text-[#F5F4F0]"
                >
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] rounded-2xl shadow-xl py-1.5 z-50">
                  <Link
                    href="/profile"
                    className="block px-4 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Profile &amp; Appearance
                  </Link>
                  <Link
                    href="/saved"
                    className="block px-4 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Saved Properties
                  </Link>
                  <Link
                    href="/enquiries"
                    className="block px-4 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]"
                    onClick={() => setMenuOpen(false)}
                  >
                    My Enquiries
                  </Link>
                  <Link
                    href="/messages"
                    className="block px-4 py-2 text-sm font-medium text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Messages
                  </Link>
                  <div className="my-1 border-t border-[#E7E5E0] dark:border-[#2E2B27]" />
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setMenuOpen(false);
                    }}
                    className="block w-full text-left px-4 py-2 text-sm font-semibold text-[#C53030] dark:text-[#F87171] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D] cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-3">
              <Link
                href="/login"
                className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] hover:text-[#0D5C4B] dark:hover:text-[#2EC4A0] px-3 py-2 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="text-sm font-semibold bg-[#0D5C4B] hover:bg-[#084235] text-white dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] dark:text-[#0A221C] px-4 py-2 rounded-xl shadow-xs transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
