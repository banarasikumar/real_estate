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
        ? "text-[#0D6E7A] dark:text-[#38BAC8]"
        : "text-[#3E484B] dark:text-[#97A8AE] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8]"
    }`;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E4DDD2] dark:border-[#2A393F] bg-white/90 dark:bg-[#151E22]/90 backdrop-blur-xl shadow-xs transition-colors duration-200">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="bg-[#0D6E7A] dark:bg-[#38BAC8] p-1.5 rounded-xl shadow-xs transition-transform group-hover:scale-105">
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
              className="h-5 w-5 text-white dark:text-[#0B1618]"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <span className="font-bold text-xl tracking-tight text-[#161A1B] dark:text-[#F2F6F7]">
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
            className="hidden md:inline-flex text-sm font-medium text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] transition-colors"
          >
            List your property
          </Link>
          <div className="h-6 w-px bg-[#E4DDD2] dark:bg-[#2A393F] hidden md:block"></div>

          <ThemeModeToggle />

          {session ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Open account menu"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-[#F1ECE4] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] hover:border-[#0D6E7A] dark:hover:border-[#38BAC8] transition-colors cursor-pointer"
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
                  className="h-4 w-4 text-[#161A1B] dark:text-[#F2F6F7]"
                >
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] rounded-2xl shadow-xl py-1.5 z-50">
                  <Link
                    href="/profile"
                    className="block px-4 py-2 text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Profile &amp; Appearance
                  </Link>
                  <Link
                    href="/saved"
                    className="block px-4 py-2 text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Saved Properties
                  </Link>
                  <Link
                    href="/enquiries"
                    className="block px-4 py-2 text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
                    onClick={() => setMenuOpen(false)}
                  >
                    My Enquiries
                  </Link>
                  <Link
                    href="/messages"
                    className="block px-4 py-2 text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
                    onClick={() => setMenuOpen(false)}
                  >
                    Messages
                  </Link>
                  <div className="my-1 border-t border-[#E4DDD2] dark:border-[#2A393F]" />
                  <button
                    type="button"
                    onClick={() => {
                      handleLogout();
                      setMenuOpen(false);
                    }}
                    className="block w-full text-left px-4 py-2 text-sm font-semibold text-[#B91C1C] dark:text-[#F87171] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] cursor-pointer"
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
                className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] hover:text-[#0D6E7A] dark:hover:text-[#38BAC8] px-3 py-2 transition-colors"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="text-sm font-semibold bg-[#0D6E7A] hover:bg-[#09555F] text-white dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] dark:text-[#0B1618] px-4 py-2 rounded-xl shadow-xs transition-colors"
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
