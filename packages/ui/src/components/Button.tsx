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
          "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D5C4B]/30 dark:focus-visible:ring-[#2EC4A0]/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          {
            "bg-[#0D5C4B] text-white hover:bg-[#084235] dark:bg-[#2EC4A0] dark:text-[#0A221C] dark:hover:bg-[#22A686] shadow-sm":
              variant === "default",
            "bg-[#F4F2ED] text-[#1C1917] hover:bg-[#E7E5E0] dark:bg-[#22201D] dark:text-[#F5F4F0] dark:hover:bg-[#2E2B27]":
              variant === "secondary",
            "border border-[#E7E5E0] dark:border-[#2E2B27] bg-white dark:bg-[#181614] text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]":
              variant === "outline",
            "text-[#1C1917] dark:text-[#F5F4F0] hover:bg-[#F4F2ED] dark:hover:bg-[#22201D]":
              variant === "ghost",
            "text-[#0D5C4B] dark:text-[#2EC4A0] underline-offset-4 hover:underline":
              variant === "link",
            "bg-[#C53030] text-white hover:bg-[#A62424] dark:bg-[#F87171] dark:text-[#121110] dark:hover:bg-[#EF4444]":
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
