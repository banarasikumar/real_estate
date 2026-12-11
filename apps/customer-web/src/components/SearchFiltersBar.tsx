"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  X,
  ChevronDown,
  RotateCcw,
  IndianRupee,
  Bed,
  Home,
  Building,
  Sparkles,
  Check,
  Video,
  ShieldCheck,
} from "lucide-react";
import { formatPriceLabel } from "../utils/formatters";

export { formatPriceLabel };

export interface SearchFiltersState {
  query: string;
  listType: "ALL" | "SALE" | "RENT";
  propType: "ALL" | "APARTMENT" | "HOUSE" | "VILLA" | "COMMERCIAL";
  minPrice?: number;
  maxPrice?: number;
  bedrooms?: number | string;
  bathrooms?: number | string;
  hasVideoTour?: boolean;
  reraOnly?: boolean;
}

export interface SearchFiltersBarProps {
  filters: SearchFiltersState;
  onChange: (filters: SearchFiltersState) => void;
  onReset?: () => void;
  totalResults?: number;
  className?: string;
}

const PRICE_PRESETS_MIN = [
  { label: "Any Min", value: undefined },
  { label: "₹20 Lacs", value: 2000000 },
  { label: "₹50 Lacs", value: 5000000 },
  { label: "₹1 Crore", value: 10000000 },
  { label: "₹2 Crores", value: 20000000 },
  { label: "₹5 Crores", value: 50000000 },
];

const PRICE_PRESETS_MAX = [
  { label: "Any Max", value: undefined },
  { label: "₹50 Lacs", value: 5000000 },
  { label: "₹1 Crore", value: 10000000 },
  { label: "₹2 Crores", value: 20000000 },
  { label: "₹5 Crores", value: 50000000 },
  { label: "₹10 Crores+", value: 100000000 },
];

const RENT_PRESETS_MIN = [
  { label: "Any Min", value: undefined },
  { label: "₹10,000", value: 10000 },
  { label: "₹25,000", value: 25000 },
  { label: "₹50,000", value: 50000 },
  { label: "₹1 Lac", value: 100000 },
  { label: "₹2 Lacs", value: 200000 },
];

const RENT_PRESETS_MAX = [
  { label: "Any Max", value: undefined },
  { label: "₹30,000", value: 30000 },
  { label: "₹60,000", value: 60000 },
  { label: "₹1 Lac", value: 100000 },
  { label: "₹2 Lacs", value: 200000 },
  { label: "₹5 Lacs+", value: 500000 },
];

const BED_OPTIONS = [
  { label: "Any", value: "any" },
  { label: "1+", value: "1" },
  { label: "2+", value: "2" },
  { label: "3+", value: "3" },
  { label: "4+", value: "4" },
];

const BATH_OPTIONS = [
  { label: "Any", value: "any" },
  { label: "1+", value: "1" },
  { label: "2+", value: "2" },
  { label: "3+", value: "3" },
  { label: "4+", value: "4" },
];

const PROPERTY_TYPES = [
  { label: "All Property Types", value: "ALL" as const, icon: Home },
  { label: "Apartment / Flat", value: "APARTMENT" as const, icon: Building },
  { label: "Independent House", value: "HOUSE" as const, icon: Home },
  { label: "Luxury Villa", value: "VILLA" as const, icon: Sparkles },
  { label: "Commercial Office / Shop", value: "COMMERCIAL" as const, icon: Building },
];

