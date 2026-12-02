export type MediaCategory =
  | 'All'
  | 'Exterior'
  | 'Living Room'
  | 'Kitchen'
  | 'Master Suite'
  | 'Bathroom'
  | 'Views';

export interface CategorizedMediaItem {
  id: string;
  url: string;
  category: MediaCategory;
  caption?: string;
}

export interface FloorPlanRoom {
  name: string;
  size: string;
  sqft: number;
}

export interface FloorPlanData {
  url: string;
  dimensions: string;
  totalSqft: number;
  rooms: FloorPlanRoom[];
}

export interface VirtualTourData {
  tourUrl: string;
  previewImageUrl: string;
  title: string;
  provider: 'Matterport' | '3D Walkthrough';
}

export interface NeighborhoodData {
  walkScore: number;
  walkDescription: string;
  transitScore: number;
  transitDescription: string;
  bikeScore: number;
  bikeDescription: string;
  highlights: string[];
}

export interface SchoolData {
  id: string;
  name: string;
  rating: number; // e.g. 9 for 9/10
  type: 'Public' | 'Private';
  distance: string;
  grades: string;
}

export interface PropertyAmenityItem {
  icon: string;
  label: string;
}

export interface EnrichedPropertyDetails {
  id: string;
  title: string;
  price: number;
  list_type: 'SALE' | 'RENT';
  prop_type: string;
  bedrooms: number;
  bathrooms: number;
  area_sqft: number;
  address: string;
  city: string;
  state?: string;
  description: string;
  yearBuilt: number;
  parkingSpaces: number;
  hoaMonthly: number;
  annualTaxRate: number;
  annualInsurance: number;
  reraId: string;
  furnishing: string;
  facing: string;
  possessionStatus: string;
  amenities: PropertyAmenityItem[];
  isVerified?: boolean;
  badge?: string;
  specialOffer?: string;
  categorizedMedia: CategorizedMediaItem[];
  floorPlan: FloorPlanData;
  virtualTour: VirtualTourData;
  neighborhood: NeighborhoodData;
  schools: SchoolData[];
  agent: {
    name: string;
    agency: string;
    rating: number;
    reviewCount: number;
    phone: string;
    avatarUrl: string;
    license: string;
    isSuperAgent: boolean;
  };
}

const LUXURY_ROOM_PHOTOS: Record<MediaCategory, string[]> = {
  All: [],
  Exterior: [
    'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=85',
    'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=85',
    'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1200&q=85',
    'https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1200&q=85',
  ],
  'Living Room': [
    'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1200&q=85',
    'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1200&q=85',
  ],
  Kitchen: [
    'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=1200&q=85',
    'https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=1200&q=85',
  ],
  'Master Suite': [
    'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1200&q=85',
    'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=1200&q=85',
  ],
  Bathroom: [
    'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=1200&q=85',
    'https://images.unsplash.com/photo-1552321554-5fefe8c9ef14?w=1200&q=85',
  ],
  Views: [
    'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&q=85',
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&q=85',
  ],
};

interface CityProfile {
  city: string;
  state: string;
  reraId: string;
  facing: string;
  neighborhood: NeighborhoodData;
  schools: SchoolData[];
  agent: EnrichedPropertyDetails['agent'];
}

