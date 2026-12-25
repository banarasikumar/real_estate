"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef, useTransition, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  MapPin,
  Bed,
  Bath,
  Square,
  ShieldCheck,
  Map as MapIcon,
  List as ListIcon,
  ArrowUpDown,
  RotateCcw,
  Search,
  X,
  Video,
} from "lucide-react";
import { getDemo360MediaForProperty, getDemoVideoMediaForProperty, searchProperties, Property, useAuth, toggleSavedProperty, getSavedProperties } from "@repo/api";
import SearchFiltersBar, {
  SearchFiltersState,
} from "../../components/SearchFiltersBar";
import MapboxView, {
  MapProperty,
  MapBounds,
  getDeterministicCoords,
  isPointInPolygon,
} from "../../components/MapboxView";
import { formatPricePill, formatPriceLabel } from "../../utils/formatters";
import SafeImage from "../../components/SafeImage";
import SavePropertyButton from "../../components/SavePropertyButton";

// Realistic fallback sample properties
const SEED_PROPERTIES: MapProperty[] = [
  {
    id: "prop-1",
    title: "Sea-Facing Luxury Penthouse in Bandra West",
    description: "Ultra-luxury duplex penthouse with uninterrupted Arabian Sea views, private terrace pool, and Italian marble finishes.",
    address: "Carter Road, Bandra West, Mumbai",
    price: 65000000,
    area_sqft: 3400,
    bedrooms: 4,
    bathrooms: 4,
    prop_type: "APARTMENT",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 19.062,
    longitude: 72.824,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=800&q=80",
    ],
  },
  {
    id: "prop-2",
    title: "Modern 3 BHK High-Rise Apartment with Skyline View",
    description: "Spacious modern apartment with floor-to-ceiling windows, smart home automation, and clubhouse access.",
    address: "Lower Parel, Mumbai",
    price: 32000000,
    area_sqft: 1850,
    bedrooms: 3,
    bathrooms: 3,
    prop_type: "APARTMENT",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 19.001,
    longitude: 72.829,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&q=80",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=800&q=80",
    ],
  },
  {
    id: "prop-3",
    title: "Contemporary Garden Villa with Private Pool",
    description: "Exclusive gated community villa featuring manicured private gardens, heated pool, and solar power.",
    address: "Palm Meadows, Whitefield, Bangalore",
    price: 48000000,
    area_sqft: 4500,
    bedrooms: 5,
    bathrooms: 5,
    prop_type: "VILLA",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 12.9698,
    longitude: 77.75,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1613490908836-e05e54d6d654?w=800&q=80",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
    ],
  },
  {
    id: "prop-4",
    title: "Cozy Furnished Studio near Metro Station",
    description: "Charming, well-lit studio apartment ideal for working professionals, walking distance to metro.",
    address: "Indiranagar, Bangalore",
    price: 35000,
    area_sqft: 650,
    bedrooms: 1,
    bathrooms: 1,
    prop_type: "APARTMENT",
    list_type: "RENT",
    status: "PUBLISHED",
    latitude: 12.9784,
    longitude: 77.6408,
    isVerified: false,
    images: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=80",
    ],
  },
  {
    id: "prop-5",
    title: "Grand Independent Bungalow in Vasant Vihar",
    description: "Stately independent house with lush lawn, servant quarters, and 4-car covered parking.",
    address: "Vasant Vihar, South Delhi",
    price: 125000000,
    area_sqft: 6000,
    bedrooms: 5,
    bathrooms: 6,
    prop_type: "HOUSE",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 28.5603,
    longitude: 77.1627,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=800&q=80",
    ],
  },
  {
    id: "prop-6",
    title: "Premium Grade-A Commercial Office Floor",
    description: "Fully furnished corporate office floor with conference rooms, cabins, and 100% power backup.",
    address: "BKC, Bandra Kurla Complex, Mumbai",
    price: 250000,
    area_sqft: 3200,
    bedrooms: 0,
    bathrooms: 2,
    prop_type: "COMMERCIAL",
    list_type: "RENT",
    status: "PUBLISHED",
    latitude: 19.066,
    longitude: 72.868,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1497366216548-37526070297c?w=800&q=80",
    ],
  },
  {
    id: "prop-7",
    title: "Chic 2 BHK Lakeview Apartment in Powai",
    description: "Serene lake facing corner residence with clubhouse, gym, and jogging tracks in Hiranandani.",
    address: "Hiranandani Gardens, Powai, Mumbai",
    price: 22000000,
    area_sqft: 1150,
    bedrooms: 2,
    bathrooms: 2,
    prop_type: "APARTMENT",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 19.1176,
    longitude: 72.906,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=80",
    ],
  },
  {
    id: "prop-8",
    title: "Portuguese Style Heritage Villa with Private Pool",
    description: "Tranquil Portuguese villa surrounded by greenery with private pool and antique verandah.",
    address: "Candolim, North Goa",
    price: 38000000,
    area_sqft: 3600,
    bedrooms: 4,
    bathrooms: 4,
    prop_type: "VILLA",
    list_type: "SALE",
    status: "PUBLISHED",
    latitude: 15.5186,
    longitude: 73.7681,
    isVerified: true,
    images: [
      "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=800&q=80",
    ],
  },
].map((p) => ({
  ...p,
  property_media: [
    ...(p.images || []).map((url, idx) => ({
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

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { session } = useAuth();
  const [isPending, startTransition] = useTransition();

  // Parse Initial Filters from URL Query Params
  const [filters, setFilters] = useState<SearchFiltersState>(() => {
    const q = searchParams.get("q") || searchParams.get("query") || "";
    const listType = (searchParams.get("listType") || searchParams.get("type") || "ALL").toUpperCase() as
      | "ALL"
      | "SALE"
      | "RENT";
    const propType = (searchParams.get("propType") || "ALL").toUpperCase() as
      | "ALL"
      | "APARTMENT"
      | "HOUSE"
      | "VILLA"
      | "COMMERCIAL";
    const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined;
    const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
    const bedrooms = searchParams.get("bedrooms") || undefined;
    const bathrooms = searchParams.get("bathrooms") || undefined;
    const hasVideoTour = searchParams.get("hasVideoTour") === "1";
    const reraOnly = searchParams.get("reraOnly") === "1";

    return {
      query: q,
      listType: ["ALL", "SALE", "RENT"].includes(listType) ? listType : "ALL",
      propType: ["ALL", "APARTMENT", "HOUSE", "VILLA", "COMMERCIAL"].includes(propType) ? propType : "ALL",
      minPrice: isNaN(minPrice!) ? undefined : minPrice,
      maxPrice: isNaN(maxPrice!) ? undefined : maxPrice,
      bedrooms,
      bathrooms,
      hasVideoTour,
      reraOnly,
    };
  });

  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc" | "area_desc">("newest");
  const [results, setResults] = useState<MapProperty[]>(SEED_PROPERTIES);
  const [isLoading, setIsLoading] = useState(true);

  // Zillow-style custom border drawing tool boundary polygon
  const [drawnPolygon, setDrawnPolygon] = useState<[number, number][] | null>(null);

  const handleDrawnPolygonChange = useCallback((polygon: [number, number][] | null) => {
    setDrawnPolygon(polygon);
  }, []);

  // Filter listings based on drawn boundary polygon + Video Tour / RERA toggles
  const displayedResults = useMemo(() => {
    let list = results;

    if (filters.hasVideoTour) {
      list = list.filter((property) =>
        Array.isArray(property.property_media)
          ? property.property_media.some(
              (m: any) => m?.media_kind === "VIDEO" || m?.type === "VIDEO"
            )
          : false
      );
    }

    if (filters.reraOnly) {
      list = list.filter((property) =>
        Boolean(property.rera_id || property.is_verified || property.isVerified)
      );
    }

    if (!drawnPolygon || drawnPolygon.length < 3) {
      return list;
    }
    return list.filter((property, idx) => {
      const coords = getDeterministicCoords(property, idx);
      const lat =
        typeof property.latitude === "number" && property.latitude !== 0 && !isNaN(property.latitude)
          ? property.latitude
          : coords.lat;
      const lng =
        typeof property.longitude === "number" && property.longitude !== 0 && !isNaN(property.longitude)
          ? property.longitude
          : coords.lng;
      return isPointInPolygon([lng, lat], drawnPolygon);
    });
  }, [results, drawnPolygon, filters.hasVideoTour, filters.reraOnly]);

  // Sync state between List & Map
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);

  // Track "Already Viewed" listings (persisted across sessions/pages)
  const [viewedPropertyIds, setViewedPropertyIds] = useState<Set<string>>(new Set());

  // Track user saved/favorited properties
  const [savedPropertyIds, setSavedPropertyIds] = useState<string[]>([]);

  // Load viewed property IDs from sessionStorage on client
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem("agy_viewed_property_ids");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setViewedPropertyIds(new Set(parsed));
        }
      }
    } catch {
      // Ignore sessionStorage availability errors
    }
  }, []);

  // Helper to mark a property as viewed and store it
  const markPropertyAsViewed = useCallback((propertyId: string) => {
    setViewedPropertyIds((prev) => {
      if (prev.has(propertyId)) return prev;
      const updated = new Set(prev).add(propertyId);
      try {
        sessionStorage.setItem("agy_viewed_property_ids", JSON.stringify(Array.from(updated)));
      } catch {
        // Ignore quota errors
      }
      return updated;
    });
  }, []);

  // Fetch saved property IDs for the authenticated user
  useEffect(() => {
    if (session?.user?.id) {
      getSavedProperties(session.user.id)
        .then((savedProps) => {
          if (Array.isArray(savedProps)) {
            const ids = savedProps
              .map((p: any) => p?.id)
              .filter((id): id is string => typeof id === "string" && Boolean(id));
            setSavedPropertyIds(ids);
          }
        })
        .catch((err) => {
          console.error("Error loading saved properties for user:", err);
        });
    } else {
      setSavedPropertyIds([]);
    }
  }, [session?.user?.id]);

  // Mobile View Mode Switcher: "list" | "map"
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

  // Dynamic Bounding Box & "Search as I move the map" state
  const [searchAsMapMoves, setSearchAsMapMoves] = useState<boolean>(true);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);

  // Synchronized refs for fresh callback closures
  const searchAsMapMovesRef = useRef(searchAsMapMoves);
  searchAsMapMovesRef.current = searchAsMapMoves;

  const mapBoundsRef = useRef(mapBounds);
  mapBoundsRef.current = mapBounds;

  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const sortByRef = useRef(sortBy);
  sortByRef.current = sortBy;

  // Two-way hover & click sync: scroll listing card into view in the results list
  const scrollCardIntoView = useCallback((propertyId: string) => {
    const cardEl = document.getElementById(`property-card-${propertyId}`);
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, []);

  const handleMarkerHover = useCallback(
    (propertyId: string | null) => {
      setHoveredPropertyId(propertyId);
      if (propertyId) {
        scrollCardIntoView(propertyId);
      }
    },
    [scrollCardIntoView]
  );

  const handleMarkerSelect = useCallback(
    (property: MapProperty | null) => {
      setSelectedPropertyId(property?.id || null);
      if (property?.id) {
        markPropertyAsViewed(property.id);
        scrollCardIntoView(property.id);
      }
    },
    [scrollCardIntoView, markPropertyAsViewed]
  );

  // Handle Save / Favorite toggle from map popup preview
  const handleToggleSave = useCallback(
    async (propertyId: string) => {
      if (!session?.user?.id) {
        router.push("/login");
        return;
      }
      // Optimistic update for immediate visual feedback
      setSavedPropertyIds((prev) =>
        prev.includes(propertyId) ? prev.filter((id) => id !== propertyId) : [...prev, propertyId]
      );
      try {
        const result = await toggleSavedProperty(session.user.id, propertyId);
        if (result && typeof result.isSaved === "boolean") {
          setSavedPropertyIds((prev) =>
            result.isSaved
              ? Array.from(new Set([...prev, propertyId]))
              : prev.filter((id) => id !== propertyId)
          );
        }
      } catch (err) {
        console.error("Error toggling saved property from map preview:", err);
      }
    },
    [session?.user?.id, router]
  );

  // Fetch properties from Supabase API / Fallback
  const fetchProperties = useCallback(
    async (
      currentFilters: SearchFiltersState,
      currentSort: string,
      currentBounds?: MapBounds | null,
      moveSearchActive?: boolean
    ) => {
      setIsLoading(true);
      try {
        const isMoveEnabled =
          moveSearchActive !== undefined ? moveSearchActive : searchAsMapMovesRef.current;
        const boundsToUse = isMoveEnabled && currentBounds ? currentBounds : undefined;

        const dbParams = {
          query: currentFilters.query,
          list_type: currentFilters.listType,
          prop_type: currentFilters.propType,
          min_price: currentFilters.minPrice,
          max_price: currentFilters.maxPrice,
          bedrooms: currentFilters.bedrooms,
          bathrooms: currentFilters.bathrooms,
          sortBy: currentSort as any,
          bounds: boundsToUse,
        };

        const fetched = await searchProperties(dbParams);

        if (fetched && fetched.length > 0) {
          setResults(fetched as MapProperty[]);
        } else {
          // Fallback filter over SEED_PROPERTIES
          let filtered = [...SEED_PROPERTIES];

          if (boundsToUse) {
            filtered = filtered.filter((p, idx) => {
              const coords = getDeterministicCoords(p, idx);
              const lat =
                typeof p.latitude === "number" && p.latitude !== 0 ? p.latitude : coords.lat;
              const lng =
                typeof p.longitude === "number" && p.longitude !== 0 ? p.longitude : coords.lng;
              return (
                lat >= boundsToUse.south &&
                lat <= boundsToUse.north &&
                lng >= boundsToUse.west &&
                lng <= boundsToUse.east
              );
            });
          }

          if (currentFilters.listType && currentFilters.listType !== "ALL") {
            filtered = filtered.filter((p) => p.list_type === currentFilters.listType);
          }

          if (currentFilters.propType && currentFilters.propType !== "ALL") {
            filtered = filtered.filter((p) => p.prop_type === currentFilters.propType);
          }

          if (currentFilters.minPrice) {
            filtered = filtered.filter((p) => Number(p.price) >= currentFilters.minPrice!);
          }

          if (currentFilters.maxPrice) {
            filtered = filtered.filter((p) => Number(p.price) <= currentFilters.maxPrice!);
          }

          if (currentFilters.bedrooms && currentFilters.bedrooms !== "any") {
            filtered = filtered.filter((p) => (p.bedrooms || 0) >= Number(currentFilters.bedrooms));
          }

          if (currentFilters.bathrooms && currentFilters.bathrooms !== "any") {
            filtered = filtered.filter((p) => (p.bathrooms || 0) >= Number(currentFilters.bathrooms));
          }

          if (currentFilters.query && currentFilters.query.trim()) {
            const q = currentFilters.query.toLowerCase().trim();
            filtered = filtered.filter(
              (p) =>
                p.title?.toLowerCase().includes(q) ||
                p.address?.toLowerCase().includes(q) ||
                p.description?.toLowerCase().includes(q)
            );
          }

          // Apply sort
          if (currentSort === "price_asc") {
            filtered.sort((a, b) => Number(a.price) - Number(b.price));
          } else if (currentSort === "price_desc") {
            filtered.sort((a, b) => Number(b.price) - Number(a.price));
          } else if (currentSort === "area_desc") {
            filtered.sort((a, b) => (b.area_sqft || 0) - (a.area_sqft || 0));
          }

          setResults(filtered);
        }
      } catch (err) {
        console.error("Error fetching properties for search page:", err);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Dynamic Bounding Box change handler from Map
  const handleBoundsChange = useCallback(
    (bounds: MapBounds) => {
      setMapBounds(bounds);
      mapBoundsRef.current = bounds;
      if (searchAsMapMovesRef.current) {
        fetchProperties(filtersRef.current, sortByRef.current, bounds, true);
      }
    },
    [fetchProperties]
  );

  // Toggle "Search as I move the map"
  const handleToggleSearchAsMapMoves = useCallback(
    (enabled: boolean) => {
      setSearchAsMapMoves(enabled);
      searchAsMapMovesRef.current = enabled;
      fetchProperties(
        filtersRef.current,
        sortByRef.current,
        mapBoundsRef.current,
        enabled
      );
    },
    [fetchProperties]
  );

  // Update URL and trigger search on filter changes
  const handleFilterChange = (newFilters: SearchFiltersState) => {
    setFilters(newFilters);

    // Sync URL params without full page reload
    const params = new URLSearchParams();
    if (newFilters.query) params.set("q", newFilters.query);
    if (newFilters.listType !== "ALL") params.set("listType", newFilters.listType);
    if (newFilters.propType !== "ALL") params.set("propType", newFilters.propType);
    if (newFilters.minPrice) params.set("minPrice", String(newFilters.minPrice));
    if (newFilters.maxPrice) params.set("maxPrice", String(newFilters.maxPrice));
    if (newFilters.bedrooms && newFilters.bedrooms !== "any") params.set("bedrooms", String(newFilters.bedrooms));
    if (newFilters.bathrooms && newFilters.bathrooms !== "any") params.set("bathrooms", String(newFilters.bathrooms));
    if (newFilters.hasVideoTour) params.set("hasVideoTour", "1");
    if (newFilters.reraOnly) params.set("reraOnly", "1");

    const newQuery = params.toString();
    const targetUrl = newQuery ? `/search?${newQuery}` : "/search";
    router.replace(targetUrl, { scroll: false });

    fetchProperties(newFilters, sortBy, mapBoundsRef.current, searchAsMapMovesRef.current);
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as any;
    setSortBy(val);
    fetchProperties(filters, val, mapBoundsRef.current, searchAsMapMovesRef.current);
  };

  useEffect(() => {
    fetchProperties(filters, sortBy);
  }, []); // Initial load

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] w-full overflow-hidden bg-[#FAF7F2] dark:bg-[#0E1417]">
      {/* Top Filter Bar Header */}
      <div className="w-full border-b border-[#E4DDD2] dark:border-[#2A393F] bg-white dark:bg-[#151E22] z-20 px-4 pt-3 pb-2 shadow-xs">
        <SearchFiltersBar
          filters={filters}
          onChange={handleFilterChange}
          totalResults={displayedResults.length}
        />
      </div>

      {/* Split-Screen Dual View Layout */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Left Side: Property Listings Column */}
        <div
          className={`w-full md:w-1/2 lg:w-3/5 h-full overflow-y-auto bg-[#FAF7F2] dark:bg-[#0E1417] p-4 lg:p-6 no-scrollbar transition-all ${
            mobileView === "map" ? "hidden md:block" : "block"
          }`}
        >
          {/* Results Header: Count & Sorting */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4DDD2] dark:border-[#2A393F]">
            <div>
              <h1 className="text-xl font-extrabold text-[#161A1B] dark:text-[#F2F6F7] tracking-tight">
                {filters.query ? `Properties in "${filters.query}"` : "Explore All Properties"}
              </h1>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <p className="text-xs font-semibold text-[#3E484B] dark:text-[#97A8AE]">
                  {isLoading
                    ? "Searching..."
                    : drawnPolygon && drawnPolygon.length >= 3
                    ? `${displayedResults.length} homes in drawn boundary`
                    : `${displayedResults.length} homes available`}
                  {filters.listType === "SALE" && " · For Sale"}
                  {filters.listType === "RENT" && " · For Rent"}
                </p>
                {drawnPolygon && drawnPolygon.length >= 3 && (
                  <button
                    type="button"
                    onClick={() => setDrawnPolygon(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] transition-colors border border-[#B5DCE0] dark:border-[#1F4E56] cursor-pointer shadow-xs"
                    title="Clear drawn boundary"
                  >
                    <span>Clear Boundary</span>
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-[#3E484B] dark:text-[#97A8AE] hidden sm:flex items-center gap-1">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Sort:
              </label>
              <select
                value={sortBy}
                onChange={handleSortChange}
                className="text-xs font-semibold text-[#161A1B] dark:text-[#F2F6F7] bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] rounded-xl px-3 py-1.5 shadow-xs focus:ring-1 focus:ring-[#0D6E7A] dark:focus:ring-[#38BAC8] outline-none cursor-pointer"
              >
                <option value="newest">Newest Listed</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="area_desc">Largest Area (sqft)</option>
              </select>
            </div>
          </div>

          {/* Loading Skeletons */}
          {isLoading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden shadow-xs animate-pulse"
                >
                  <div className="h-48 bg-[#F1ECE4] dark:bg-[#1D292E]" />
                  <div className="p-4 space-y-3">
                    <div className="h-5 bg-[#F1ECE4] dark:bg-[#1D292E] rounded w-1/3" />
                    <div className="h-4 bg-[#F1ECE4] dark:bg-[#1D292E] rounded w-3/4" />
                    <div className="h-3 bg-[#F1ECE4] dark:bg-[#1D292E] rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Results Grid */}
          {!isLoading && displayedResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-24 md:pb-8">
              {displayedResults.map((property) => {
                const isHovered = hoveredPropertyId === property.id;
                const isSelected = selectedPropertyId === property.id;
                const displayPrice = formatPricePill(property.price);
                const displayImg =
                  property.property_media?.[0]?.url ||
                  property.images?.[0] ||
                  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80";
                const hasVideo = Array.isArray(property.property_media)
                  ? property.property_media.some(
                      (m: any) => m?.media_kind === "VIDEO" || m?.type === "VIDEO"
                    )
                  : false;

                return (
                  <div
                    id={`property-card-${property.id}`}
                    key={property.id}
                    onMouseEnter={() => setHoveredPropertyId(property.id)}
                    onMouseLeave={() => setHoveredPropertyId(null)}
                    onClick={() => {
                      setSelectedPropertyId(property.id);
                      markPropertyAsViewed(property.id);
                    }}
                    className={`group relative flex flex-col bg-white dark:bg-[#151E22] rounded-2xl border transition-all duration-200 cursor-pointer overflow-hidden ${
                      isHovered || isSelected
                        ? "border-[#E4DDD2] dark:border-[#2A393F] shadow-sm md:border-[#0D6E7A] md:dark:border-[#38BAC8] md:ring-2 md:ring-[#0D6E7A]/20 md:dark:ring-[#38BAC8]/20 md:shadow-xl md:-translate-y-0.5"
                        : "border-[#E4DDD2] dark:border-[#2A393F] shadow-card hover:shadow-floating"
                    }`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F1ECE4] dark:bg-[#1D292E]">
                      <SafeImage
                        src={displayImg}
                        alt={property.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />

                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {property.isVerified && (
                          <div className="bg-[#FAF2E6] text-[#946526] border border-[#E7D4B6] text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verified</span>
                          </div>
                        )}
                        {property.rera_id && (
                          <div className="bg-[#EBF5F0] text-[#1F6B52] border border-[#BFE0D2] text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                            RERA
                          </div>
                        )}
                        {hasVideo && (
                          <div className="bg-[#161A1B]/85 text-white text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1">
                            <Video className="w-3 h-3 text-[#38BAC8]" />
                            <span>Video</span>
                          </div>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-3 bg-white/95 dark:bg-[#151E22]/95 backdrop-blur-md text-[#161A1B] dark:text-[#F2F6F7] font-extrabold text-sm px-3 py-1.5 rounded-xl shadow-md border border-[#E4DDD2] dark:border-[#2A393F] tabular-nums">
                        {displayPrice}
                      </div>

                      <div
                        className="absolute top-3 right-3 z-10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <SavePropertyButton propertyId={property.id} compact />
                      </div>
                    </div>

                    <Link
                      href={`/property/${property.id}`}
                      onClick={() => markPropertyAsViewed(property.id)}
                      className="p-4 flex-1 flex flex-col justify-between"
                    >
                      <div>
                        <h3 className="font-bold text-sm text-[#161A1B] dark:text-[#F2F6F7] line-clamp-1 group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors">
                          {property.title}
                        </h3>
                        <p className="flex items-center text-xs text-[#3E484B] dark:text-[#97A8AE] mt-1 line-clamp-1">
                          <MapPin className="w-3.5 h-3.5 mr-1 flex-shrink-0 text-[#5E6668]" />
                          {property.address || "Prime Location"}
                        </p>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-[#E4DDD2] dark:border-[#2A393F] text-xs text-[#3E484B] dark:text-[#97A8AE]">
                        <div className="flex items-center gap-1.5 font-medium">
                          <Bed className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.bedrooms || "-"} Beds</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-medium">
                          <Bath className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.bathrooms || "-"} Baths</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-medium">
                          <Square className="w-3.5 h-3.5 text-[#5E6668]" />
                          <span>{property.area_sqft ? `${property.area_sqft} sqft` : "-"}</span>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && displayedResults.length === 0 && (
            <div className="flex flex-col items-center justify-center text-center py-16 px-4 bg-white dark:bg-[#151E22] rounded-3xl border border-dashed border-[#E4DDD2] dark:border-[#2A393F] my-6">
              <div className="w-16 h-16 rounded-full bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] flex items-center justify-center mb-4">
                <Search className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7] mb-1">
                {drawnPolygon && drawnPolygon.length >= 3
                  ? "No homes found in drawn boundary"
                  : "No matching properties found"}
              </h3>
              <p className="text-sm text-[#3E484B] dark:text-[#97A8AE] max-w-sm mb-6">
                {drawnPolygon && drawnPolygon.length >= 3
                  ? "Try clearing or drawing a wider boundary to include more areas."
                  : "Try widening your price range, searching a different location, or resetting the filters."}
              </p>
              {drawnPolygon && drawnPolygon.length >= 3 ? (
                <button
                  type="button"
                  onClick={() => setDrawnPolygon(null)}
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Clear Boundary</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    handleFilterChange({
                      query: "",
                      listType: "ALL",
                      propType: "ALL",
                      minPrice: undefined,
                      maxPrice: undefined,
                      bedrooms: undefined,
                      bathrooms: undefined,
                      hasVideoTour: false,
                      reraOnly: false,
                    })
                  }
                  className="flex items-center gap-2 px-5 py-2.5 bg-[#0D6E7A] hover:bg-[#09555F] dark:bg-[#38BAC8] dark:hover:bg-[#289CA9] text-white dark:text-[#0B1618] text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset All Filters</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Full-Height Interactive Mapbox Map */}
        <div
          className={`h-full sticky top-0 transition-all ${
            mobileView === "map" ? "block w-full" : "hidden md:block md:w-1/2 lg:w-2/5"
          }`}
        >
          <MapboxView
            properties={displayedResults}
            selectedPropertyId={selectedPropertyId}
            hoveredPropertyId={hoveredPropertyId}
            viewedPropertyIds={viewedPropertyIds}
            savedPropertyIds={savedPropertyIds}
            drawnPolygon={drawnPolygon}
            onDrawnPolygonChange={handleDrawnPolygonChange}
            onSelectProperty={handleMarkerSelect}
            onHoverProperty={handleMarkerHover}
            onBoundsChange={handleBoundsChange}
            onToggleSave={handleToggleSave}
            searchAsMapMoves={searchAsMapMoves}
            onToggleSearchAsMapMoves={handleToggleSearchAsMapMoves}
            className="w-full h-full"
          />
        </div>
      </div>

      {/* Floating Mobile Toggle Button */}
      <div className="md:hidden fixed bottom-18 left-1/2 -translate-x-1/2 z-40">
        <button
          type="button"
          onClick={() => setMobileView(mobileView === "list" ? "map" : "list")}
          className="flex items-center gap-2 px-5 py-3 rounded-full bg-[#161A1B] text-white font-bold text-xs shadow-2xl border border-white/15 cursor-pointer"
        >
          {mobileView === "list" ? (
            <>
              <MapIcon className="w-4 h-4 text-[#38BAC8]" />
              <span>Show Map ({displayedResults.length})</span>
            </>
          ) : (
            <>
              <ListIcon className="w-4 h-4 text-[#38BAC8]" />
              <span>Show List ({displayedResults.length})</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-[calc(100vh-4rem)] w-full bg-[#FAF7F2] dark:bg-[#0E1417]">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#0D6E7A] dark:border-[#38BAC8] border-t-transparent rounded-full animate-spin" />
            <span className="text-xs font-semibold text-[#3E484B] dark:text-[#97A8AE]">
              Loading properties map...
            </span>
          </div>
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
