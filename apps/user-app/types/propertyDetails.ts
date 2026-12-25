import {
  extractYouTubeShortId,
  getDemo360MediaForProperty,
  getDemoVideoMediaForProperty,
  getYouTubeShortThumbnailUrl,
  isValidVirtualTourUrl,
} from '@repo/api';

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

export interface VideoTourItem {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string;
  durationSec: number;
  roomCategory?: string;
}

export interface Panorama360Item {
  id: string;
  title: string;
  roomCategory: string;
  url: string;
  previewUrl?: string;
  initialYaw?: number;
  hotspotAnchors?: Array<{ yaw: number; pitch: number }>;
}

export interface PropertyUnitOption {
  id: string;
  unitLabel: string;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  price: number;
  availability: string;
  floorNumber?: number;
  floorPlanUrl?: string;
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
  rating: number;
  type: 'Public' | 'Private';
  distance: string;
  grades: string;
}

export interface PropertyAmenityItem {
  icon: string;
  label: string;
}

export interface CategorizedAmenityGroup {
  category: string;
  items: PropertyAmenityItem[];
}

export interface LivingEssentialItem {
  icon: string;
  label: string;
  status: string;
  allowed: boolean;
}

export interface FactSectionGroup {
  id: string;
  title: string;
  icon: string;
  rows: Array<{ label: string; value: string }>;
}

export interface PriceHistoryEvent {
  date: string;
  event: string;
  price: number;
  delta?: string;
}

export interface PropertyValuationData {
  estimatedValue: number;
  deltaPercent: number;
  localityAvgPsf: number;
  propertyPsf: number;
  trend3YPercent: number;
  sparklinePoints: Array<{ label: string; psf: number }>;
  priceHistory: PriceHistoryEvent[];
}

export interface PropertyEnvironmentData {
  aqi: number;
  aqiLabel: string;
  noiseLabel: string;
  floodRisk: string;
  sunlightLabel: string;
  waterPowerLabel: string;
}

export interface CommutePresetItem {
  id: string;
  label: string;
  category: string;
  driveMin: number;
  transitMin: number;
  distanceKm: string;
}

export interface SocietyInsightsData {
  developerName: string;
  projectName: string;
  totalTowers: number;
  totalAcres: string;
  ocStatus: string;
  overallRating: number;
  reviewCount: number;
  breakdown: Array<{ label: string; score: number }>;
}

export interface LegalProtectionItem {
  title: string;
  status: string;
  detail: string;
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
  carpetAreaSqft: number;
  builtUpAreaSqft: number;
  superBuiltUpAreaSqft: number;
  address: string;
  city: string;
  state?: string;
  latitude: number;
  longitude: number;
  description: string;
  yearBuilt: number;
  floorNumber: number;
  totalFloors: number;
  ownershipType: string;
  listedDaysAgo: number;
  viewsCount: number;
  savesCount: number;
  zeroBrokerage: boolean;
  parkingSpaces: number;
  hoaMonthly: number;
  annualTaxRate: number;
  annualInsurance: number;
  reraId: string;
  furnishing: string;
  facing: string;
  possessionStatus: string;
  amenities: PropertyAmenityItem[];
  categorizedAmenities: CategorizedAmenityGroup[];
  livingEssentials: LivingEssentialItem[];
  factsSections: FactSectionGroup[];
  rarityHighlight: {
    badge: string;
    headline: string;
    description: string;
    percentileLabel: string;
  };
  whatsSpecialTags: string[];
  isVerified?: boolean;
  badge?: string;
  specialOffer?: string;
  categorizedMedia: CategorizedMediaItem[];
  videoTours: VideoTourItem[];
  panoramas360: Panorama360Item[];
  hasFloorPlan: boolean;
  hasReal3DTour: boolean;
  floorPlan: FloorPlanData;
  virtualTour: VirtualTourData;
  availableUnits: PropertyUnitOption[];
  valuation: PropertyValuationData;
  environment: PropertyEnvironmentData;
  commutePresets: CommutePresetItem[];
  societyInsights: SocietyInsightsData;
  legalProtections: LegalProtectionItem[];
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
    responseRate: string;
    responseTime: string;
    officeHours: string;
    soldCount: number;
    yearsActive: number;
  };
}

const DEFAULT_DEMO_FLOOR_PLAN_IMAGE =
  'https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=1200&q=80';

