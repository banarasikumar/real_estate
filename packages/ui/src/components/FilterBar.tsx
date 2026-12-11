import React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";

export function FilterBar() {
  return (
    <div className="flex items-center gap-3 w-full bg-white dark:bg-[#151E22] p-3 rounded-xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-xs overflow-x-auto no-scrollbar">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5E6668] dark:text-[#97A8AE]" />
        <Input
          placeholder="Search location, neighborhood..."
          className="pl-9 bg-[#F1ECE4] dark:bg-[#1D292E] border-transparent"
        />
      </div>

      <div className="h-6 w-px bg-[#E4DDD2] dark:bg-[#2A393F] hidden md:block"></div>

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
          className="rounded-full gap-2 text-[#0D6E7A] dark:text-[#38BAC8] border-[#B5DCE0] dark:border-[#1F4E56] bg-[#E7F4F5] dark:bg-[#112D32] hover:bg-[#B5DCE0]/50 dark:hover:bg-[#1F4E56]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          More Filters
        </Button>
      </div>
    </div>
  );
}
