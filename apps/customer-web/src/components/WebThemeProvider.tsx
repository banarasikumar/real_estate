"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "re-theme-pref";

interface WebThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
  setPreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
}

const WebThemeContext = createContext<WebThemeContextValue>({
  preference: "light",
  resolvedTheme: "light",
  isDark: false,
  setPreference: () => {},
  toggleTheme: () => {},
});

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === "dark") return "dark";
  if (pref === "light") return "light";
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "light";
}

function applyThemeClass(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

export function WebThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>("light");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    let initialPref: ThemePreference = "light";
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored === "light" || stored === "dark" || stored === "system") {
        initialPref = stored;
      }
    } catch {
      // ignore storage errors
    }
    const nextResolved = resolveTheme(initialPref);
    setPreferenceState(initialPref);
    setResolvedTheme(nextResolved);
    applyThemeClass(nextResolved);
  }, []);

  useEffect(() => {
    const nextResolved = resolveTheme(preference);
    setResolvedTheme(nextResolved);
    applyThemeClass(nextResolved);

    if (preference !== "system" || typeof window === "undefined" || !window.matchMedia) {
      return;
    }

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const updated = resolveTheme("system");
      setResolvedTheme(updated);
      applyThemeClass(updated);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    try {
      window.localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      // ignore storage errors
    }
    const nextResolved = resolveTheme(pref);
    setResolvedTheme(nextResolved);
    applyThemeClass(nextResolved);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setPreference]);

  return (
    <WebThemeContext.Provider
      value={{
        preference,
        resolvedTheme,
        isDark: resolvedTheme === "dark",
        setPreference,
        toggleTheme,
      }}
    >
      {children}
    </WebThemeContext.Provider>
  );
}

export function useWebTheme() {
  return useContext(WebThemeContext);
}

export function ThemeModeToggle({ className = "" }: { className?: string }) {
  const { isDark, toggleTheme } = useWebTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={mounted && isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      title={mounted && isDark ? "Switch to Warm Vanilla (Light)" : "Switch to Velvet Obsidian (Dark)"}
      className={`inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#EAE2DA] dark:border-[#3A2F35] bg-[#F5EFEA] dark:bg-[#261F23] text-[#1B1618] dark:text-[#FDF9FA] hover:border-[#D61F4C] dark:hover:border-[#F43F68] hover:text-[#D61F4C] dark:hover:text-[#F43F68] transition-colors cursor-pointer ${className}`}
    >
      {mounted && isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
}

export function ThemeModeSegmentedControl({ className = "" }: { className?: string }) {
  const { preference, setPreference } = useWebTheme();

  const options: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { value: "light", label: "Light", icon: <Sun className="w-3.5 h-3.5" /> },
    { value: "dark", label: "Dark", icon: <Moon className="w-3.5 h-3.5" /> },
    { value: "system", label: "System", icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Theme appearance"
      className={`inline-flex items-center p-1 rounded-full bg-[#F5EFEA] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] ${className}`}
    >
      {options.map((opt) => {
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setPreference(opt.value)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              active
                ? "bg-[#D61F4C] text-white dark:bg-[#F43F68] dark:text-white shadow-xs"
                : "text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]"
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
