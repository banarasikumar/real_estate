import React from "react";
import { cn } from "../utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-lg border border-[#EAE2DA] dark:border-[#3A2F35] bg-white dark:bg-[#1C171A] px-3 py-1 text-sm text-[#1B1618] dark:text-[#FDF9FA] shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[#83777C] dark:placeholder:text-[#B8A7AE] focus-visible:outline-none focus-visible:border-[#D61F4C] dark:focus-visible:border-[#F43F68] focus-visible:ring-2 focus-visible:ring-[#D61F4C]/20 dark:focus-visible:ring-[#F43F68]/20 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";
