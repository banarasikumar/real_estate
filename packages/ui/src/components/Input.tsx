import React from "react";
import { cn } from "../utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-[#E4DDD2] dark:border-[#2A393F] bg-white dark:bg-[#151E22] px-3 py-1 text-sm text-[#161A1B] dark:text-[#F2F6F7] shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] focus-visible:outline-none focus-visible:border-[#0D6E7A] dark:focus-visible:border-[#38BAC8] focus-visible:ring-2 focus-visible:ring-[#0D6E7A]/20 dark:focus-visible:ring-[#38BAC8]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
