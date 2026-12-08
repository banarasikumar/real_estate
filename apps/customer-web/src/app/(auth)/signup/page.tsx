"use client";

import React, { useState } from "react";
import Link from "next/link";
import { signUpWithEmail } from "@repo/api";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const { error: signUpError } = await signUpWithEmail(email, password);

      if (signUpError) {
        setError(signUpError.message);
      } else {
        setSuccess(true);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
      console.error("Signup failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 bg-[#FDFBF7] dark:bg-[#120F11]">
      <div className="w-full max-w-md bg-white dark:bg-[#1C171A] p-8 rounded-2xl shadow-card border border-[#EAE2DA] dark:border-[#3A2F35]">
        <div className="text-center mb-6">
          <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#B5813C] dark:text-[#E0B06A] mb-1">
            Imperial Estates Membership
          </span>
          <h1 className="text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA]">
            Create an Account
          </h1>
          <p className="text-sm text-[#6D6266] dark:text-[#B8A7AE] mt-1">
            Save luxury listings, schedule private viewings, and chat directly.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/40 text-[#B91C1C] dark:text-[#F87171] border border-red-200 dark:border-red-900/50 p-3 rounded-xl text-sm font-medium">
              {error}
            </div>
          )}
          {success && (
            <div className="bg-[#EDF7F3] dark:bg-[#122B24] text-[#1A6B54] dark:text-[#34D399] border border-[#C5E5D9] dark:border-[#235244] p-3 rounded-xl text-sm font-medium">
              Account created successfully! Check your email to confirm, or try logging in.
            </div>
          )}

          <div>
            <label
              className="block text-sm font-semibold text-[#1B1618] dark:text-[#FDF9FA] mb-1.5"
              htmlFor="email"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              className="w-full px-3.5 py-2.5 bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] text-[#1B1618] dark:text-[#FDF9FA] placeholder:text-[#83777C] dark:placeholder:text-[#B8A7AE] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D61F4C]/25 dark:focus:ring-[#F43F68]/25 focus:border-[#D61F4C] dark:focus:border-[#F43F68] transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              className="block text-sm font-semibold text-[#1B1618] dark:text-[#FDF9FA] mb-1.5"
              htmlFor="password"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              className="w-full px-3.5 py-2.5 bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] text-[#1B1618] dark:text-[#FDF9FA] placeholder:text-[#83777C] dark:placeholder:text-[#B8A7AE] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D61F4C]/25 dark:focus:ring-[#F43F68]/25 focus:border-[#D61F4C] dark:focus:border-[#F43F68] transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] text-white dark:text-white font-bold py-2.5 px-4 rounded-xl transition-colors disabled:opacity-70 shadow-sm cursor-pointer"
          >
            {loading ? "Signing Up..." : "Sign Up"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6D6266] dark:text-[#B8A7AE]">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-[#D61F4C] dark:text-[#F43F68] hover:underline font-semibold"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