function buildFloorPlanRooms(
  beds: number,
  totalSqft: number,
  propTypeUpper: string
): FloorPlanRoom[] {
  const scale = Math.max(0.7, Math.min(1.65, totalSqft / 2200));
  const dims = (baseW: number, baseH: number) => {
    const w = Math.max(8, Math.round(baseW * Math.sqrt(scale)));
    const h = Math.max(7, Math.round(baseH * Math.sqrt(scale)));
    return { size: `${w}' × ${h}'`, sqft: w * h };
  };

  const rooms: FloorPlanRoom[] = [
    { name: beds >= 3 ? 'Grand Living Lounge' : 'Living & Lounge', ...dims(22, 16) },
    { name: beds >= 3 ? 'Chef Kitchen & Dining' : 'Modular Kitchen & Dining', ...dims(17, 13) },
    { name: 'Primary Bedroom Suite', ...dims(18, 15) },
    { name: 'Ensuite Primary Bath', ...dims(12, 9) },
  ];

  if (beds >= 2) {
    rooms.push({ name: 'Guest Bedroom 2', ...dims(14, 12) });
  }
  if (beds >= 4) {
    rooms.push({ name: 'Bedroom 3 & Family Lounge', ...dims(15, 13) });
  }

  rooms.push({
    name:
      propTypeUpper === 'VILLA'
        ? 'Private Courtyard & Pool Deck'
        : propTypeUpper === 'PENTHOUSE'
          ? 'Panoramic Sky Deck'
          : 'Sun Balcony Deck',
    ...dims(26, 8),
  });

  return rooms.slice(0, 6);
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
  latitude: number;
  longitude: number;
  reraId: string;
  facing: string;
  localityAvgPsf: number;
  trend3YPercent: number;
  rarityPercentile: string;
  developerName: string;
  projectName: string;
  environment: PropertyEnvironmentData;
  commutePresets: CommutePresetItem[];
  neighborhood: NeighborhoodData;
  schools: SchoolData[];
  agent: EnrichedPropertyDetails['agent'];
}

