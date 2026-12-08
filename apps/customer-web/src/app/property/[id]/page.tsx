import React from "react";
import { getPropertyById, getPublishedProperties, trackPropertyView } from "@repo/api";
import {
  PropertyDetailClientShell,
  NormalizedProperty,
  SimilarPropertyItem,
} from "../../../components/property";
import { parsePriceNumber } from "../../../utils/formatters";

const MOCK_PROPERTIES = [
  {
    id: "1",
    title: "Modern Sky-Deck Residence in Worli Sea Face",
    address: "Dr. Annie Besant Road, Worli, Mumbai",
    price: 38500000,
    bedrooms: 3,
    bathrooms: 3,
    area_sqft: 1850,
    carpet_area_sqft: 1480,
    prop_type: "APARTMENT",
    list_type: "SALE" as const,
    furnishing: "SEMI_FURNISHED",
    facing: "West / Arabian Sea",
    possession_status: "Ready to Move",
    rera_id: "P51900048291",
    ownership_type: "Freehold",
    images: [
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1600&auto=format&fit=crop&q=85",
    ],
    isVerified: true,
    description:
      "Elevated sky-deck residence overlooking Worli Sea Face with 12-foot clear ceiling height, Italian marble flooring, acoustic double glazing, and direct access to the Coastal Road promenade.",
    builtYear: 2024,
  },
  {
    id: "2",
    title: "Imperial Courtyard Villa in Whitefield",
    address: "45 Palm Meadows Lane, Whitefield, Bengaluru",
    price: 42000000,
    bedrooms: 5,
    bathrooms: 5,
    area_sqft: 4500,
    carpet_area_sqft: 3750,
    prop_type: "VILLA",
    list_type: "SALE" as const,
    furnishing: "FURNISHED",
    facing: "East / Vaastu Compliant",
    possession_status: "Ready to Move",
    rera_id: "PRM/KA/RERA/1251/446",
    ownership_type: "Freehold",
    images: [
      "https://images.unsplash.com/photo-1613490908836-e05e54d6d654?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1600&auto=format&fit=crop&q=85",
    ],
    isVerified: true,
    description:
      "An architectural courtyard villa offering private tropical landscaping, heated plunge pool, double-height living atrium, and zero-brokerage verified ownership.",
    builtYear: 2023,
  },
  {
    id: "3",
    title: "Golf Course Road Designer Suite",
    address: "DLF Phase 5, Gurugram, Delhi NCR",
    price: 165000,
    bedrooms: 2,
    bathrooms: 2,
    area_sqft: 1450,
    carpet_area_sqft: 1180,
    prop_type: "APARTMENT",
    list_type: "RENT" as const,
    furnishing: "FURNISHED",
    facing: "North-East",
    possession_status: "Immediate Possession",
    rera_id: "RC/REP/HARERA/GGM/512",
    ownership_type: "Leasehold",
    images: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=1600&auto=format&fit=crop&q=85",
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1600&auto=format&fit=crop&q=85",
    ],
    isVerified: true,
    description:
      "Turnkey residence overlooking landscaped greens along Golf Course Road with concierge reception and direct Rapid Metro access.",
    builtYear: 2022,
  },
];

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let property: any = null;

  try {
    if (id) {
      property = await getPropertyById(id);
      if (property?.id) {
        trackPropertyView(property.id, null, "web_discovery", "desktop").catch(() => {});
      }
    }
  } catch (error) {
    console.error("Failed to fetch property:", error);
  }

  if (!property) {
    property = MOCK_PROPERTIES.find((p) => p.id === id) || MOCK_PROPERTIES[0];
  }

  const rawMediaList: any[] = Array.isArray(property.property_media) ? property.property_media : [];

  const images: string[] =
    Array.isArray(property.images) && property.images.length > 0
      ? property.images
      : rawMediaList
          .filter(
            (m) =>
              m?.url &&
              m.media_kind !== "VIDEO" &&
              m.type !== "VIDEO" &&
              m.media_kind !== "PANORAMA_360" &&
              m.media_kind !== "FLOOR_PLAN"
          )
          .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
          .map((m) => m.url);

  const videos = rawMediaList
    .filter((m) => m?.url && (m.media_kind === "VIDEO" || m.type === "VIDEO"))
    .map((m) => ({
      url: m.url as string,
      thumbnailUrl: (m.thumbnail_url as string) || null,
      caption: (m.caption as string) || null,
      durationSec: (m.duration_sec as number) || null,
    }));

  const panoramas = rawMediaList
    .filter((m) => m?.url && m.media_kind === "PANORAMA_360")
    .map((m) => ({
      url: m.url as string,
      caption: (m.caption as string) || null,
    }));

  const floorPlanMediaUrl = rawMediaList.find((m) => m?.media_kind === "FLOOR_PLAN")?.url;

  const isRent =
    property.list_type === "RENT" ||
    (typeof property.price === "string" &&
      (property.price.toLowerCase().includes("/mo") ||
        property.price.toLowerCase().includes("rent")));

  const numericPrice = parsePriceNumber(property.price) || (isRent ? 150000 : 25000000);

  const normalized: NormalizedProperty = {
    id: property.id,
    ownerId: property.owner_id,
    title: property.title || "Luxury Residence",
    address: property.address || "Prime Residential Corridor",
    description: property.description || "Verified residential property with architectural finishes.",
    numericPrice,
    rawPrice: property.price ?? numericPrice,
    isRent,
    isVerified: Boolean(property.is_verified ?? property.isVerified ?? true),
    bedrooms: property.bedrooms ?? property.beds ?? null,
    bathrooms: property.bathrooms ?? property.baths ?? null,
    areaSqft: property.area_sqft ?? property.sqft ?? null,
    carpetAreaSqft: property.carpet_area_sqft ?? null,
    propType: property.prop_type || property.propertyType || "Residence",
    listType: isRent ? "RENT" : "SALE",
    furnishing: property.furnishing || null,
    builtYear: property.builtYear ?? null,
    facing: property.facing || null,
    possessionStatus: property.possession_status || null,
    totalFloors: property.total_floors ?? null,
    ownershipType: property.ownership_type || null,
    hoaMonthly: property.hoa_monthly ?? null,
    reraId: property.rera_id || null,
    floorPlanUrl: property.floor_plan_url || floorPlanMediaUrl,
    virtualTourUrl: property.virtual_tour_url || undefined,
    images,
    videos,
    panoramas,
  };

  let similarProperties: SimilarPropertyItem[] = [];
  try {
    const published = await getPublishedProperties();
    if (Array.isArray(published) && published.length > 0) {
      similarProperties = published
        .filter((item: any) => item.id !== normalized.id)
        .slice(0, 4)
        .map((item: any) => {
          const itemRent = item.list_type === "RENT";
          return {
            id: item.id,
            title: item.title || "Verified Residence",
            address: item.address || "Prime Locality",
            numericPrice: parsePriceNumber(item.price) || (itemRent ? 120000 : 22500000),
            isRent: itemRent,
            bedrooms: item.bedrooms ?? null,
            bathrooms: item.bathrooms ?? null,
            areaSqft: item.area_sqft ?? null,
            imageUrl:
              item.property_media?.[0]?.url ||
              "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&auto=format&fit=crop&q=80",
            isVerified: Boolean(item.is_verified ?? true),
          };
        });
    }
  } catch {
    similarProperties = [];
  }

  if (similarProperties.length === 0) {
    similarProperties = MOCK_PROPERTIES.filter((p) => p.id !== normalized.id).map((p) => ({
      id: p.id,
      title: p.title,
      address: p.address,
      numericPrice: p.price,
      isRent: p.list_type === "RENT",
      bedrooms: p.bedrooms,
      bathrooms: p.bathrooms,
      areaSqft: p.area_sqft,
      imageUrl: p.images[0],
      isVerified: p.isVerified,
    }));
  }

  return (
    <div className="flex flex-col min-h-screen bg-[#FDFBF7] dark:bg-[#120F11] transition-colors duration-200">
      <PropertyDetailClientShell property={normalized} similarProperties={similarProperties} />
    </div>
  );
}
