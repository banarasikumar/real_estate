import React from "react";
import { cn } from "../utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-[#E7E5E0] dark:border-[#2E2B27] bg-white dark:bg-[#181614] px-3 py-1 text-sm text-[#1C1917] dark:text-[#F5F4F0] shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#78716C] dark:placeholder:text-[#A8A29E] focus-visible:outline-none focus-visible:border-[#0D5C4B] dark:focus-visible:border-[#2EC4A0] focus-visible:ring-2 focus-visible:ring-[#0D5C4B]/20 dark:focus-visible:ring-[#2EC4A0]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