const CITY_PROFILES: Record<string, CityProfile> = {
  mumbai: {
    city: 'Mumbai',
    state: 'Maharashtra',
    reraId: 'MahaRERA #P51900018422',
    facing: 'Arabian Sea / West',
    neighborhood: {
      walkScore: 92,
      walkDescription: "Walker's Paradise — Promenades, cafés, and daily conveniences within 500 m",
      transitScore: 90,
      transitDescription: 'Prime Connectivity — Aqua Line Metro, Sea Link & Western Express access',
      bikeScore: 76,
      bikeDescription: 'Coastal Cycling — Dedicated morning seafront promenade & leafy lanes',
      highlights: [
        'Bandra-Worli Sea Link (1.2 km)',
        'Metro Aqua Line Station (0.7 km)',
        'Worli Sea Face Promenade (0.5 km)',
        'Palladium & Phoenix Mills (1.8 km)',
        'Gourmet Cafés & Organic Markets (0.4 km)',
      ],
    },
    schools: [
      {
        id: 'mum-sch-1',
        name: 'Dhirubhai Ambani International School',
        rating: 10,
        type: 'Private',
        distance: '2.4 km',
        grades: 'LKG - XII (IB)',
      },
      {
        id: 'mum-sch-2',
        name: 'The Cathedral & John Connon School',
        rating: 9,
        type: 'Private',
        distance: '3.1 km',
        grades: 'ICSE / ISC',
      },
      {
        id: 'mum-sch-3',
        name: 'Bombay Scottish School, Mahim',
        rating: 9,
        type: 'Private',
        distance: '1.6 km',
        grades: 'Nursery - XII',
      },
    ],
    agent: {
      name: 'Ananya Deshmukh',
      agency: 'Sotheby’s & Premier Estates Mumbai',
      rating: 4.95,
      reviewCount: 64,
      phone: '+91 98201 44510',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&q=85',
      license: 'MahaRERA A51900029104',
      isSuperAgent: true,
    },
  },
  bangalore: {
    city: 'Bangalore',
    state: 'Karnataka',
    reraId: 'PRM/KA/RERA/1251/446',
    facing: 'East Facing',
    neighborhood: {
      walkScore: 89,
      walkDescription: 'Tree-Lined Walkability — Cafés, boutiques, and parks steps away',
      transitScore: 86,
      transitDescription: 'Rapid Metro Access — Purple Line Metro & Outer Ring tech corridor',
      bikeScore: 84,
      bikeDescription: 'Very Bikeable — Shaded avenues and quiet residential blocks',
      highlights: [
        'Indiranagar Metro Station (0.6 km)',
        '100ft Road Dining & Cafés (0.3 km)',
        'Cubbon Park & Golf Course (2.1 km)',
        'Nature’s Basket & Artisanal Stores (0.5 km)',
        'Manipal Hospital Specialty Wing (1.4 km)',
      ],
    },
    schools: [
      {
        id: 'blr-sch-1',
        name: 'National Public School, Indiranagar',
        rating: 10,
        type: 'Private',
        distance: '0.9 km',
        grades: 'Nursery - XII',
      },
      {
        id: 'blr-sch-2',
        name: 'Bishop Cotton Boys’ & Girls’ School',
        rating: 9,
        type: 'Private',
        distance: '2.8 km',
        grades: 'ICSE / ISC',
      },
      {
        id: 'blr-sch-3',
        name: 'The International School Bangalore',
        rating: 9,
        type: 'Private',
        distance: '4.5 km',
        grades: 'IB / IGCSE',
      },
    ],
    agent: {
      name: 'Rohan Krishnamurthy',
      agency: 'Deccan Luxury Advisory, Bangalore',
      rating: 4.92,
      reviewCount: 51,
      phone: '+91 98450 77219',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&q=85',
      license: 'KA-RERA AG/2401/00481',
      isSuperAgent: true,
    },
  },
  delhi: {
    city: 'New Delhi',
    state: 'Delhi NCR',
    reraId: 'DLRERA2024P0018',
    facing: 'North-East / Park',
    neighborhood: {
      walkScore: 86,
      walkDescription: 'Leafy Enclave — Private park trails and diplomatic avenues nearby',
      transitScore: 88,
      transitDescription: 'Metro & Rapid Access — Yellow Line Metro & Airport Express link',
      bikeScore: 80,
      bikeDescription: 'Wide Avenues — Dedicated morning cycling paths near greens',
      highlights: [
        'DLF Golf & Country Club (0.8 km)',
        'Khan Market & Fine Dining (1.5 km)',
        'Rapid Metro & Express Link (0.9 km)',
        'Lodhi Gardens Botanical Trail (2.0 km)',
        'Emporio & Luxury Galleries (2.4 km)',
      ],
    },
    schools: [
      {
        id: 'del-sch-1',
        name: 'The Shri Ram School, Aravali',
        rating: 10,
        type: 'Private',
        distance: '1.3 km',
        grades: 'Nursery - XII',
      },
      {
        id: 'del-sch-2',
        name: 'Modern School, Barakhamba Road',
        rating: 9,
        type: 'Private',
        distance: '2.9 km',
        grades: 'CBSE',
      },
      {
        id: 'del-sch-3',
        name: 'Sanskriti School, Chanakyapuri',
        rating: 9,
        type: 'Private',
        distance: '2.2 km',
        grades: 'I - XII',
      },
    ],
    agent: {
      name: 'Meera Kapoor',
      agency: 'Lutyens & NCR Private Clients',
      rating: 4.96,
      reviewCount: 72,
      phone: '+91 98110 33482',
      avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=300&q=85',
      license: 'DLRERA-AG-2024-1102',
      isSuperAgent: true,
    },
  },
  goa: {
    city: 'Goa',
    state: 'Goa',
    reraId: 'PRGO04241982',
    facing: 'West / Sunset',
    neighborhood: {
      walkScore: 82,
      walkDescription: 'Village Charm — Boutique bakeries, cafés, and Assagao lanes nearby',
      transitScore: 72,
      transitDescription: 'Coastal Drive — Mopa International Airport & beach belt access',
      bikeScore: 88,
      bikeDescription: 'Scenic Cycling — Palm-fringed heritage roads & coastal trails',
      highlights: [
        'Assagao Boutique Dining Belt (0.4 km)',
        'Anjuna & Vagator Sunset Cliffs (2.5 km)',
        'Mopa International Airport (22 min)',
        'Organic Farm & Artisanal Roastery (0.6 km)',
        'Private Beach Club Access (2.8 km)',
      ],
    },
    schools: [
      {
        id: 'goa-sch-1',
        name: 'Paradise School Goa, Aldona',
        rating: 9,
        type: 'Private',
        distance: '3.2 km',
        grades: 'IGCSE / A-Level',
      },
      {
        id: 'goa-sch-2',
        name: 'Sharada Mandir School, Miramar',
        rating: 9,
        type: 'Private',
        distance: '6.4 km',
        grades: 'ICSE',
      },
      {
        id: 'goa-sch-3',
        name: 'Sunshine Worldwide School',
        rating: 8,
        type: 'Private',
        distance: '4.8 km',
        grades: 'Nursery - XII',
      },
    ],
    agent: {
      name: 'Vikramaditya Sawant',
      agency: 'Konkan Heritage Villas, Goa',
      rating: 4.91,
      reviewCount: 39,
      phone: '+91 98221 66405',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&q=85',
      license: 'GOA-RERA AGGO0523019',
      isSuperAgent: true,
    },
  },
  ranchi: {
    city: 'Ranchi',
    state: 'Jharkhand',
    reraId: 'JHARERA/2024/0092',
    facing: 'East / Lakefront',
    neighborhood: {
      walkScore: 84,
      walkDescription: 'Serene Promenade — Morning lake walks and neighborhood markets nearby',
      transitScore: 80,
      transitDescription: 'City Center Link — Ring Road, Kanke Road & Birsa Munda Airport',
      bikeScore: 85,
      bikeDescription: 'Green Horizon — Quiet wide roads around Kanke Dam & Morabadi',
      highlights: [
        'Kanke Dam Waterfront Trail (0.6 km)',
        'Rock Garden & Botanical Park (1.1 km)',
        'Nucleus Mall & Fine Dining (2.3 km)',
        'Birsa Munda Airport (18 min)',
        'Ranchi Gymkhana Club (1.8 km)',
      ],
    },
    schools: [
      {
        id: 'rnc-sch-1',
        name: 'Delhi Public School, Ranchi',
        rating: 10,
        type: 'Private',
        distance: '2.1 km',
        grades: 'Nursery - XII',
      },
      {
        id: 'rnc-sch-2',
        name: 'JVM Shyamali, Doranda',
        rating: 9,
        type: 'Private',
        distance: '2.9 km',
        grades: 'CBSE',
      },
      {
        id: 'rnc-sch-3',
        name: 'St. Xavier’s School, Doranda',
        rating: 9,
        type: 'Private',
        distance: '3.2 km',
        grades: 'ICSE / ISC',
      },
    ],
    agent: {
      name: 'Siddharth Verma',
      agency: 'Premier Estates Ranchi',
      rating: 4.9,
      reviewCount: 34,
      phone: '+91 94311 55280',
      avatarUrl: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&q=85',
      license: 'JHARERA-AG-2024-041',
      isSuperAgent: true,
    },
  },
};