export default function SearchFiltersBar({
  filters,
  onChange,
  onReset,
  className = "",
}: SearchFiltersBarProps) {
  const [searchInput, setSearchInput] = useState(filters.query || "");
  const [openPopover, setOpenPopover] = useState<"price" | "beds" | "type" | null>(null);

  const [tempMinPrice, setTempMinPrice] = useState<number | undefined>(filters.minPrice);
  const [tempMaxPrice, setTempMaxPrice] = useState<number | undefined>(filters.maxPrice);
  const [tempBeds, setTempBeds] = useState<number | string>(filters.bedrooms || "any");
  const [tempBaths, setTempBaths] = useState<number | string>(filters.bathrooms || "any");

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSearchInput(filters.query || "");
  }, [filters.query]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setOpenPopover(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChange({ ...filters, query: searchInput.trim() });
  };

  const handleClearSearch = () => {
    setSearchInput("");
    onChange({ ...filters, query: "" });
  };

  const handleListTypeChange = (type: "ALL" | "SALE" | "RENT") => {
    onChange({ ...filters, listType: type });
  };

  const handlePropTypeSelect = (
    type: "ALL" | "APARTMENT" | "HOUSE" | "VILLA" | "COMMERCIAL"
  ) => {
    onChange({ ...filters, propType: type });
    setOpenPopover(null);
  };

  const handleApplyPrice = () => {
    onChange({ ...filters, minPrice: tempMinPrice, maxPrice: tempMaxPrice });
    setOpenPopover(null);
  };

  const handleClearPrice = () => {
    setTempMinPrice(undefined);
    setTempMaxPrice(undefined);
    onChange({ ...filters, minPrice: undefined, maxPrice: undefined });
    setOpenPopover(null);
  };

  const handleApplyBedsBaths = () => {
    onChange({
      ...filters,
      bedrooms: tempBeds === "any" ? undefined : tempBeds,
      bathrooms: tempBaths === "any" ? undefined : tempBaths,
    });
    setOpenPopover(null);
  };

  const handleClearBedsBaths = () => {
    setTempBeds("any");
    setTempBaths("any");
    onChange({ ...filters, bedrooms: undefined, bathrooms: undefined });
    setOpenPopover(null);
  };

  const hasActiveFilters = Boolean(
    filters.query ||
      filters.listType !== "ALL" ||
      filters.propType !== "ALL" ||
      filters.minPrice ||
      filters.maxPrice ||
      (filters.bedrooms && filters.bedrooms !== "any") ||
      (filters.bathrooms && filters.bathrooms !== "any") ||
      filters.hasVideoTour ||
      filters.reraOnly
  );

  const handleResetAll = () => {
    setSearchInput("");
    setTempMinPrice(undefined);
    setTempMaxPrice(undefined);
    setTempBeds("any");
    setTempBaths("any");
    setOpenPopover(null);

    if (onReset) {
      onReset();
    } else {
      onChange({
        query: "",
        listType: "ALL",
        propType: "ALL",
        minPrice: undefined,
        maxPrice: undefined,
        bedrooms: undefined,
        bathrooms: undefined,
        hasVideoTour: false,
        reraOnly: false,
      });
    }
  };

  const isPriceActive = Boolean(filters.minPrice || filters.maxPrice);
  const priceButtonText = () => {
    if (filters.minPrice && filters.maxPrice) {
      return `${formatPriceLabel(filters.minPrice)} - ${formatPriceLabel(filters.maxPrice)}`;
    }
    if (filters.minPrice) return `From ${formatPriceLabel(filters.minPrice)}`;
    if (filters.maxPrice) return `Up to ${formatPriceLabel(filters.maxPrice)}`;
    return "Price";
  };

  const isBedsActive = Boolean(
    (filters.bedrooms && filters.bedrooms !== "any") ||
      (filters.bathrooms && filters.bathrooms !== "any")
  );
  const bedsButtonText = () => {
    const parts: string[] = [];
    if (filters.bedrooms && filters.bedrooms !== "any") parts.push(`${filters.bedrooms}+ Beds`);
    if (filters.bathrooms && filters.bathrooms !== "any") parts.push(`${filters.bathrooms}+ Baths`);
    return parts.length > 0 ? parts.join(", ") : "Beds & Baths";
  };

  const selectedPropTypeObj = PROPERTY_TYPES.find((t) => t.value === filters.propType);
  const isTypeActive = filters.propType !== "ALL";

  const minPresets = filters.listType === "RENT" ? RENT_PRESETS_MIN : PRICE_PRESETS_MIN;
  const maxPresets = filters.listType === "RENT" ? RENT_PRESETS_MAX : PRICE_PRESETS_MAX;

  const activePillCls =
    "bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border-[#B5DCE0] dark:border-[#1F4E56] font-bold";
  const idlePillCls =
    "bg-white dark:bg-[#151E22] text-[#3E484B] dark:text-[#97A8AE] border-[#E4DDD2] dark:border-[#2A393F] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]";

  return (
    <div ref={popoverRef} className={`w-full bg-white dark:bg-[#151E22] relative ${className}`}>
      <div className="flex flex-wrap items-center gap-2.5 pb-2">
        {/* Search Input */}
        <form
          onSubmit={handleSearchSubmit}
          className="relative flex-1 min-w-[220px] max-w-full sm:max-w-xs md:max-w-sm"
        >
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#5E6668] dark:text-[#97A8AE] pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="City, locality, project or keyword..."
            className="w-full pl-9 pr-8 py-2 bg-[#FAF7F2] dark:bg-[#1D292E] focus:bg-white dark:focus:bg-[#151E22] text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE] rounded-full border border-[#E4DDD2] dark:border-[#2A393F] focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] focus:ring-2 focus:ring-[#0D6E7A]/20 dark:focus:ring-[#38BAC8]/20 outline-none transition-all"
          />
          {searchInput && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5E6668] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] rounded-full hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>

        {/* Buy / Rent Switch */}
        <div className="inline-flex p-1 bg-[#F1ECE4] dark:bg-[#1D292E] rounded-full border border-[#E4DDD2] dark:border-[#2A393F] select-none">
          {(["ALL", "SALE", "RENT"] as const).map((type) => {
            const active = filters.listType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleListTypeChange(type)}
                className={`px-3 py-1 text-xs font-semibold rounded-full transition-all cursor-pointer ${
                  active
                    ? type === "ALL"
                      ? "bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs"
                      : "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] shadow-xs"
                    : "text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]"
                }`}
              >
                {type === "ALL" ? "All" : type === "SALE" ? "Buy" : "Rent"}
              </button>
            );
          })}
        </div>

        <div className="h-6 w-px bg-[#E4DDD2] dark:bg-[#2A393F] hidden sm:block" />

        {/* Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {/* Price Range */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setTempMinPrice(filters.minPrice);
                setTempMaxPrice(filters.maxPrice);
                setOpenPopover(openPopover === "price" ? null : "price");
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
                isPriceActive ? activePillCls : idlePillCls
              }`}
            >
              <IndianRupee className="w-3.5 h-3.5" />
              <span>{priceButtonText()}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-70 transition-transform ${
                  openPopover === "price" ? "rotate-180" : ""
                }`}
              />
            </button>

            {openPopover === "price" && (
              <div className="absolute left-0 top-full mt-2 w-80 bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-2xl p-4 z-50">
                <div className="flex items-center justify-between pb-3 border-b border-[#E4DDD2] dark:border-[#2A393F]">
                  <h4 className="text-sm font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                    Price Range
                  </h4>
                  <button
                    type="button"
                    onClick={() => setOpenPopover(null)}
                    className="p-1 text-[#5E6668] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 my-4">
                  <div>
                    <label className="block text-xs font-medium text-[#3E484B] dark:text-[#97A8AE] mb-1">
                      Minimum Price
                    </label>
                    <input
                      type="number"
                      placeholder="Min ₹"
                      value={tempMinPrice ?? ""}
                      onChange={(e) =>
                        setTempMinPrice(e.target.value ? Number(e.target.value) : undefined)
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] rounded-xl focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none"
                    />
                    <div className="mt-2 flex flex-wrap gap-1 max-h-24 overflow-y-auto no-scrollbar">
                      {minPresets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setTempMinPrice(preset.value)}
                          className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                            tempMinPrice === preset.value ? activePillCls : idlePillCls
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#3E484B] dark:text-[#97A8AE] mb-1">
                      Maximum Price
                    </label>
                    <input
                      type="number"
                      placeholder="Max ₹"
                      value={tempMaxPrice ?? ""}
                      onChange={(e) =>
                        setTempMaxPrice(e.target.value ? Number(e.target.value) : undefined)
                      }
                      className="w-full px-3 py-2 text-xs bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] text-[#161A1B] dark:text-[#F2F6F7] rounded-xl focus:border-[#0D6E7A] dark:focus:border-[#38BAC8] outline-none"
                    />
                    <div className="mt-2 flex flex-wrap gap-1 max-h-24 overflow-y-auto no-scrollbar">
                      {maxPresets.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setTempMaxPrice(preset.value)}
                          className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
                            tempMaxPrice === preset.value ? activePillCls : idlePillCls
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E4DDD2] dark:border-[#2A393F]">
                  <button
                    type="button"
                    onClick={handleClearPrice}
                    className="text-xs font-medium text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] px-2 py-1 cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyPrice}
                    className="px-4 py-1.5 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                  >
                    Apply Price
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Beds & Baths */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setTempBeds(filters.bedrooms || "any");
                setTempBaths(filters.bathrooms || "any");
                setOpenPopover(openPopover === "beds" ? null : "beds");
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
                isBedsActive ? activePillCls : idlePillCls
              }`}
            >
              <Bed className="w-3.5 h-3.5" />
              <span>{bedsButtonText()}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-70 transition-transform ${
                  openPopover === "beds" ? "rotate-180" : ""
                }`}
              />
            </button>

            {openPopover === "beds" && (
              <div className="absolute left-0 top-full mt-2 w-72 bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-2xl p-4 z-50">
                <div className="flex items-center justify-between pb-3 border-b border-[#E4DDD2] dark:border-[#2A393F]">
                  <h4 className="text-sm font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                    Beds &amp; Bathrooms
                  </h4>
                  <button
                    type="button"
                    onClick={() => setOpenPopover(null)}
                    className="p-1 text-[#5E6668] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] rounded-full cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="my-4 space-y-4">
                  <div>
                    <span className="block text-xs font-semibold text-[#3E484B] dark:text-[#97A8AE] mb-2">
                      Bedrooms
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {BED_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setTempBeds(opt.value)}
                          className={`py-1.5 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                            String(tempBeds) === String(opt.value)
                              ? "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] border-transparent"
                              : idlePillCls
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[#3E484B] dark:text-[#97A8AE] mb-2">
                      Bathrooms
                    </span>
                    <div className="grid grid-cols-5 gap-1.5">
                      {BATH_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setTempBaths(opt.value)}
                          className={`py-1.5 text-xs font-semibold rounded-lg border transition-all text-center cursor-pointer ${
                            String(tempBaths) === String(opt.value)
                              ? "bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] border-transparent"
                              : idlePillCls
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#E4DDD2] dark:border-[#2A393F]">
                  <button
                    type="button"
                    onClick={handleClearBedsBaths}
                    className="text-xs font-medium text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7] px-2 py-1 cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyBedsBaths}
                    className="px-4 py-1.5 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Property Type */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenPopover(openPopover === "type" ? null : "type")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
                isTypeActive ? activePillCls : idlePillCls
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              <span>
                {selectedPropTypeObj ? selectedPropTypeObj.label.split(" ")[0] : "Property Type"}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-70 transition-transform ${
                  openPopover === "type" ? "rotate-180" : ""
                }`}
              />
            </button>

            {openPopover === "type" && (
              <div className="absolute left-0 top-full mt-2 w-64 bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-2xl p-2 z-50">
                <div className="px-3 py-2 text-xs font-bold text-[#5E6668] dark:text-[#97A8AE] uppercase tracking-wider">
                  Select Property Type
                </div>
                <div className="space-y-1">
                  {PROPERTY_TYPES.map((type) => {
                    const IconComp = type.icon;
                    const isSelected = filters.propType === type.value;
                    return (
                      <button
                        key={type.value}
                        type="button"
                        onClick={() => handlePropTypeSelect(type.value)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors text-left cursor-pointer ${
                          isSelected
                            ? "bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] font-semibold"
                            : "text-[#161A1B] dark:text-[#F2F6F7] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <IconComp
                            className={`w-4 h-4 ${
                              isSelected ? "text-[#0D6E7A] dark:text-[#38BAC8]" : "text-[#5E6668]"
                            }`}
                          />
                          <span>{type.label}</span>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Video Tour Filter Toggle */}
          <button
            type="button"
            onClick={() => onChange({ ...filters, hasVideoTour: !filters.hasVideoTour })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
              filters.hasVideoTour ? activePillCls : idlePillCls
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span>Video Tour</span>
          </button>

          {/* RERA Verified Toggle */}
          <button
            type="button"
            onClick={() => onChange({ ...filters, reraOnly: !filters.reraOnly })}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
              filters.reraOnly
                ? "bg-[#FAF2E6] dark:bg-[#272015] text-[#946526] dark:text-[#D9A760] border-[#E7D4B6] dark:border-[#4A3B22] font-bold"
                : idlePillCls
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>RERA Verified</span>
          </button>

          {/* Reset Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#0D6E7A] dark:text-[#38BAC8] bg-[#E7F4F5] dark:bg-[#112D32] hover:opacity-85 border border-[#B5DCE0] dark:border-[#1F4E56] transition-all cursor-pointer"
              title="Reset all active filters"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
