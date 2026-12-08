import React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";

export function FilterBar() {
  return (
    <div className="flex items-center gap-3 w-full bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] shadow-xs overflow-x-auto no-scrollbar">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#83777C] dark:text-[#B8A7AE]" />
        <Input
          placeholder="Search location, neighborhood..."
          className="pl-9 bg-[#F5EFEA] dark:bg-[#261F23] border-transparent"
        />
      </div>

      <div className="h-6 w-px bg-[#EAE2DA] dark:bg-[#3A2F35] hidden md:block"></div>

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
          className="rounded-full gap-2 text-[#D61F4C] dark:text-[#F43F68] border-[#F7C6D2] dark:border-[#5E2538] bg-[#FFF0F3] dark:bg-[#351722] hover:bg-[#F7C6D2]/50 dark:hover:bg-[#5E2538]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          More Filters
        </Button>
      </div>
    </div>
  );
}
