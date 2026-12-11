import React from "react";
import { cn } from "../utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "link" | "danger";
  size?: "default" | "sm" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D6E7A]/30 dark:focus-visible:ring-[#38BAC8]/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          {
            "bg-[#0D6E7A] text-white hover:bg-[#09555F] dark:bg-[#38BAC8] dark:text-[#0B1618] dark:hover:bg-[#289CA9] shadow-sm":
              variant === "default",
            "bg-[#F1ECE4] text-[#161A1B] hover:bg-[#E4DDD2] dark:bg-[#1D292E] dark:text-[#F2F6F7] dark:hover:bg-[#2A393F]":
              variant === "secondary",
            "border border-[#E4DDD2] dark:border-[#2A393F] bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]":
              variant === "outline",
            "text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]":
              variant === "ghost",
            "text-[#0D6E7A] dark:text-[#38BAC8] underline-offset-4 hover:underline":
              variant === "link",
            "bg-[#B91C1C] text-white hover:bg-[#991B1B] dark:bg-[#F87171] dark:text-[#0E1417] dark:hover:bg-[#EF4444]":
              variant === "danger",
            "h-9 px-4 py-2": size === "default",
            "h-8 rounded-lg px-3 text-xs": size === "sm",
            "h-10 rounded-xl px-8": size === "lg",
            "h-9 w-9": size === "icon",
          },
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