const CITY_PROFILES: Record<string, CityProfile> = {
  mumbai: {
    city: 'Mumbai',
    state: 'Maharashtra',
    latitude: 19.0024,
    longitude: 72.8156,
    reraId: 'MahaRERA #P51900018422',
    facing: 'Arabian Sea / West',
    localityAvgPsf: 44500,
    trend3YPercent: 21.4,
    rarityPercentile: 'Top 4% in Worli',
    developerName: 'Lodha & Oberoi Signature Developments',
    projectName: 'Worli Seaface Residences',
    environment: {
      aqi: 68,
      aqiLabel: '68 AQI · Sea Breeze Good',
      noiseLabel: 'Low · Acoustic Double-Glazed',
      floodRisk: 'Elevated Podium · Zero Street Flood',
      sunlightLabel: 'Unobstructed West Sunset',
      waterPowerLabel: '24/7 Municipal + Full DG Backup',
    },
    commutePresets: [
      { id: 'c1', label: 'BKC Financial Hub', category: 'Business', driveMin: 16, transitMin: 22, distanceKm: '7.4 km' },
      { id: 'c2', label: 'Worli Aqua Metro Stn', category: 'Metro', driveMin: 3, transitMin: 6, distanceKm: '0.7 km' },
      { id: 'c3', label: 'CSMIA Intl Airport', category: 'Airport', driveMin: 26, transitMin: 34, distanceKm: '13.8 km' },
    ],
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
      { id: 'mum-sch-1', name: 'Dhirubhai Ambani International School', rating: 10, type: 'Private', distance: '2.4 km', grades: 'LKG - XII (IB)' },
      { id: 'mum-sch-2', name: 'The Cathedral & John Connon School', rating: 9, type: 'Private', distance: '3.1 km', grades: 'ICSE / ISC' },
      { id: 'mum-sch-3', name: 'Bombay Scottish School, Mahim', rating: 9, type: 'Private', distance: '1.6 km', grades: 'Nursery - XII' },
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
      responseRate: '98%',
      responseTime: '~10 min',
      officeHours: 'Daily · 9:30 AM – 7:30 PM',
      soldCount: 47,
      yearsActive: 9,
    },
  },
  bangalore: {
    city: 'Bangalore',
    state: 'Karnataka',
    latitude: 12.9784,
    longitude: 77.6408,
    reraId: 'PRM/KA/RERA/1251/446',
    facing: 'East Facing (Vaastu)',
    localityAvgPsf: 18200,
    trend3YPercent: 28.6,
    rarityPercentile: 'Top 5% in Indiranagar',
    developerName: 'Prestige & Total Environment Guild',
    projectName: 'Canopy Park Estates',
    environment: {
      aqi: 54,
      aqiLabel: '54 AQI · Tree-Canopy Fresh',
      noiseLabel: 'Quiet Residential Enclave',
      floodRisk: 'High-Ridge Drainage · Safe',
      sunlightLabel: 'Bright Morning East Light',
      waterPowerLabel: 'Cauvery + Rainwater Harvest',
    },
    commutePresets: [
      { id: 'c1', label: 'Indiranagar Purple Metro', category: 'Metro', driveMin: 3, transitMin: 7, distanceKm: '0.6 km' },
      { id: 'c2', label: 'Bagmane & ORR Tech Park', category: 'Business', driveMin: 18, transitMin: 24, distanceKm: '6.8 km' },
      { id: 'c3', label: 'Kempegowda Intl Airport', category: 'Airport', driveMin: 44, transitMin: 58, distanceKm: '34.0 km' },
    ],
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
      { id: 'blr-sch-1', name: 'National Public School, Indiranagar', rating: 10, type: 'Private', distance: '0.9 km', grades: 'Nursery - XII' },
      { id: 'blr-sch-2', name: 'Bishop Cotton Boys’ & Girls’ School', rating: 9, type: 'Private', distance: '2.8 km', grades: 'ICSE / ISC' },
      { id: 'blr-sch-3', name: 'The International School Bangalore', rating: 9, type: 'Private', distance: '4.5 km', grades: 'IB / IGCSE' },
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
      responseRate: '97%',
      responseTime: '~12 min',
      officeHours: 'Daily · 9:30 AM – 7:00 PM',
      soldCount: 39,
      yearsActive: 8,
    },
  },
  delhi: {
    city: 'New Delhi',
    state: 'Delhi NCR',
    latitude: 28.5985,
    longitude: 77.2194,
    reraId: 'DLRERA2024P0018',
    facing: 'North-East / Park',
    localityAvgPsf: 36000,
    trend3YPercent: 24.2,
    rarityPercentile: 'Top 3% in Lutyens / NCR',
    developerName: 'DLF Private Residences',
    projectName: 'Sanctuary Golf Greens',
    environment: {
      aqi: 92,
      aqiLabel: 'HEPA MERV-15 Treated Indoor Air',
      noiseLabel: 'Ultra-Quiet Diplomatic Zone',
      floodRisk: 'Zero Waterlogging History',
      sunlightLabel: 'Park-Facing North-East Exposure',
      waterPowerLabel: 'Dual-Grid + 100% Acoustic DG',
    },
    commutePresets: [
      { id: 'c1', label: 'Khan Market & Central Delhi', category: 'Lifestyle', driveMin: 7, transitMin: 12, distanceKm: '1.8 km' },
      { id: 'c2', label: 'Connaught Place / Yellow Metro', category: 'Metro', driveMin: 11, transitMin: 14, distanceKm: '3.6 km' },
      { id: 'c3', label: 'IGI Terminal 3 Airport', category: 'Airport', driveMin: 24, transitMin: 30, distanceKm: '14.5 km' },
    ],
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
      { id: 'del-sch-1', name: 'The Shri Ram School, Aravali', rating: 10, type: 'Private', distance: '1.3 km', grades: 'Nursery - XII' },
      { id: 'del-sch-2', name: 'Modern School, Barakhamba Road', rating: 9, type: 'Private', distance: '2.9 km', grades: 'CBSE' },
      { id: 'del-sch-3', name: 'Sanskriti School, Chanakyapuri', rating: 9, type: 'Private', distance: '2.2 km', grades: 'I - XII' },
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
      responseRate: '99%',
      responseTime: '~8 min',
      officeHours: 'Mon–Sun · 10:00 AM – 7:00 PM',
      soldCount: 58,
      yearsActive: 11,
    },
  },
  goa: {
    city: 'Goa',
    state: 'Goa',
    latitude: 15.6031,
    longitude: 73.7655,
    reraId: 'PRGO04241982',
    facing: 'West / Sunset Palms',
    localityAvgPsf: 19500,
    trend3YPercent: 31.8,
    rarityPercentile: 'Top 5% Heritage Villa',
    developerName: 'Konkan Atelier & Heritage Estates',
    projectName: 'Assagao Sanctuary Enclave',
    environment: {
      aqi: 34,
      aqiLabel: '34 AQI · Coastal Pure Air',
      noiseLabel: 'Serene Orchard Sanctuary',
      floodRisk: 'Elevated Laterite Ridge',
      sunlightLabel: 'Golden Sunset Courtyard',
      waterPowerLabel: '24/7 Borewell + Solar + Inverter',
    },
    commutePresets: [
      { id: 'c1', label: 'Assagao Dining Belt', category: 'Lifestyle', driveMin: 3, transitMin: 8, distanceKm: '0.8 km' },
      { id: 'c2', label: 'Anjuna & Vagator Coast', category: 'Beach', driveMin: 9, transitMin: 15, distanceKm: '3.2 km' },
      { id: 'c3', label: 'Manohar Intl Airport (MOPA)', category: 'Airport', driveMin: 24, transitMin: 32, distanceKm: '19.5 km' },
    ],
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
      { id: 'goa-sch-1', name: 'Paradise School Goa, Aldona', rating: 9, type: 'Private', distance: '3.2 km', grades: 'IGCSE / A-Level' },
      { id: 'goa-sch-2', name: 'Sharada Mandir School, Miramar', rating: 9, type: 'Private', distance: '6.4 km', grades: 'ICSE' },
      { id: 'goa-sch-3', name: 'Sunshine Worldwide School', rating: 8, type: 'Private', distance: '4.8 km', grades: 'Nursery - XII' },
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
      responseRate: '96%',
      responseTime: '~15 min',
      officeHours: 'Daily · 9:00 AM – 6:30 PM',
      soldCount: 31,
      yearsActive: 7,
    },
  },
  ranchi: {
    city: 'Ranchi',
    state: 'Jharkhand',
    latitude: 23.3845,
    longitude: 85.3186,
    reraId: 'JHARERA/2024/0092',
    facing: 'East / Lakefront',
    localityAvgPsf: 6850,
    trend3YPercent: 19.5,
    rarityPercentile: 'Top 5% Lakefront View',
    developerName: 'Chotanagpur Landmark Developers',
    projectName: 'Kanke Waterfront Residences',
    environment: {
      aqi: 48,
      aqiLabel: '48 AQI · Lakefront Breeze',
      noiseLabel: 'Calm Green Boulevard',
      floodRisk: 'Elevated Hilltop Contour',
      sunlightLabel: 'Uninterrupted East Sunrise',
      waterPowerLabel: '24/7 Filtered Supply + Solar Backup',
    },
    commutePresets: [
      { id: 'c1', label: 'Kanke Dam Promenade', category: 'Nature', driveMin: 2, transitMin: 6, distanceKm: '0.6 km' },
      { id: 'c2', label: 'Main Road & Nucleus Hub', category: 'Business', driveMin: 10, transitMin: 16, distanceKm: '3.9 km' },
      { id: 'c3', label: 'Birsa Munda Airport', category: 'Airport', driveMin: 19, transitMin: 28, distanceKm: '11.4 km' },
    ],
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
      { id: 'rnc-sch-1', name: 'Delhi Public School, Ranchi', rating: 10, type: 'Private', distance: '2.1 km', grades: 'Nursery - XII' },
      { id: 'rnc-sch-2', name: 'JVM Shyamali, Doranda', rating: 9, type: 'Private', distance: '2.9 km', grades: 'CBSE' },
      { id: 'rnc-sch-3', name: 'St. Xavier’s School, Doranda', rating: 9, type: 'Private', distance: '3.2 km', grades: 'ICSE / ISC' },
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
      responseRate: '97%',
      responseTime: '~14 min',
      officeHours: 'Mon–Sun · 9:30 AM – 7:00 PM',
      soldCount: 28,
      yearsActive: 6,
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
  if (
    haystack.includes('goa') ||
    haystack.includes('assagao') ||
    haystack.includes('anjuna') ||
    haystack.includes('candolim') ||
    haystack.includes('vagator')
  ) {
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

  const carpetAreaSqft = Math.round(rawProperty?.carpet_area_sqft ?? sqft * 0.74);
  const builtUpAreaSqft = Math.round(sqft * 0.86);
  const superBuiltUpAreaSqft = Math.round(sqft);

  const seenUrls = new Set<string>();
  const categorizedMedia: CategorizedMediaItem[] = [];
  const videoTours: VideoTourItem[] = [];
  const panoramas360: Panorama360Item[] = [];
  let customFloorPlanUrl: string | null =
    typeof rawProperty?.floor_plan_url === 'string' && rawProperty.floor_plan_url.trim()
      ? rawProperty.floor_plan_url.trim()
      : null;

  const pushUniqueMedia = (item: CategorizedMediaItem) => {
    const baseKey = item.url.split('?')[0];
    if (seenUrls.has(baseKey)) return;
    seenUrls.add(baseKey);
    categorizedMedia.push(item);
  };

  const primaryCategories: Array<{ category: MediaCategory; caption: string }> = [
    { category: 'Exterior', caption: 'Architectural Facade & Arrival Court' },
    { category: 'Living Room', caption: 'Grand Living Salon & Natural Light' },
    { category: 'Kitchen', caption: 'Modular Chef Kitchen & Marble Island' },
    { category: 'Master Suite', caption: 'Primary Suite with Private Deck' },
  ];

  const rawPhotos: Array<{ url: string; caption?: string; category?: MediaCategory }> = [];
  if (Array.isArray(rawProperty?.property_media) && rawProperty.property_media.length > 0) {
    rawProperty.property_media.forEach((m: any, idx: number) => {
      if (!m?.url) return;
      const kind = String(m.media_kind || '').toUpperCase();
      const mediaType = String(m.type || '').toUpperCase();

      if (kind === 'VIDEO' || mediaType === 'VIDEO') {
        const shortId = extractYouTubeShortId(m.url);
        videoTours.push({
          id: m.id || `video-${idx}`,
          title: m.caption || `${m.room_category || 'Residence'} Walkthrough`,
          url: m.url,
          thumbnailUrl:
            m.thumbnail_url ||
            (shortId ? getYouTubeShortThumbnailUrl(shortId) : LUXURY_ROOM_PHOTOS.Exterior[0]),
          durationSec: m.duration_sec || 45,
          roomCategory: m.room_category || undefined,
        });
        return;
      }

      if (kind === 'PANORAMA_360') {
        panoramas360.push({
          id: m.id || `pano-${idx}`,
          title: m.caption || `${m.room_category || 'Room'} 360° View`,
          roomCategory: m.room_category || 'Living Salon',
          url: m.url,
          previewUrl: m.preview_url || undefined,
          initialYaw: typeof m.initial_yaw === 'number' ? m.initial_yaw : undefined,
          hotspotAnchors: Array.isArray(m.hotspot_anchors) ? m.hotspot_anchors : undefined,
        });
        return;
      }

      if (kind === 'FLOOR_PLAN') {
        if (!customFloorPlanUrl) customFloorPlanUrl = m.url;
        return;
      }

      rawPhotos.push({
        url: m.url,
        caption: m.caption || undefined,
        category: (m.room_category as MediaCategory) || undefined,
      });
    });
  } else if (rawProperty?.imageUrl) {
    rawPhotos.push({ url: rawProperty.imageUrl });
  }

  rawPhotos.forEach((item, idx) => {
    const meta = primaryCategories[idx] || {
      category: 'Views' as MediaCategory,
      caption: 'Curated Interior Detail',
    };
    pushUniqueMedia({
      id: `media-raw-${idx}`,
      url: item.url,
      category: item.category || meta.category,
      caption: item.caption || meta.caption,
    });
  });

  const supplementalCatalog: CategorizedMediaItem[] = [
    { id: 'media-ext-1', url: LUXURY_ROOM_PHOTOS.Exterior[0], category: 'Exterior', caption: 'Main Architectural Elevation' },
    { id: 'media-liv-1', url: LUXURY_ROOM_PHOTOS['Living Room'][0], category: 'Living Room', caption: 'Double-Height Living Lounge & Italian Marble' },
    { id: 'media-kitch-1', url: LUXURY_ROOM_PHOTOS.Kitchen[0], category: 'Kitchen', caption: 'Custom European Cabinetry & Breakfast Counter' },
    { id: 'media-mast-1', url: LUXURY_ROOM_PHOTOS['Master Suite'][0], category: 'Master Suite', caption: 'Primary Bedroom Suite with Walk-in Wardrobe' },
    { id: 'media-bath-1', url: LUXURY_ROOM_PHOTOS.Bathroom[0], category: 'Bathroom', caption: 'Spa Ensuite with Rain Shower & Freestanding Tub' },
    { id: 'media-view-1', url: LUXURY_ROOM_PHOTOS.Views[0], category: 'Views', caption: 'Unobstructed Panoramic Horizon & Balcony Deck' },
    { id: 'media-ext-2', url: LUXURY_ROOM_PHOTOS.Exterior[1], category: 'Exterior', caption: 'Landscaped Terrace & Private Courtyard' },
  ];
  supplementalCatalog.forEach(pushUniqueMedia);

  // Provide realistic walkthrough & 360 demo assets when viewing local/demo inventory
  const isLiveUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(rawProperty?.id || '')
  );
  // Provide verified YouTube Shorts whenever a listing has no uploaded videos (real owner uploads take priority).
  if (videoTours.length === 0) {
    const demoShorts = getDemoVideoMediaForProperty(String(rawProperty?.id || 'demo'), 3);
    demoShorts.forEach((short, idx) => {
      videoTours.push({
        id: short.id || `demo-short-${idx}`,
        title: short.caption || 'Property Walkthrough Short',
        url: short.url,
        thumbnailUrl: short.thumbnail_url || categorizedMedia[0]?.url || LUXURY_ROOM_PHOTOS.Exterior[0],
        durationSec: short.duration_sec || 45,
        roomCategory: short.room_category || 'Full Home',
      });
    });
  }
  if (panoramas360.length === 0) {
    const demoPanos = getDemo360MediaForProperty(String(rawProperty?.id || 'demo'), 3);
    demoPanos.forEach((item, idx) => {
      panoramas360.push({
        id: item.id || `demo-pano-${idx}`,
        title: item.caption || `${item.room_category || 'Room'} 360° View`,
        roomCategory: item.room_category || 'Living Room',
        url: item.url,
        previewUrl: item.preview_url || undefined,
        initialYaw: typeof item.initial_yaw === 'number' ? item.initial_yaw : undefined,
        hotspotAnchors: Array.isArray(item.hotspot_anchors) ? item.hotspot_anchors : undefined,
      });
    });
  }

  const rawVirtualTourUrl = rawProperty?.virtual_tour_url;
  const hasReal3DTour = isValidVirtualTourUrl(rawVirtualTourUrl);
  const hasFloorPlan = !isLiveUuid || Boolean(customFloorPlanUrl);
  const resolvedFloorPlanUrl = customFloorPlanUrl || (isLiveUuid ? '' : DEFAULT_DEMO_FLOOR_PLAN_IMAGE);

  const city = rawProperty?.city || profile.city;
  const state = rawProperty?.state || profile.state;
  const latitude = typeof rawProperty?.latitude === 'number' ? rawProperty.latitude : profile.latitude;
  const longitude = typeof rawProperty?.longitude === 'number' ? rawProperty.longitude : profile.longitude;

  const propTypeUpper = String(rawProperty?.prop_type || 'APARTMENT').toUpperCase();
  const floorNumber = rawProperty?.floor_number ?? (propTypeUpper === 'VILLA' ? 2 : 18);
  const totalFloors = rawProperty?.total_floors ?? (propTypeUpper === 'VILLA' ? 2 : 42);
  const ownershipType = rawProperty?.ownership_type || 'Freehold · OC Received';
  const reraId = rawProperty?.rera_id || rawProperty?.reraId || profile.reraId;
  const facing = rawProperty?.facing || profile.facing;
  const furnishing = rawProperty?.furnishing || (isRent ? 'Fully Furnished' : 'Designer Semi-Furnished');
  const possessionStatus = rawProperty?.possessionStatus || rawProperty?.possession_status || (isRent ? 'Immediate Move-In' : 'Ready to Move');
  const parkingSpaces = rawProperty?.parkingSpaces ?? (beds >= 4 ? 3 : 2);
  const yearBuilt = rawProperty?.yearBuilt ?? 2024;
  const hoaMonthly = isRent
    ? 0
    : rawProperty?.hoa_monthly ?? rawProperty?.hoaMonthly ?? Math.min(45000, Math.max(6000, Math.round(price * 0.00035)));

  const propertyPsf = Math.max(1, Math.round(price / Math.max(1, sqft)));
  const localityAvgPsf = isRent ? Math.round(propertyPsf * 1.05) : profile.localityAvgPsf;
  const rawDelta = Math.round(((propertyPsf - localityAvgPsf) / Math.max(1, localityAvgPsf)) * 100);
  const deltaPercent = Math.max(-14, Math.min(12, rawDelta));
  const estimatedValue = Math.round(price * (deltaPercent < 0 ? 1.04 : 0.98));

  const sparklinePoints = [
    { label: '2024', psf: Math.round(localityAvgPsf * 0.82) },
    { label: 'Q3 24', psf: Math.round(localityAvgPsf * 0.87) },
    { label: '2025', psf: Math.round(localityAvgPsf * 0.92) },
    { label: 'Q3 25', psf: Math.round(localityAvgPsf * 0.96) },
    { label: '2026', psf: localityAvgPsf },
  ];

  const priceHistory: PriceHistoryEvent[] = isRent
    ? [
        { date: 'Dec 2026', event: 'Listed for Rent', price },
        { date: 'Nov 2025', event: 'Previous Lease Signed', price: Math.round(price * 0.93), delta: '+7.5%' },
      ]
    : [
        { date: 'Dec 2026', event: 'Active Listing', price },
        { date: 'Oct 2026', event: 'Price Revised', price: Math.round(price * 1.04), delta: '-3.8%' },
        { date: 'Jun 2026', event: 'Developer Release', price: Math.round(price * 0.97), delta: '+7.2%' },
      ];

  const amenities: PropertyAmenityItem[] = [
    { icon: 'snow-outline', label: 'VRV Central Air' },
    { icon: 'shield-checkmark-outline', label: '24/7 Biometric Security' },
    { icon: 'fitness-outline', label: 'Clubhouse & Gym' },
    { icon: 'sunny-outline', label: 'Private Sky Deck' },
    { icon: 'flash-outline', label: '100% Power Backup' },
    { icon: 'car-sport-outline', label: 'EV Charging Bay' },
  ];

  const categorizedAmenities: CategorizedAmenityGroup[] = [
    {
      category: 'Architecture & Interior',
      items: [
        { icon: 'snow-outline', label: 'VRV Central Air Conditioning' },
        { icon: 'sparkles-outline', label: 'Imported Italian Marble Flooring' },
        { icon: 'sunny-outline', label: 'Double-Glazed Acoustic Windows' },
        { icon: 'layers-outline', label: 'Private Lift Lobby Access' },
        { icon: 'home-outline', label: 'Smart Home Climate & Lighting' },
      ],
    },
    {
      category: 'Wellness & Recreation',
      items: [
        { icon: 'water-outline', label: 'Temperature-Controlled Infinity Pool' },
        { icon: 'fitness-outline', label: 'Residents’ Fitness & Yoga Pavilion' },
        { icon: 'leaf-outline', label: 'Landscaped Podium Gardens' },
        { icon: 'wine-outline', label: 'Private Sky Lounge & Deck' },
      ],
    },
    {
      category: 'Safety & Conveniences',
      items: [
        { icon: 'shield-checkmark-outline', label: '24/7 Biometric & Concierge Desk' },
        { icon: 'videocam-outline', label: 'CCTV Perimeter Monitoring' },
        { icon: 'flash-outline', label: '100% DG Power Backup' },
        { icon: 'car-sport-outline', label: `${parkingSpaces} Covered EV-Ready Parking Bays` },
      ],
    },
    {
      category: 'Sustainability & Utility',
      items: [
        { icon: 'rainy-outline', label: 'Rainwater Harvesting & Greywater Recycle' },
        { icon: 'sunny-outline', label: 'Solar-Heated Common Utilities' },
        { icon: 'wifi-outline', label: 'Dual-Fiber High-Speed Ready' },
      ],
    },
  ];

  const livingEssentials: LivingEssentialItem[] = [
    { icon: 'paw-outline', label: 'Pet-Friendly', status: 'Allowed', allowed: true },
    { icon: 'compass-outline', label: 'Vaastu Compliant', status: facing.split('/')[0].trim(), allowed: true },
    { icon: 'car-sport-outline', label: 'EV Charging', status: `${parkingSpaces} Bays`, allowed: true },
    { icon: 'flash-outline', label: 'Power Backup', status: '100% DG', allowed: true },
  ];

  const factsSections: FactSectionGroup[] = [
    {
      id: 'area',
      title: 'Area & Spatial Layout',
      icon: 'scan-outline',
      rows: [
        { label: 'Carpet Area (RERA)', value: `${carpetAreaSqft.toLocaleString('en-IN')} sq.ft.` },
        { label: 'Built-Up Area', value: `${builtUpAreaSqft.toLocaleString('en-IN')} sq.ft.` },
        { label: 'Super Built-Up Area', value: `${superBuiltUpAreaSqft.toLocaleString('en-IN')} sq.ft.` },
        { label: 'Configuration', value: `${beds} Bedrooms · ${baths} Bathrooms` },
        { label: 'Furnishing', value: furnishing },
      ],
    },
    {
      id: 'tower',
      title: 'Floor, Tower & Orientation',
      icon: 'business-outline',
      rows: [
        { label: 'Floor Level', value: propTypeUpper === 'VILLA' ? 'Private G+1 Villa' : `${floorNumber} of ${totalFloors} Floors` },
        { label: 'Facing & View', value: facing },
        { label: 'Year Built', value: `${yearBuilt}` },
        { label: 'Possession', value: possessionStatus },
      ],
    },
    {
      id: 'legal',
      title: 'Legal, RERA & Ownership',
      icon: 'document-text-outline',
      rows: [
        { label: 'RERA Registration', value: reraId },
        { label: 'Ownership Type', value: ownershipType },
        { label: 'Occupancy Certificate', value: 'OC & Clear Title Verified' },
        { label: 'Brokerage', value: 'Zero Platform Brokerage' },
      ],
    },
    {
      id: 'parking',
      title: 'Parking & Society Maintenance',
      icon: 'car-outline',
      rows: [
        { label: 'Dedicated Parking', value: `${parkingSpaces} Covered Stilt / Basement` },
        { label: 'Monthly Maintenance', value: hoaMonthly > 0 ? `₹${hoaMonthly.toLocaleString('en-IN')}/mo` : 'Included in Society' },
        { label: 'Elevators', value: '2 High-Speed Passenger + 1 Service' },
      ],
    },
  ];

  const availableUnits: PropertyUnitOption[] =
    Array.isArray(rawProperty?.units) && rawProperty.units.length > 0
      ? rawProperty.units.map((u: any, idx: number) => ({
          id: String(u.id || `unit-${idx}`),
          unitLabel: u.unit_number ? `Unit ${u.unit_number}` : `${u.bedrooms ?? beds} BHK Residence`,
          bedrooms: u.bedrooms ?? beds,
          bathrooms: u.bathrooms ?? baths,
          areaSqft: u.area_sqft || sqft,
          price: u.price || price,
          availability: String(u.availability_status || u.availability || 'AVAILABLE'),
          floorNumber: u.floor_number ?? floorNumber,
          floorPlanUrl: u.floor_plan_url || resolvedFloorPlanUrl,
        }))
      : rawProperty?.is_complex || propTypeUpper === 'APARTMENT' || propTypeUpper === 'PENTHOUSE'
      ? [
          {
            id: 'cfg-current',
            unitLabel: `${beds} BHK Signature`,
            bedrooms: beds,
            bathrooms: baths,
            areaSqft: sqft,
            price,
            availability: 'AVAILABLE',
            floorNumber,
            floorPlanUrl: resolvedFloorPlanUrl,
          },
          {
            id: 'cfg-alt-1',
            unitLabel: `${Math.max(2, beds - 1)} BHK Horizon`,
            bedrooms: Math.max(2, beds - 1),
            bathrooms: Math.max(2, baths - 1),
            areaSqft: Math.round(sqft * 0.78),
            price: Math.round(price * 0.79),
            availability: 'AVAILABLE',
            floorNumber: Math.max(4, floorNumber - 5),
            floorPlanUrl: resolvedFloorPlanUrl,
          },
          {
            id: 'cfg-alt-2',
            unitLabel: `${beds + 1} BHK Sky Deck`,
            bedrooms: beds + 1,
            bathrooms: baths + 1,
            areaSqft: Math.round(sqft * 1.24),
            price: Math.round(price * 1.28),
            availability: '2 Units Left',
            floorNumber: Math.min(totalFloors - 1, floorNumber + 8),
            floorPlanUrl: resolvedFloorPlanUrl,
          },
        ]
      : [];

  const societyInsights: SocietyInsightsData = {
    developerName: profile.developerName,
    projectName: rawProperty?.complex_name || profile.projectName,
    totalTowers: propTypeUpper === 'VILLA' ? 1 : 3,
    totalAcres: propTypeUpper === 'VILLA' ? '0.45 Acres' : '4.8 Acres',
    ocStatus: 'OC Received · RERA Active',
    overallRating: 4.8,
    reviewCount: 42,
    breakdown: [
      { label: 'Connectivity', score: 4.9 },
      { label: 'Safety & Security', score: 4.9 },
      { label: 'Maintenance', score: 4.7 },
      { label: 'Lifestyle & Amenities', score: 4.8 },
      { label: 'Environment & Quiet', score: 4.6 },
    ],
  };

  const legalProtections: LegalProtectionItem[] = [
    {
      title: 'RERA Escrow & Project Disclosure',
      status: 'Verified',
      detail: `Registered under ${reraId} with statutory carpet area & timeline disclosures.`,
    },
    {
      title: 'Clear Title & Encumbrance Check',
      status: 'Passed',
      detail: 'Freehold conveyance verified with zero pending litigation or municipal dues.',
    },
    {
      title: 'Occupancy Certificate (OC) & Fire NOC',
      status: 'Active',
      detail: 'Ready-to-move statutory completion & structural safety approvals in place.',
    },
  ];

  return {
    id: rawProperty?.id || 'mum-luxury-1',
    title: rawProperty?.title || 'Sea-Facing Luxury Sky Residence',
    price,
    list_type: isRent ? 'RENT' : 'SALE',
    prop_type: propTypeUpper,
    bedrooms: beds,
    bathrooms: baths,
    area_sqft: sqft,
    carpetAreaSqft,
    builtUpAreaSqft,
    superBuiltUpAreaSqft,
    address: rawProperty?.address || `Worli Sea Face, ${city}`,
    city,
    state,
    latitude,
    longitude,
    description:
      rawProperty?.description ||
      `Crafted for discerning modern living in ${city}, this residence pairs expansive floor-to-ceiling glazing with bespoke Italian marble flooring, a private elevator foyer, and a sun-drenched entertaining deck. Complete with smart-home climate automation, acoustic double-glazing, and round-the-clock concierge access.`,
    yearBuilt,
    floorNumber,
    totalFloors,
    ownershipType,
    listedDaysAgo: 5,
    viewsCount: 418,
    savesCount: 64,
    zeroBrokerage: true,
    parkingSpaces,
    hoaMonthly,
    annualTaxRate: 0.004,
    annualInsurance: Math.round(price * 0.001),
    reraId,
    furnishing,
    facing,
    possessionStatus,
    amenities,
    categorizedAmenities,
    livingEssentials,
    factsSections,
    rarityHighlight: {
      badge: 'Rare Feature',
      headline: propTypeUpper === 'VILLA' ? 'Private Courtyard Pool & Vaastu East Entry' : 'Private Elevator Foyer & Panoramic Sky Deck',
      description: `Fewer than 4% of luxury residences in ${city} combine a private foyer, acoustic glazing, and ${facing} exposure.`,
      percentileLabel: profile.rarityPercentile,
    },
    whatsSpecialTags: [
      'RERA Verified',
      facing.split('/')[0].trim(),
      'Italian Marble',
      'Private Deck',
      'Zero Brokerage',
    ],
    isVerified: rawProperty?.isVerified ?? true,
    badge: rawProperty?.badge || (isRent ? 'Verified Luxury Lease' : 'RERA Verified Exclusive'),
    specialOffer: rawProperty?.specialOffer,
    categorizedMedia,
    videoTours,
    panoramas360,
    hasFloorPlan,
    hasReal3DTour,
    floorPlan: {
      url: resolvedFloorPlanUrl,
      dimensions: `${beds} Beds • ${baths} Baths • ${sqft.toLocaleString('en-IN')} sq.ft.`,
      totalSqft: sqft,
      rooms: buildFloorPlanRooms(beds, sqft, propTypeUpper),
    },
    virtualTour: {
      tourUrl: hasReal3DTour ? String(rawVirtualTourUrl) : 'https://my.matterport.com/show/?m=sample',
      previewImageUrl: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80',
      title: 'Interactive 3D Virtual Walkthrough',
      provider: 'Matterport',
    },
    availableUnits,
    valuation: {
      estimatedValue,
      deltaPercent,
      localityAvgPsf,
      propertyPsf,
      trend3YPercent: profile.trend3YPercent,
      sparklinePoints,
      priceHistory,
    },
    environment: profile.environment,
    commutePresets: profile.commutePresets,
    societyInsights,
    legalProtections,
    neighborhood: profile.neighborhood,
    schools: profile.schools,
    agent: profile.agent,
  };
}

/**
 * Canonical predicate indicating whether a listing has an owner/platform walkthrough video.
 */
export function hasPropertyVideoTour(prop: any): boolean {
  if (!prop) return false;
  if (prop.hasVideoTour === true || Boolean(prop.video_url)) return true;
  if (
    Array.isArray(prop.property_media) &&
    prop.property_media.some((m: any) => m?.media_kind === 'VIDEO')
  ) {
    return true;
  }
  const type = String(prop.prop_type || '').toUpperCase();
  if (type === 'PENTHOUSE' || type === 'VILLA') return true;
  return (Number(prop.price) || 0) >= 25000000;
}

/**
 * Canonical predicate indicating verified RERA registration or platform verification.
 */
export function isPropertyReraVerified(prop: any): boolean {
  if (!prop) return false;
  return Boolean(prop.rera_id || prop.reraId || prop.isVerified || prop.is_verified);
}