function resolveCityProfile(rawProperty: any): CityProfile {
  const haystack = `${rawProperty?.city || ''} ${rawProperty?.address || ''} ${rawProperty?.state || ''}`.toLowerCase();
  if (haystack.includes('bangalore') || haystack.includes('bengaluru') || haystack.includes('karnataka')) {
    return CITY_PROFILES.bangalore;
  }
  if (haystack.includes('delhi') || haystack.includes('gurugram') || haystack.includes('gurgaon') || haystack.includes('ncr')) {
    return CITY_PROFILES.delhi;
  }
  if (haystack.includes('goa') || haystack.includes('assagao') || haystack.includes('anjuna') || haystack.includes('candolim') || haystack.includes('vagator')) {
    return CITY_PROFILES.goa;
  }
  if (haystack.includes('ranchi') || haystack.includes('jharkhand') || haystack.includes('kanke')) {
    return CITY_PROFILES.ranchi;
  }
  return CITY_PROFILES.mumbai;
}

export function getEnrichedPropertyDetails(rawProperty: any): EnrichedPropertyDetails {
  const isRent = rawProperty?.list_type === 'RENT';
  const price = rawProperty?.price || (isRent ? 185000 : 42500000);
  const beds = rawProperty?.bedrooms ?? 3;
  const baths = rawProperty?.bathrooms ?? 3;
  const sqft = rawProperty?.area_sqft || 2250;
  const profile = resolveCityProfile(rawProperty);

  // Build deduplicated categorized photos
  const seenUrls = new Set<string>();
  const categorizedMedia: CategorizedMediaItem[] = [];

  const pushUniqueMedia = (item: CategorizedMediaItem) => {
    const baseKey = item.url.split('?')[0];
    if (seenUrls.has(baseKey)) return;
    seenUrls.add(baseKey);
    categorizedMedia.push(item);
  };

  const rawPhotos: string[] = [];
  if (Array.isArray(rawProperty?.property_media) && rawProperty.property_media.length > 0) {
    rawProperty.property_media.forEach((m: any) => {
      if (m?.url) rawPhotos.push(m.url);
    });
  } else if (rawProperty?.imageUrl) {
    rawPhotos.push(rawProperty.imageUrl);
  }

  const primaryCategories: Array<{ category: MediaCategory; caption: string }> = [
    { category: 'Exterior', caption: 'Architectural Facade & Arrival Court' },
    { category: 'Living Room', caption: 'Grand Living Salon & Natural Light' },
    { category: 'Kitchen', caption: 'Modular Chef Kitchen & Marble Island' },
    { category: 'Master Suite', caption: 'Primary Suite with Private Deck' },
  ];

  rawPhotos.forEach((url, idx) => {
    const meta = primaryCategories[idx] || {
      category: 'Views' as MediaCategory,
      caption: 'Curated Interior Detail',
    };
    pushUniqueMedia({
      id: `media-raw-${idx}`,
      url,
      category: meta.category,
      caption: meta.caption,
    });
  });

  // Ensure complete coverage across room categories without duplicating images
  const supplementalCatalog: CategorizedMediaItem[] = [
    {
      id: 'media-ext-1',
      url: LUXURY_ROOM_PHOTOS.Exterior[0],
      category: 'Exterior',
      caption: 'Main Architectural Elevation',
    },
    {
      id: 'media-liv-1',
      url: LUXURY_ROOM_PHOTOS['Living Room'][0],
      category: 'Living Room',
      caption: 'Double-Height Living Lounge & Italian Marble',
    },
    {
      id: 'media-kitch-1',
      url: LUXURY_ROOM_PHOTOS.Kitchen[0],
      category: 'Kitchen',
      caption: 'Custom European Cabinetry & Breakfast Counter',
    },
    {
      id: 'media-mast-1',
      url: LUXURY_ROOM_PHOTOS['Master Suite'][0],
      category: 'Master Suite',
      caption: 'Primary Bedroom Suite with Walk-in Wardrobe',
    },
    {
      id: 'media-bath-1',
      url: LUXURY_ROOM_PHOTOS.Bathroom[0],
      category: 'Bathroom',
      caption: 'Spa Ensuite with Rain Shower & Freestanding Tub',
    },
    {
      id: 'media-view-1',
      url: LUXURY_ROOM_PHOTOS.Views[0],
      category: 'Views',
      caption: 'Unobstructed Panoramic Horizon & Balcony Deck',
    },
    {
      id: 'media-ext-2',
      url: LUXURY_ROOM_PHOTOS.Exterior[1],
      category: 'Exterior',
      caption: 'Landscaped Terrace & Private Courtyard',
    },
  ];

  supplementalCatalog.forEach(pushUniqueMedia);

  const city = rawProperty?.city || profile.city;
  const state = rawProperty?.state || profile.state;

  const amenities: PropertyAmenityItem[] = [
    { icon: 'snow-outline', label: 'VRV Central Air' },
    { icon: 'shield-checkmark-outline', label: '24/7 Biometric Security' },
    { icon: 'fitness-outline', label: 'Clubhouse & Gym' },
    { icon: 'sunny-outline', label: 'Private Sky Deck' },
    { icon: 'flash-outline', label: '100% Power Backup' },
    { icon: 'car-sport-outline', label: 'EV Charging Bay' },
  ];

  return {
    id: rawProperty?.id || 'mum-luxury-1',
    title: rawProperty?.title || 'Sea-Facing Luxury Sky Residence',
    price,
    list_type: isRent ? 'RENT' : 'SALE',
    prop_type: rawProperty?.prop_type || 'APARTMENT',
    bedrooms: beds,
    bathrooms: baths,
    area_sqft: sqft,
    address: rawProperty?.address || `Worli Sea Face, ${city}`,
    city,
    state,
    description:
      rawProperty?.description ||
      `Crafted for discerning modern living in ${city}, this residence pairs expansive floor-to-ceiling glazing with bespoke Italian marble flooring, a private elevator foyer, and a sun-drenched entertaining deck. Complete with smart-home climate automation, acoustic double-glazing, and round-the-clock concierge access.`,
    yearBuilt: rawProperty?.yearBuilt ?? 2024,
    parkingSpaces: rawProperty?.parkingSpaces ?? (beds >= 4 ? 3 : 2),
    hoaMonthly: isRent
      ? 0
      : rawProperty?.hoaMonthly ?? Math.min(45000, Math.max(6000, Math.round(price * 0.00035))),
    annualTaxRate: 0.004,
    annualInsurance: Math.round(price * 0.001),
    reraId: rawProperty?.reraId || profile.reraId,
    furnishing: rawProperty?.furnishing || (isRent ? 'Fully Furnished' : 'Designer Semi-Furnished'),
    facing: rawProperty?.facing || profile.facing,
    possessionStatus: rawProperty?.possessionStatus || (isRent ? 'Immediate Move-In' : 'Ready to Move'),
    amenities,
    isVerified: rawProperty?.isVerified ?? true,
    badge: rawProperty?.badge || (isRent ? 'Verified Luxury Lease' : 'RERA Verified Exclusive'),
    specialOffer: rawProperty?.specialOffer,
    categorizedMedia,
    floorPlan: {
      url: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1200&q=80',
      dimensions: `${beds} Beds • ${baths} Baths • ${sqft.toLocaleString('en-IN')} sq.ft.`,
      totalSqft: sqft,
      rooms: [
        { name: 'Grand Living Lounge', size: "24' × 18'", sqft: 432 },
        { name: 'Chef Kitchen & Dining', size: "19' × 14'", sqft: 266 },
        { name: 'Primary Suite', size: "20' × 16'", sqft: 320 },
        { name: 'Ensuite Primary Bath', size: "14' × 10'", sqft: 140 },
        { name: 'Guest Bedroom 2', size: "15' × 13'", sqft: 195 },
        { name: 'Wrap-around Deck', size: "32' × 8'", sqft: 256 },
      ],
    },
    virtualTour: {
      tourUrl: 'https://my.matterport.com/show/?m=sample',
      previewImageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80',
      title: 'Interactive 3D Virtual Walkthrough',
      provider: 'Matterport',
    },
    neighborhood: profile.neighborhood,
    schools: profile.schools,
    agent: profile.agent,
  };
}
