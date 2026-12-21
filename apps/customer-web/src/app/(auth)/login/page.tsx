"use client";

import React, { useState } from "react";
import Link from "next/link";
import { signInWithEmail } from "@repo/api";
import { useRouter } from "next/navigation";
import { PhoneOtpAuthForm } from "../../../components/auth/PhoneOtpAuthForm";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { error: signInError } = await signInWithEmail(email, password);

      if (signInError) {
        setError(signInError.message);
      } else {
        router.push("/");
        router.refresh();
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
      console.error("Login failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 bg-[#FAF7F2] dark:bg-[#0E1417]">
      <div className="w-full max-w-md bg-white dark:bg-[#151E22] p-8 rounded-2xl shadow-card border border-[#E4DDD2] dark:border-[#2A393F]">
        <div className="text-center mb-6">
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#946526] dark:text-[#D9A760] mb-1">
            Imperial Estates Access
          </span>
          <h1 className="text-2xl font-bold text-[#161A1B] dark:text-[#F2F6F7]">Welcome Back</h1>
          <p className="text-sm text-[#3E484B] dark:text-[#97A8AE] mt-1">
            Sign in to view saved residences, tours, and advisor chats.
          </p>
        </div>

        <div className="mb-5">
          <PhoneOtpAuthForm mode="login" />
        </div>

        <div className="relative my-5 flex items-center">
          <div className="flex-grow border-t border-[#E4DDD2] dark:border-[#2A393F]" />
          <span className="mx-3 text-[11px] font-bold uppercase tracking-widest text-[#5E6668] dark:text-[#97A8AE]">
            Or with Email
          </span>
          <div className="flex-grow border-t border-[#E4DDD2] dark:border-[#2A393F]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label
              className="block text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] mb-1.5"
              htmlFor="email"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] mb-1.5"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              className="w-full px-3.5 py-2.5 bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/25 dark:focus:ring-[#38BAC8]/25 focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] font-bold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-70 shadow-sm cursor-pointer"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#3E484B] dark:text-[#97A8AE]">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-[#0D6E7A] dark:text-[#38BAC8] hover:underline font-semibold"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
