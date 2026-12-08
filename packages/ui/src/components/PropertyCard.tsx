"use client";
/* eslint-disable @next/next/no-img-element */
/* eslint-disable jsx-a11y/alt-text */
import React from "react";
import { Heart, MapPin, Bed, Bath, Square, ChevronLeft, ChevronRight, ShieldCheck, Play } from "lucide-react";
import { Badge } from "./Badge";
import { cn } from "../utils";

export interface PropertyCardProps {
  id: string;
  images: string[];
  price: string;
  title: string;
  address: string;
  beds: number;
  baths: number;
  sqft: number;
  isVerified?: boolean;
  hasVideo?: boolean;
  reraId?: string | null;
  isSaved?: boolean;
  onToggleSave?: (e: React.MouseEvent, id: string) => void;
  className?: string;
}

export function PropertyCard({
  id,
  images,
  price,
  title,
  address,
  beds,
  baths,
  sqft,
  isVerified = false,
  hasVideo = false,
  reraId,
  isSaved = false,
  onToggleSave,
  className,
}: PropertyCardProps) {
  const [currentImg, setCurrentImg] = React.useState(0);

  const nextImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImg((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const prevImg = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCurrentImg((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  return (
    <div
      className={cn(
        "group flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#181614] shadow-card transition-all hover:shadow-floating border border-[#E7E5E0] dark:border-[#2E2B27]",
        className
      )}
    >
      {/* Image Carousel */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F2ED] dark:bg-[#22201D]">
        <img
          src={images[currentImg] || "/placeholder.jpg"}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Navigation Arrows (Visible on hover) */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImg}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 dark:bg-[#181614]/85 p-1.5 text-[#1C1917] dark:text-[#F5F4F0] opacity-0 backdrop-blur-sm transition-opacity hover:bg-white dark:hover:bg-[#22201D] group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImg}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/85 dark:bg-[#181614]/85 p-1.5 text-[#1C1917] dark:text-[#F5F4F0] opacity-0 backdrop-blur-sm transition-opacity hover:bg-white dark:hover:bg-[#22201D] group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </>
        )}

        {/* Carousel Dots */}
        {images.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-all",
                  idx === currentImg ? "bg-white w-3" : "bg-white/50"
                )}
              />
            ))}
          </div>
        )}

        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          {isVerified && (
            <Badge variant="luxury" className="shadow-xs backdrop-blur-md">
              <ShieldCheck className="mr-1 h-3 w-3" /> Verified
            </Badge>
          )}
          {reraId && (
            <Badge variant="verified" className="shadow-xs backdrop-blur-md">
              RERA
            </Badge>
          )}
          {hasVideo && (
            <Badge
              variant="outline"
              className="bg-[#1C1917]/80 text-white border-white/15 backdrop-blur-md"
            >
              <Play className="mr-1 h-2.5 w-2.5 fill-current" /> Video
            </Badge>
          )}
        </div>

        {/* Favorite Heart Button (Strict crimson heart rule) */}
        <button
          type="button"
          aria-label={isSaved ? "Remove from saved" : "Save property"}
          onClick={(e) => {
            if (onToggleSave) {
              e.preventDefault();
              e.stopPropagation();
              onToggleSave(e, id);
            }
          }}
          className="absolute right-3 top-3 rounded-full bg-white/80 dark:bg-[#181614]/80 p-2 backdrop-blur-md border border-[#E7E5E0]/70 dark:border-[#2E2B27] transition-all hover:scale-105 cursor-pointer"
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-colors",
              isSaved
                ? "fill-[#E11D48] text-[#E11D48] dark:fill-[#F43F5E] dark:text-[#F43F5E]"
                : "text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0]"
            )}
          />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="text-xl font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
            {price}
          </h3>
        </div>

        <div className="mb-3 flex items-center gap-4 text-xs sm:text-sm text-[#57534E] dark:text-[#A8A29E]">
          <div className="flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#F5F4F0]">
            <Bed className="h-4 w-4 text-[#78716C] dark:text-[#A8A29E]" /> {beds} Beds
          </div>
          <div className="flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#F5F4F0]">
            <Bath className="h-4 w-4 text-[#78716C] dark:text-[#A8A29E]" /> {baths} Baths
          </div>
          <div className="flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#F5F4F0]">
            <Square className="h-4 w-4 text-[#78716C] dark:text-[#A8A29E]" /> {sqft} sqft
          </div>
        </div>

        <p className="line-clamp-1 text-sm font-semibold text-[#1C1917] dark:text-[#F5F4F0]">
          {title}
        </p>
        <p className="line-clamp-1 flex items-center text-xs sm:text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
          <MapPin className="mr-1 h-3.5 w-3.5 flex-shrink-0 text-[#78716C] dark:text-[#A8A29E]" />
          {address}
        </p>
      </div>
    </div>
  );
}
