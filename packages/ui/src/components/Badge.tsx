import React from "react";
import { cn } from "../utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "primary" | "secondary" | "success" | "verified" | "luxury" | "featured" | "outline";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D5C4B]/30 dark:focus:ring-[#2EC4A0]/30 focus:ring-offset-1",
        {
          "border-[#E7E5E0] dark:border-[#2E2B27] bg-[#F4F2ED] dark:bg-[#22201D] text-[#1C1917] dark:text-[#F5F4F0]":
            variant === "default" || variant === "secondary",
          "border-transparent bg-[#0D5C4B] text-white dark:bg-[#2EC4A0] dark:text-[#0A221C]":
            variant === "primary",
          "border-[#CBE5DC] dark:border-[#1F4B3F] bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0]":
            variant === "success" || variant === "verified",
          "border-[#E9D9BF] dark:border-[#473923] bg-[#FAF5EC] dark:bg-[#282117] text-[#855D2B] dark:text-[#D6B074]":
            variant === "luxury" || variant === "featured",
          "border-[#E7E5E0] dark:border-[#2E2B27] text-[#1C1917] dark:text-[#F5F4F0] bg-transparent":
            variant === "outline",
        },
        className
      )}
      {...props}
    />
  );
}
