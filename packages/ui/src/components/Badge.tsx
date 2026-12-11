import React from "react";
import { cn } from "../utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "primary" | "secondary" | "success" | "verified" | "luxury" | "featured" | "outline";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D6E7A]/30 dark:focus:ring-[#38BAC8]/30 focus:ring-offset-1",
        {
          "border-[#E4DDD2] dark:border-[#2A393F] bg-[#F1ECE4] dark:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7]":
            variant === "default" || variant === "secondary",
          "border-transparent bg-[#0D6E7A] text-white dark:bg-[#38BAC8] dark:text-[#0B1618]":
            variant === "primary",
          "border-[#BFE0D2] dark:border-[#215240] bg-[#EBF5F0] dark:bg-[#122B22] text-[#1F6B52] dark:text-[#3AC494]":
            variant === "success" || variant === "verified",
          "border-[#E7D4B6] dark:border-[#4A3B22] bg-[#FAF2E6] dark:bg-[#272015] text-[#946526] dark:text-[#D9A760]":
            variant === "luxury" || variant === "featured",
          "border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] bg-transparent":
            variant === "outline",
        },
        className
      )}
      {...props}
    />
  );
}
