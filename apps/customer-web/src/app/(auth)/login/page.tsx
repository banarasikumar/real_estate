"use client";

import React, { useState } from "react";
import Link from "next/link";
import { signInWithEmail } from "@repo/api";
import { useRouter } from "next/navigation";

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
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 bg-[#FAF9F6] dark:bg-[#121110]">
      <div className="w-full max-w-md bg-white dark:bg-[#181614] p-8 rounded-2xl shadow-card border border-[#E7E5E0] dark:border-[#2E2B27]">
        <div className="text-center mb-6">
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#855D2B] dark:text-[#D6B074] mb-1">
            Imperial Estates Access
          </span>
          <h1 className="text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0]">Welcome Back</h1>
          <p className="text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
            Sign in to view saved residences, tours, and advisor chats.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 text-[#C53030] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label
              className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1.5"
              htmlFor="email"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0] mb-1.5"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D5C4B]/25 dark:focus:ring-[#2EC4A0]/25 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0D5C4B] hover:bg-[#084235] dark:bg-[#2EC4A0] dark:hover:bg-[#22A686] text-white dark:text-[#0A221C] font-bold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-70 shadow-sm cursor-pointer"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#57534E] dark:text-[#A8A29E]">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-[#0D5C4B] dark:text-[#2EC4A0] hover:underline font-semibold"
          >
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
