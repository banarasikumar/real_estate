import React from "react";
import { Search, MapPin, Bed, Bath, Square, Sparkles, Compass, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { getDemo360MediaForProperty, getDemoVideoMediaForProperty, getPublishedProperties } from "@repo/api";
import SafeImage from "../components/SafeImage";
import { formatPricePill } from "../utils/formatters";

const MOCK_PROPERTIES = [
  {
    id: "prop-1",
    title: "Sea-Facing Luxury Penthouse in Bandra West",
    address: "Carter Road, Bandra West, Mumbai",
    price: 65000000,
    beds: 4,
    baths: 4,
    sqft: 3400,
    images: ["https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80"],
    isVerified: true,
  },
  {
    id: "prop-2",
    title: "Modern 3 BHK High-Rise Apartment with Skyline View",
    address: "Lower Parel, Mumbai",
    price: 32000000,
    beds: 3,
    baths: 3,
    sqft: 1850,
    images: ["https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80"],
    isVerified: true,
  },
  {
    id: "prop-3",
    title: "Contemporary Garden Villa with Private Pool",
    address: "Palm Meadows, Whitefield, Bangalore",
    price: 48000000,
    beds: 5,
    baths: 5,
    sqft: 4500,
    images: ["https://images.unsplash.com/photo-1613490908836-e05e54d6d654?w=800&q=80"],
    isVerified: true,
  },
  {
    id: "prop-4",
    title: "Designer Residence near Metro Corridor",
    address: "Indiranagar, Bangalore",
    price: 35000,
    beds: 1,
    baths: 1,
    sqft: 650,
    images: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80"],
    isVerified: false,
  },
].map((p) => ({
  ...p,
  property_media: [
    ...p.images.map((url, idx) => ({
      id: `${p.id}-photo-${idx}`,
      url,
      type: "IMAGE" as const,
      media_kind: "PHOTO" as const,
      display_order: idx,
      is_featured: idx === 0,
    })),
    ...getDemo360MediaForProperty(p.id, 3),
    ...getDemoVideoMediaForProperty(p.id, 3),
  ],
}));

export default async function CustomerHomePage() {
  let properties = MOCK_PROPERTIES;
  try {
    const fetched = await getPublishedProperties();
    if (fetched && fetched.length > 0) {
      properties = fetched as any;
    }
  } catch (error) {
    console.error("Failed to fetch properties:", error);
  }

  return (
    <div className="flex flex-col w-full bg-[#FAF7F2] dark:bg-[#0E1417] transition-colors duration-200">
      {/* Executive Velvet Obsidian Hero */}
      <section className="relative flex min-h-[560px] w-full flex-col items-center justify-center bg-[#161A1B] px-4 py-20 text-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&q=80"
            alt="Luxury architectural residence"
            className="h-full w-full object-cover opacity-30 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#161A1B] via-[#161A1B]/55 to-[#161A1B]/30" />
        </div>

        <div className="z-10 flex max-w-3xl flex-col items-center gap-6">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-[#D9A760]/30 text-[#D9A760] text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Direct from Verified Owners · Zero Buyer Brokerage</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Curated homes crafted for <span className="text-[#38BAC8]">lasting value</span>.
          </h1>
          <p className="text-base text-[#E4DDD2] sm:text-lg max-w-xl">
            Explore RERA-verified luxury residences across Mumbai, Bengaluru &amp; Delhi NCR with video tours and transparent closing costs.
          </p>

          {/* Search Form */}
          <form
            action="/search"
            method="GET"
            className="mt-4 flex w-full max-w-2xl items-center rounded-full bg-white dark:bg-[#151E22] p-2 shadow-2xl border border-[#E4DDD2] dark:border-[#2A393F]"
          >
            <div className="flex flex-1 items-center px-4">
              <Search className="h-5 w-5 text-[#5E6668] dark:text-[#97A8AE] flex-shrink-0" />
              <input
                type="text"
                name="q"
                placeholder="Search city (e.g. Mumbai, Bengaluru, Delhi) or locality..."
                className="w-full bg-transparent px-3 py-2 text-sm font-medium text-[#161A1B] dark:text-[#F2F6F7] outline-none placeholder:text-[#5E6668] dark:placeholder:text-[#97A8AE]"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] px-7 py-3 text-sm font-bold text-white dark:text-[#0B1618] transition-all shadow-md active:scale-95 cursor-pointer"
            >
              Search
            </button>
          </form>

          {/* Quick Search Tags */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs">
            <span className="text-[#8A9294] font-medium mr-1">Popular:</span>
            <Link
              href="/search?q=Mumbai"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm border border-white/10 transition-colors"
            >
              Mumbai
            </Link>
            <Link
              href="/search?q=Bangalore"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm border border-white/10 transition-colors"
            >
              Bengaluru
            </Link>
            <Link
              href="/search?q=Delhi"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm border border-white/10 transition-colors"
            >
              Delhi NCR
            </Link>
            <Link
              href="/search?listType=SALE"
              className="px-3 py-1 rounded-full bg-[#0D6E7A]/40 hover:bg-[#0D6E7A]/60 text-[#38BAC8] border border-[#38BAC8]/35 transition-colors font-semibold"
            >
              Buy Homes
            </Link>
            <Link
              href="/search?listType=RENT"
              className="px-3 py-1 rounded-full bg-[#0D6E7A]/40 hover:bg-[#0D6E7A]/60 text-[#38BAC8] border border-[#38BAC8]/35 transition-colors font-semibold"
            >
              Rentals
            </Link>
            <Link
              href="/search?propType=VILLA"
              className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm border border-white/10 transition-colors"
            >
              Luxury Villas
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Properties Section */}
      <section className="container mx-auto px-4 py-16 max-w-7xl">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0D6E7A] dark:text-[#38BAC8] font-bold text-xs uppercase tracking-wider mb-1">
              <Compass className="w-4 h-4" />
              <span>Hand-picked listings</span>
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#161A1B] dark:text-[#F2F6F7]">
              Featured Residences
            </h2>
            <p className="mt-1 text-sm text-[#3E484B] dark:text-[#97A8AE]">
              Discover verified homes with architectural tours and transparent stamp duty estimates.
            </p>
          </div>
          <Link
            href="/search"
            className="hidden sm:inline-flex items-center gap-1 text-sm font-bold text-[#0D6E7A] dark:text-[#38BAC8] hover:underline transition-colors"
          >
            <span>Explore all on map</span>
            <span>&rarr;</span>
          </Link>
        </div>

        {/* Property Grid */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property: any) => {
            const displayPrice = formatPricePill(property.price);
            const displayImg =
              property.property_media?.[0]?.url ||
              property.images?.[0] ||
              "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80";

            return (
              <Link
                href={`/property/${property.id}`}
                key={property.id}
                className="group flex flex-col bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden shadow-card hover:shadow-floating transition-all duration-300 cursor-pointer"
              >
                <div className="relative aspect-[16/11] overflow-hidden bg-[#F1ECE4] dark:bg-[#1D292E]">
                  <SafeImage
                    src={displayImg}
                    alt={property.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {property.isVerified && (
                    <div className="absolute top-4 left-4 bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6] text-xs font-bold px-3 py-1 rounded-full shadow-sm flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verified</span>
                    </div>
                  )}
                  <div className="absolute bottom-4 left-4 bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl shadow-md border border-[#E4DDD2] dark:border-[#2A393F]">
                    <span className="font-extrabold text-[#161A1B] dark:text-[#F2F6F7] text-base tabular-nums">
                      {displayPrice}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex flex-col flex-1">
                  <h3 className="font-bold text-base text-[#161A1B] dark:text-[#F2F6F7] mb-1 line-clamp-1 group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors">
                    {property.title}
                  </h3>
                  <div className="flex items-center text-[#3E484B] dark:text-[#97A8AE] text-xs mb-4">
                    <MapPin className="w-3.5 h-3.5 mr-1 flex-shrink-0 text-[#5E6668] dark:text-[#97A8AE]" />
                    <span className="truncate">{property.address || "Prime Location"}</span>
                  </div>

                  <div className="mt-auto grid grid-cols-3 gap-3 pt-4 border-t border-[#E4DDD2] dark:border-[#2A393F] text-xs">
                    <div className="flex items-center gap-1.5 text-[#161A1B] dark:text-[#F2F6F7] font-medium">
                      <Bed className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE]" />
                      <span>{property.bedrooms || property.beds || "-"} Beds</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#161A1B] dark:text-[#F2F6F7] font-medium">
                      <Bath className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE]" />
                      <span>{property.bathrooms || property.baths || "-"} Baths</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[#161A1B] dark:text-[#F2F6F7] font-medium">
                      <Square className="w-4 h-4 text-[#5E6668] dark:text-[#97A8AE]" />
                      <span>{property.area_sqft || property.sqft || "-"} sqft</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center sm:hidden">
          <Link
            href="/search"
            className="w-full text-center rounded-2xl bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] px-8 py-3.5 text-sm font-bold text-white dark:text-[#0B1618] shadow-md transition-colors"
          >
            Explore all on Map
          </Link>
        </div>
      </section>
    </div>
  );
}
