import React from "react";
import { cn } from "../utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "primary" | "secondary" | "success" | "verified" | "luxury" | "featured" | "outline";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#D61F4C]/30 dark:focus:ring-[#F43F68]/30 focus:ring-offset-1",
        {
          "border-[#EAE2DA] dark:border-[#3A2F35] bg-[#F5EFEA] dark:bg-[#261F23] text-[#1B1618] dark:text-[#FDF9FA]":
            variant === "default" || variant === "secondary",
          "border-transparent bg-[#D61F4C] text-white dark:bg-[#F43F68] dark:text-white":
            variant === "primary",
          "border-[#C5E5D9] dark:border-[#235244] bg-[#EDF7F3] dark:bg-[#122B24] text-[#1A6B54] dark:text-[#34D399]":
            variant === "success" || variant === "verified",
          "border-[#EDD9BC] dark:border-[#4D3A22] bg-[#FBF4E8] dark:bg-[#2E2316] text-[#B5813C] dark:text-[#E0B06A]":
            variant === "luxury" || variant === "featured",
          "border-[#EAE2DA] dark:border-[#3A2F35] text-[#1B1618] dark:text-[#FDF9FA] bg-transparent":
            variant === "outline",
        },
        className
      )}
      {...props}
    />
  );
}
