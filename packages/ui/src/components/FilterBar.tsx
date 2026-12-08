import React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";

export function FilterBar() {
  return (
    <div className="flex items-center gap-3 w-full bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] shadow-xs overflow-x-auto no-scrollbar">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#78716C] dark:text-[#A8A29E]" />
        <Input
          placeholder="Search location, neighborhood..."
          className="pl-9 bg-[#F4F2ED] dark:bg-[#22201D] border-transparent"
        />
      </div>

      <div className="h-6 w-px bg-[#E7E5E0] dark:bg-[#2E2B27] hidden md:block"></div>

      <div className="flex gap-2 min-w-max">
        <Button variant="outline" size="sm" className="rounded-full">
          Price
        </Button>
        <Button variant="outline" size="sm" className="rounded-full">
          Beds &amp; Baths
        </Button>
        <Button variant="outline" size="sm" className="rounded-full">
          Home Type
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="rounded-full gap-2 text-[#0D5C4B] dark:text-[#2EC4A0] border-[#CBE5DC] dark:border-[#1F4B3F] bg-[#EEF7F4] dark:bg-[#132A24] hover:bg-[#CBE5DC]/50 dark:hover:bg-[#1F4B3F]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          More Filters
        </Button>
      </div>
    </div>
  );
}
