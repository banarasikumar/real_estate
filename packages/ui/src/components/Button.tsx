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
          "inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D61F4C]/30 dark:focus-visible:ring-[#F43F68]/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          {
            "bg-[#D61F4C] text-white hover:bg-[#AC143B] dark:bg-[#F43F68] dark:text-white dark:hover:bg-[#D61F4C] shadow-sm":
              variant === "default",
            "bg-[#F5EFEA] text-[#1B1618] hover:bg-[#EAE2DA] dark:bg-[#261F23] dark:text-[#FDF9FA] dark:hover:bg-[#3A2F35]":
              variant === "secondary",
            "border border-[#EAE2DA] dark:border-[#3A2F35] bg-white dark:bg-[#1C171A] text-[#1B1618] dark:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23]":
              variant === "outline",
            "text-[#1B1618] dark:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23]":
              variant === "ghost",
            "text-[#D61F4C] dark:text-[#F43F68] underline-offset-4 hover:underline":
              variant === "link",
            "bg-[#B91C1C] text-white hover:bg-[#991B1B] dark:bg-[#F87171] dark:text-[#120F11] dark:hover:bg-[#EF4444]":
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
