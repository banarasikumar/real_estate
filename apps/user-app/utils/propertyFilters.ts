import { isValidVirtualTourUrl } from '@repo/api';
import {
  hasPropertyVideoTour,
  isPropertyReraVerified,
} from '../types/propertyDetails';

export type FilterListingMode = 'SALE' | 'RENT';
export type SpaceTypeFilter = 'ENTIRE_HOME' | 'PRIVATE_ROOM';
export type MoveInWindowFilter = 'IMMEDIATE' | '15_DAYS' | '30_DAYS';
export type PetPolicyFilter = 'ALLOWED' | 'NO_PETS';
export type PossessionFilter = 'READY_TO_MOVE' | 'UNDER_CONSTRUCTION';
export type FloorPreferenceFilter = 'SINGLE_STORY' | 'MID_FLOOR' | 'HIGH_RISE';
export type FurnishingFilter = 'FURNISHED' | 'SEMI_FURNISHED' | 'UNFURNISHED';

export type AmenityFilterKey =
  | 'AC'
  | 'PARKING'
  | 'POWER_BACKUP'
  | 'POOL'
  | 'GYM'
  | 'SECURITY'
  | 'LIFT'
  | 'CLUBHOUSE'
  | 'EV_CHARGING'
  | 'LAUNDRY'
  | 'DECK'
  | 'VAASTU';

export interface MobileFilterState {
  list_type?: FilterListingMode;
  // Price range (INR)
  minPrice?: number;
  maxPrice?: number;
  /** Legacy preset identifier preserved for compatibility with older saved searches */
  priceRange?: string;
  // Beds & Baths
  bedroomValues?: number[]; // 0 = Studio, 1..4 = exact, 5 = 5+
  bedrooms?: number;        // legacy min-beds support
  bathrooms?: number;       // min baths: 1 | 2 | 3 | 4
  // Property Type & Furnishing
  propTypes?: string[];     // multi-select: APARTMENT | VILLA | HOUSE | PENTHOUSE | COMMERCIAL
  prop_type?: string;       // legacy single-select support
  furnishing?: FurnishingFilter[];
  // Rent-specific
  spaceType?: SpaceTypeFilter;
  moveInWindow?: MoveInWindowFilter;
  petPolicy?: PetPolicyFilter;
  shortTermLease?: boolean;
  dealsOnly?: boolean;
  // Sale-specific
  possessionStatus?: PossessionFilter;
  maxMaintenance?: number;  // INR/month cap
  // Shared Amenities & Details
  amenities?: AmenityFilterKey[];
  minAreaSqft?: number;
  maxAreaSqft?: number;
  facing?: string[];        // 'North' | 'East' | 'North-East' | 'West' | 'South'
  minParking?: number;      // 1 | 2 | 3
  floorPreference?: FloorPreferenceFilter;
  maxPropertyAgeYears?: number; // 2 | 5 | 10
  // Media, Trust & Freshness
  hasVideoTour?: boolean;
  has3DTour?: boolean;
  hasFloorPlan?: boolean;
  isVerified?: boolean;
  reraOnly?: boolean;
  zeroBrokerage?: boolean;
  maxDaysListed?: number;   // 1 | 7 | 30
  keyword?: string;
}

/**
 * Stepped INR price scales tailored to Indian Rental vs Sale inventory.
 * First value (0) maps to "No min"; final value maps to "No max".
 */
export const RENT_PRICE_STEPS: readonly number[] = [
  0,
  15000,
  20000,
  25000,
  30000,
  35000,
  40000,
  45000,
  50000,
  60000,
  70000,
  80000,
  90000,
  100000,
  115000,
  130000,
  150000,
  175000,
  200000,
  225000,
  250000,
  275000,
  300000,
  325000,
  350000,
  375000,
  400000,
  425000,
  450000,
  475000,
  500000,
];

export const SALE_PRICE_STEPS: readonly number[] = [
  0,
  2500000,
  4000000,
  5000000,
  6000000,
  7500000,
  9000000,
  10000000,
  12500000,
  15000000,
  17500000,
  20000000,
  25000000,
  30000000,
  35000000,
  40000000,
  45000000,
  50000000,
  60000000,
  70000000,
  80000000,
  90000000,
  100000000,
  110000000,
  120000000,
  130000000,
  140000000,
  150000000,
];

export interface PriceBudgetPreset {
  id: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}

export const RENT_BUDGET_PRESETS: readonly PriceBudgetPreset[] = [
  { id: 'rent_u50k', label: 'Under ₹50K', maxPrice: 50000 },
  { id: 'rent_50k_1l', label: '₹50K – ₹1L', minPrice: 50000, maxPrice: 100000 },
  { id: 'rent_1l_25l', label: '₹1L – ₹2.5L', minPrice: 100000, maxPrice: 250000 },
  { id: 'rent_25l_plus', label: '₹2.5L+', minPrice: 250000 },
];

export const SALE_BUDGET_PRESETS: readonly PriceBudgetPreset[] = [
  { id: 'sale_u1cr', label: 'Under ₹1Cr', maxPrice: 10000000 },
  { id: 'sale_1_3cr', label: '₹1Cr – ₹3Cr', minPrice: 10000000, maxPrice: 30000000 },
  { id: 'sale_3_8cr', label: '₹3Cr – ₹8Cr', minPrice: 30000000, maxPrice: 80000000 },
  { id: 'sale_8cr_plus', label: '₹8Cr+', minPrice: 80000000 },
];

export function getPriceStepsForMode(mode: FilterListingMode): readonly number[] {
  return mode === 'RENT' ? RENT_PRICE_STEPS : SALE_PRICE_STEPS;
}

export function getBudgetPresetsForMode(mode: FilterListingMode): readonly PriceBudgetPreset[] {
  return mode === 'RENT' ? RENT_BUDGET_PRESETS : SALE_BUDGET_PRESETS;
}

/**
 * Formats an INR value for filter Min/Max chips ("No min", "No max", "₹75K", "₹1.5L", "₹3.2Cr").
 */
export function formatFilterPriceChip(
  amount: number | undefined,
  mode: FilterListingMode,
  bound: 'min' | 'max'
): string {
  if (amount === undefined || amount === null || Number.isNaN(amount) || amount <= 0) {
    return bound === 'min' ? 'No min' : 'No max';
  }
  const suffix = mode === 'RENT' ? '/mo' : '';
  if (amount >= 10000000) {
    const cr = Number((amount / 10000000).toFixed(2)).toString();
    return `₹${cr} Cr${suffix}`;
  }
  if (amount >= 100000) {
    const l = Number((amount / 100000).toFixed(2)).toString();
    return `₹${l} L${suffix}`;
  }
  if (amount >= 1000) {
    return `₹${Math.round(amount / 1000)}K${suffix}`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}${suffix}`;
}

/**
 * Parses typed user INR input including shorthand suffixes ("75k", "1.5L", "2.5cr", "50,000").
 */
export function parseINRInput(raw: string): number | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/₹/g, '')
    .replace(/\/mo/g, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '');

  if (!cleaned || cleaned === 'nomin' || cleaned === 'nomax' || cleaned === 'any') {
    return undefined;
  }

  let multiplier = 1;
  let numStr = cleaned;
  if (cleaned.endsWith('cr')) {
    multiplier = 10000000;
    numStr = cleaned.slice(0, -2);
  } else if (cleaned.endsWith('lakh') || cleaned.endsWith('lac')) {
    multiplier = 100000;
    numStr = cleaned.replace(/(lakh|lac)$/, '');
  } else if (cleaned.endsWith('l')) {
    multiplier = 100000;
    numStr = cleaned.slice(0, -1);
  } else if (cleaned.endsWith('k')) {
    multiplier = 1000;
    numStr = cleaned.slice(0, -1);
  }

  const parsed = Number.parseFloat(numStr);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return undefined;
  }
  return Math.round(parsed * multiplier);
}

/**
 * Switches listing mode (For Sale <-> For Rent), clearing price range and mode-incompatible
 * criteria while preserving shared criteria (BHK, Baths, Property Type, Furnishing, Amenities, etc.).
 */
export function switchListingModeFilters(
  prev: MobileFilterState,
  nextMode: FilterListingMode
): MobileFilterState {
  const next: MobileFilterState = {
    ...prev,
    list_type: nextMode,
    minPrice: undefined,
    maxPrice: undefined,
    priceRange: undefined,
  };

  if (nextMode === 'SALE') {
    next.spaceType = undefined;
    next.moveInWindow = undefined;
    next.petPolicy = undefined;
    next.shortTermLease = undefined;
    next.dealsOnly = undefined;
  } else {
    next.possessionStatus = undefined;
    next.maxMaintenance = undefined;
  }

  return next;
}

/**
 * Deterministic fast hash for deriving consistent metadata on demo listings
 * that omit optional columns in mockProperties.ts.
 */
function hashPropertySeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface ResolvedPropertyFilterMeta {
  furnishing: FurnishingFilter;
  spaceType: SpaceTypeFilter;
  moveInDays: number;
  petPolicy: PetPolicyFilter;
  possessionStatus: PossessionFilter;
  hoaMonthly: number;
  amenities: Set<AmenityFilterKey>;
  facing: string;
  parkingSpaces: number;
  floorPreference: FloorPreferenceFilter;
  propertyAgeYears: number;
  listedDaysAgo: number;
  zeroBrokerage: boolean;
  shortTermLease: boolean;
  hasDealOrOffer: boolean;
  hasVideoTour: boolean;
  has3DTour: boolean;
  hasFloorPlan: boolean;
  isVerified: boolean;
  isReraVerified: boolean;
}

const FACING_CYCLE = ['North-East', 'East', 'North', 'West', 'South'] as const;

/**
 * Resolves filterable attributes on a property row. Uses actual Supabase columns when present
 * and deterministically fills missing demo attributes so every filter works realistically.
 */
export function resolvePropertyFilterMeta(prop: any): ResolvedPropertyFilterMeta {
  const idStr = String(prop?.id || prop?.title || 'prop');
  const seed = hashPropertySeed(idStr);
  const beds = Number(prop?.bedrooms ?? 2);
  const propTypeUpper = String(prop?.prop_type || 'APARTMENT').toUpperCase();
  const listTypeUpper = String(prop?.list_type || 'RENT').toUpperCase();
  const price = Number(prop?.price || 0);
  const titleBadge = `${prop?.title || ''} ${prop?.badge || ''} ${prop?.specialOffer || ''}`.toLowerCase();

  // 1. Furnishing
  let furnishing: FurnishingFilter;
  const rawFurn = String(prop?.furnishing || '').toUpperCase();
  if (rawFurn.includes('SEMI')) {
    furnishing = 'SEMI_FURNISHED';
  } else if (rawFurn.includes('UNFURN')) {
    furnishing = 'UNFURNISHED';
  } else if (rawFurn.includes('FURN')) {
    furnishing = 'FURNISHED';
  } else if (titleBadge.includes('semi-furnished') || titleBadge.includes('semi furnished')) {
    furnishing = 'SEMI_FURNISHED';
  } else if (titleBadge.includes('unfurnished')) {
    furnishing = 'UNFURNISHED';
  } else {
    const mod = seed % 10;
    furnishing = mod < 5 ? 'FURNISHED' : mod < 8 ? 'SEMI_FURNISHED' : 'UNFURNISHED';
  }

  // 2. Space type (Rent)
  let spaceType: SpaceTypeFilter = 'ENTIRE_HOME';
  if (prop?.space_type === 'PRIVATE_ROOM' || titleBadge.includes('room for rent') || titleBadge.includes('private room')) {
    spaceType = 'PRIVATE_ROOM';
  } else if (beds <= 1 && seed % 4 === 0 && propTypeUpper === 'APARTMENT') {
    spaceType = 'PRIVATE_ROOM';
  }

  // 3. Move-in availability (days until available)
  let moveInDays = 0;
  if (prop?.available_from) {
    const diffMs = new Date(prop.available_from).getTime() - Date.now();
    moveInDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  } else {
    const mod = seed % 6;
    moveInDays = mod <= 2 ? 0 : mod === 3 ? 10 : mod === 4 ? 22 : 40;
  }

  // 4. Pet policy
  let petPolicy: PetPolicyFilter;
  if (prop?.pet_policy === 'ALLOWED' || prop?.pet_policy === 'NO_PETS') {
    petPolicy = prop.pet_policy;
  } else {
    petPolicy = propTypeUpper === 'VILLA' || propTypeUpper === 'HOUSE' || seed % 3 !== 0 ? 'ALLOWED' : 'NO_PETS';
  }

  // 5. Possession status (Sale)
  let possessionStatus: PossessionFilter;
  const rawPossession = String(prop?.possession_status || prop?.possessionStatus || '').toLowerCase();
  if (rawPossession.includes('construction') || rawPossession.includes('upcoming')) {
    possessionStatus = 'UNDER_CONSTRUCTION';
  } else if (rawPossession.includes('ready') || rawPossession.includes('immediate')) {
    possessionStatus = 'READY_TO_MOVE';
  } else {
    possessionStatus = seed % 5 === 0 ? 'UNDER_CONSTRUCTION' : 'READY_TO_MOVE';
  }

  // 6. Monthly maintenance / HOA
  const hoaMonthly =
    typeof prop?.hoa_monthly === 'number'
      ? prop.hoa_monthly
      : typeof prop?.hoaMonthly === 'number'
        ? prop.hoaMonthly
        : listTypeUpper === 'RENT'
          ? 0
          : Math.min(45000, Math.max(4500, Math.round((price || 15000000) * 0.0003)));

  // 7. Amenities set
  const amenities = new Set<AmenityFilterKey>(['SECURITY', 'POWER_BACKUP']);
  if (Array.isArray(prop?.amenities) && prop.amenities.length > 0) {
    prop.amenities.forEach((a: string) => {
      const upper = String(a).toUpperCase().replace(/[\s-]+/g, '_');
      amenities.add(upper as AmenityFilterKey);
    });
  } else {
    if (seed % 7 !== 0) amenities.add('AC');
    if (beds >= 2 || propTypeUpper !== 'APARTMENT') amenities.add('PARKING');
    if (propTypeUpper === 'VILLA' || propTypeUpper === 'PENTHOUSE' || seed % 3 === 0) amenities.add('POOL');
    if (propTypeUpper === 'APARTMENT' || propTypeUpper === 'PENTHOUSE' || seed % 2 === 0) amenities.add('GYM');
    if (propTypeUpper === 'APARTMENT' || propTypeUpper === 'PENTHOUSE') amenities.add('LIFT');
    if (seed % 3 !== 1) amenities.add('CLUBHOUSE');
    if (seed % 4 === 0 || propTypeUpper === 'PENTHOUSE') amenities.add('EV_CHARGING');
    if (furnishing === 'FURNISHED' || seed % 2 === 0) amenities.add('LAUNDRY');
    if (propTypeUpper === 'PENTHOUSE' || propTypeUpper === 'VILLA' || seed % 3 === 0) amenities.add('DECK');
  }

  // 8. Facing
  const facing =
    typeof prop?.facing === 'string' && prop.facing.trim()
      ? prop.facing.trim()
      : FACING_CYCLE[seed % FACING_CYCLE.length];
  if (facing.toLowerCase().includes('north') || facing.toLowerCase().includes('east')) {
    amenities.add('VAASTU');
  }

  // 9. Parking & Floors & Age
  const parkingSpaces =
    typeof prop?.parking_spaces === 'number'
      ? prop.parking_spaces
      : typeof prop?.parkingSpaces === 'number'
        ? prop.parkingSpaces
        : beds >= 4
          ? 3
          : beds >= 2
            ? 2
            : 1;

  const totalFloors = Number(prop?.total_floors ?? (propTypeUpper === 'VILLA' || propTypeUpper === 'HOUSE' ? 1 : 24));
  const floorPreference: FloorPreferenceFilter =
    propTypeUpper === 'HOUSE' || totalFloors <= 2 || seed % 7 === 0
      ? 'SINGLE_STORY'
      : seed % 2 === 0
        ? 'HIGH_RISE'
        : 'MID_FLOOR';

  const currentYear = new Date().getFullYear();
  const yearBuilt =
    typeof prop?.year_built === 'number'
      ? prop.year_built
      : typeof prop?.yearBuilt === 'number'
        ? prop.yearBuilt
        : currentYear - (seed % 11);
  const propertyAgeYears = Math.max(0, currentYear - yearBuilt);

  // 10. Days listed
  let listedDaysAgo = 5;
  if (prop?.created_at) {
    const ms = Date.now() - new Date(prop.created_at).getTime();
    if (Number.isFinite(ms) && ms >= 0) {
      listedDaysAgo = Math.floor(ms / (1000 * 60 * 60 * 24));
    }
  } else {
    const buckets = [1, 3, 6, 12, 24, 45];
    listedDaysAgo = prop?.isNew ? 1 : buckets[seed % buckets.length];
  }

  // 11. Trust, Media & Offers
  const isLiveUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idStr);
  const hasVideoTour = hasPropertyVideoTour(prop);
  const has3DTour =
    isValidVirtualTourUrl(prop?.virtual_tour_url) ||
    (Array.isArray(prop?.property_media) &&
      prop.property_media.some((m: any) => m?.media_kind === 'PANORAMA_360')) ||
    (!isLiveUuid && (propTypeUpper === 'PENTHOUSE' || propTypeUpper === 'VILLA' || seed % 3 === 0));
  const hasFloorPlan =
    Boolean(prop?.floor_plan_url) ||
    (Array.isArray(prop?.property_media) &&
      prop.property_media.some((m: any) => m?.media_kind === 'FLOOR_PLAN')) ||
    !isLiveUuid;

  const isVerified = prop?.isVerified === true || prop?.is_verified === true;
  const isReraVerified = isPropertyReraVerified(prop);
  const zeroBrokerage =
    typeof prop?.zero_brokerage === 'boolean'
      ? prop.zero_brokerage
      : seed % 3 !== 1 || titleBadge.includes('direct') || titleBadge.includes('zero');
  const shortTermLease =
    typeof prop?.short_term_lease === 'boolean'
      ? prop.short_term_lease
      : seed % 4 === 0 || titleBadge.includes('short');
  const hasDealOrOffer = Boolean(prop?.special_offer || prop?.specialOffer) || seed % 5 === 0;

  return {
    furnishing,
    spaceType,
    moveInDays,
    petPolicy,
    possessionStatus,
    hoaMonthly,
    amenities,
    facing,
    parkingSpaces,
    floorPreference,
    propertyAgeYears,
    listedDaysAgo,
    zeroBrokerage,
    shortTermLease,
    hasDealOrOffer,
    hasVideoTour,
    has3DTour,
    hasFloorPlan,
    isVerified,
    isReraVerified,
  };
}

export interface PrecomputedFilterCandidate {
  prop: any;
  meta: ResolvedPropertyFilterMeta;
  haystack: string;
}

function buildPropertyKeywordHaystack(prop: any): string {
  return [
    prop.title,
    prop.address,
    prop.city,
    prop.state,
    prop.description,
    prop.badge,
    prop.specialOffer,
    prop.furnishing,
    prop.facing,
    Array.isArray(prop.amenities) ? prop.amenities.join(' ') : '',
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * Precomputes property filter metadata and keyword search haystacks once per candidate list
 * so live match counting inside MobileFilterModal runs in sub-millisecond time per tap.
 */
export function precomputeFilterCandidates(properties: any[]): PrecomputedFilterCandidate[] {
  if (!Array.isArray(properties) || properties.length === 0) return [];
  return properties.map((prop) => ({
    prop,
    meta: resolvePropertyFilterMeta(prop),
    haystack: buildPropertyKeywordHaystack(prop),
  }));
}

function matchesFilterCore(
  prop: any,
  precomputedMeta: ResolvedPropertyFilterMeta | null,
  precomputedHaystack: string | null,
  filters: MobileFilterState | undefined,
  activeMode?: FilterListingMode
): boolean {
  if (!prop) return false;
  if (!filters) return true;

  const mode = filters.list_type || activeMode;
  const price = Number(prop.price || 0);

  // Price bounds (INR)
  if (filters.minPrice !== undefined && filters.minPrice > 0 && price < filters.minPrice) {
    return false;
  }
  if (filters.maxPrice !== undefined && filters.maxPrice > 0 && price > filters.maxPrice) {
    return false;
  }

  // Legacy preset compatibility for older saved searches
  if (filters.priceRange && filters.minPrice === undefined && filters.maxPrice === undefined) {
    if (filters.priceRange === 'under_50l' && price > 5000000) return false;
    if (filters.priceRange === '50l_1cr' && (price < 5000000 || price > 10000000)) return false;
    if (filters.priceRange === '1cr_3cr' && (price < 10000000 || price > 30000000)) return false;
    if (filters.priceRange === 'above_3cr' && price < 30000000) return false;
  }

  // Bedrooms: multi-select array takes priority; legacy min `bedrooms` supported as fallback
  const beds = Number(prop.bedrooms ?? 0);
  if (Array.isArray(filters.bedroomValues) && filters.bedroomValues.length > 0) {
    const matchedBed = filters.bedroomValues.some((target) =>
      target >= 5 ? beds >= 5 : beds === target
    );
    if (!matchedBed) return false;
  } else if (filters.bedrooms && filters.bedrooms > 0 && beds < filters.bedrooms) {
    return false;
  }

  // Bathrooms (minimum)
  if (filters.bathrooms && filters.bathrooms > 0) {
    if (Number(prop.bathrooms ?? 0) < filters.bathrooms) return false;
  }

  // Property type (multi-select array or legacy single `prop_type`)
  const propTypeUpper = String(prop.prop_type || '').toUpperCase();
  if (Array.isArray(filters.propTypes) && filters.propTypes.length > 0) {
    const allowed = filters.propTypes.map((t) => String(t).toUpperCase());
    if (!allowed.includes(propTypeUpper)) return false;
  } else if (filters.prop_type && filters.prop_type !== 'ALL') {
    if (propTypeUpper !== String(filters.prop_type).toUpperCase()) return false;
  }

  // Area sq.ft
  const area = Number(prop.area_sqft ?? 0);
  if (filters.minAreaSqft && filters.minAreaSqft > 0 && area < filters.minAreaSqft) {
    return false;
  }
  if (filters.maxAreaSqft && filters.maxAreaSqft > 0 && area > filters.maxAreaSqft) {
    return false;
  }

  // Keyword search (title, address, city, state, description, badge)
  if (filters.keyword && filters.keyword.trim().length > 0) {
    const kw = filters.keyword.trim().toLowerCase();
    const haystack = precomputedHaystack ?? buildPropertyKeywordHaystack(prop);
    const tokens = kw.split(/\s+/).filter(Boolean);
    if (!tokens.every((t) => haystack.includes(t))) {
      return false;
    }
  }

  // Check if any metadata-level filter is active before resolving meta
  const needsMeta = Boolean(
    (filters.furnishing && filters.furnishing.length > 0) ||
      (mode === 'RENT' &&
        (filters.spaceType ||
          filters.moveInWindow ||
          filters.petPolicy ||
          filters.shortTermLease ||
          filters.dealsOnly)) ||
      (mode === 'SALE' && (filters.possessionStatus || filters.maxMaintenance)) ||
      (filters.amenities && filters.amenities.length > 0) ||
      (filters.facing && filters.facing.length > 0) ||
      filters.minParking ||
      filters.floorPreference ||
      filters.maxPropertyAgeYears ||
      filters.hasVideoTour ||
      filters.has3DTour ||
      filters.hasFloorPlan ||
      filters.isVerified ||
      filters.reraOnly ||
      filters.zeroBrokerage ||
      filters.maxDaysListed
  );

  if (!needsMeta) {
    return true;
  }

  const meta = precomputedMeta ?? resolvePropertyFilterMeta(prop);

  if (filters.furnishing && filters.furnishing.length > 0) {
    if (!filters.furnishing.includes(meta.furnishing)) return false;
  }

  if (mode === 'RENT') {
    if (filters.spaceType && meta.spaceType !== filters.spaceType) return false;
    if (filters.moveInWindow === 'IMMEDIATE' && meta.moveInDays > 3) return false;
    if (filters.moveInWindow === '15_DAYS' && meta.moveInDays > 15) return false;
    if (filters.moveInWindow === '30_DAYS' && meta.moveInDays > 30) return false;
    if (filters.petPolicy && meta.petPolicy !== filters.petPolicy) return false;
    if (filters.shortTermLease && !meta.shortTermLease) return false;
    if (filters.dealsOnly && !meta.hasDealOrOffer) return false;
  }

  if (mode === 'SALE') {
    if (filters.possessionStatus && meta.possessionStatus !== filters.possessionStatus) return false;
    if (filters.maxMaintenance && meta.hoaMonthly > filters.maxMaintenance) return false;
  }

  if (filters.amenities && filters.amenities.length > 0) {
    for (const reqAmenity of filters.amenities) {
      if (!meta.amenities.has(reqAmenity)) return false;
    }
  }

  if (filters.facing && filters.facing.length > 0) {
    const facingLower = meta.facing.toLowerCase();
    const matchedFacing = filters.facing.some((f) => {
      const target = f.toLowerCase();
      return facingLower === target || facingLower.includes(target);
    });
    if (!matchedFacing) return false;
  }

  if (filters.minParking && meta.parkingSpaces < filters.minParking) return false;
  if (filters.floorPreference && meta.floorPreference !== filters.floorPreference) return false;
  if (filters.maxPropertyAgeYears && meta.propertyAgeYears > filters.maxPropertyAgeYears) {
    return false;
  }

  if (filters.hasVideoTour && !meta.hasVideoTour) return false;
  if (filters.has3DTour && !meta.has3DTour) return false;
  if (filters.hasFloorPlan && !meta.hasFloorPlan) return false;
  if (filters.isVerified && !meta.isVerified) return false;
  if (filters.reraOnly && !meta.isReraVerified) return false;
  if (filters.zeroBrokerage && !meta.zeroBrokerage) return false;
  if (filters.maxDaysListed && meta.listedDaysAgo > filters.maxDaysListed) return false;

  return true;
}

/**
 * Evaluates whether a property matches all active MobileFilterState criteria.
 * Shared across Explore map/sheet filtering and MobileFilterModal live match counting.
 */
export function matchesPropertyFilters(
  prop: any,
  filters: MobileFilterState | undefined,
  activeMode?: FilterListingMode
): boolean {
  return matchesFilterCore(prop, null, null, filters, activeMode);
}

/**
 * Evaluates whether a precomputed candidate matches all active MobileFilterState criteria.
 */
export function matchesPrecomputedPropertyFilters(
  candidate: PrecomputedFilterCandidate,
  filters: MobileFilterState | undefined,
  activeMode?: FilterListingMode
): boolean {
  return matchesFilterCore(candidate.prop, candidate.meta, candidate.haystack, filters, activeMode);
}

export interface PriceHistogramData {
  bins: number[]; // normalized 0..1 bar heights
  steps: readonly number[];
  maxStepPrice: number;
}

/**
 * Computes normalized distribution bar heights across the active mode's stepped INR scale.
 */
export function computePriceHistogram(
  properties: any[],
  mode: FilterListingMode,
  binCount: number = 28
): PriceHistogramData {
  const steps = getPriceStepsForMode(mode);
  const maxStepPrice = steps[steps.length - 1];
  const counts = new Array<number>(binCount).fill(0);

  if (Array.isArray(properties) && properties.length > 0) {
    for (const p of properties) {
      const price = Number(p?.price || 0);
      if (!Number.isFinite(price) || price <= 0) continue;

      // Map price into step position so histogram matches non-linear slider thumb positions
      let stepPos = steps.length - 1;
      for (let i = 0; i < steps.length - 1; i++) {
        if (price <= steps[i + 1]) {
          const span = Math.max(1, steps[i + 1] - steps[i]);
          const frac = Math.max(0, Math.min(1, (price - steps[i]) / span));
          stepPos = i + frac;
          break;
        }
      }
      const norm = Math.max(0, Math.min(0.9999, stepPos / (steps.length - 1)));
      const binIdx = Math.min(binCount - 1, Math.floor(norm * binCount));
      counts[binIdx] += 1;
    }
  }

  const maxCount = Math.max(...counts, 0);
  const bins = counts.map((c, idx) => {
    if (maxCount === 0) {
      // Gentle balanced curve when current viewport is empty
      const centerDist = Math.abs(idx - binCount * 0.42) / (binCount * 0.5);
      return Math.max(0.14, Math.min(0.85, 0.72 - centerDist * 0.45));
    }
    return c === 0 ? 0.08 : Math.max(0.2, c / maxCount);
  });

  return { bins, steps, maxStepPrice };
}

/**
 * Counts active narrowing criteria (excluding `list_type` mode itself).
 */
export function countActiveFilters(filters: MobileFilterState | undefined): number {
  if (!filters) return 0;
  let count = 0;

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined || filters.priceRange) {
    count++;
  }
  if ((filters.bedroomValues && filters.bedroomValues.length > 0) || filters.bedrooms) {
    count++;
  }
  if (filters.bathrooms) count++;
  if ((filters.propTypes && filters.propTypes.length > 0) || filters.prop_type) count++;
  if (filters.furnishing && filters.furnishing.length > 0) count++;
  if (filters.spaceType) count++;
  if (filters.moveInWindow) count++;
  if (filters.petPolicy) count++;
  if (filters.shortTermLease) count++;
  if (filters.dealsOnly) count++;
  if (filters.possessionStatus) count++;
  if (filters.maxMaintenance) count++;
  if (filters.amenities && filters.amenities.length > 0) count++;
  if (filters.minAreaSqft || filters.maxAreaSqft) count++;
  if (filters.facing && filters.facing.length > 0) count++;
  if (filters.minParking) count++;
  if (filters.floorPreference) count++;
  if (filters.maxPropertyAgeYears) count++;
  if (filters.hasVideoTour) count++;
  if (filters.has3DTour) count++;
  if (filters.hasFloorPlan) count++;
  if (filters.isVerified) count++;
  if (filters.reraOnly) count++;
  if (filters.zeroBrokerage) count++;
  if (filters.maxDaysListed) count++;
  if (filters.keyword && filters.keyword.trim()) count++;

  return count;
}

const PROP_TYPE_LABELS: Record<string, string> = {
  APARTMENT: 'Apartments',
  VILLA: 'Villas',
  HOUSE: 'Houses',
  PENTHOUSE: 'Penthouses',
  COMMERCIAL: 'Commercial',
};

const FURNISHING_LABELS: Record<FurnishingFilter, string> = {
  FURNISHED: 'Furnished',
  SEMI_FURNISHED: 'Semi-Furnished',
  UNFURNISHED: 'Unfurnished',
};

/**
 * Generates concise badge summaries for Save Search & Active Filter UI.
 */
export function getFilterSummaryBadges(
  filters: MobileFilterState | undefined,
  fallbackListType?: string
): Array<{ label: string; icon: string }> {
  const badges: Array<{ label: string; icon: string }> = [];
  if (!filters) return badges;

  const mode: FilterListingMode =
    filters.list_type || (fallbackListType?.toUpperCase() === 'SALE' ? 'SALE' : 'RENT');
  badges.push({
    label: mode === 'RENT' ? 'For Rent' : 'For Sale',
    icon: mode === 'RENT' ? 'key-outline' : 'home-outline',
  });

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const minStr = formatFilterPriceChip(filters.minPrice, mode, 'min');
    const maxStr = formatFilterPriceChip(filters.maxPrice, mode, 'max');
    const label =
      filters.minPrice && filters.maxPrice
        ? `${minStr} – ${maxStr}`
        : filters.minPrice
          ? `${minStr}+`
          : `Up to ${maxStr}`;
    badges.push({ label, icon: 'pricetag-outline' });
  } else if (filters.priceRange) {
    const legacyLabels: Record<string, string> = {
      under_50l: 'Under ₹50L',
      '50l_1cr': '₹50L – ₹1Cr',
      '1cr_3cr': '₹1Cr – ₹3Cr',
      above_3cr: '₹3Cr+',
    };
    badges.push({
      label: legacyLabels[filters.priceRange] || filters.priceRange,
      icon: 'pricetag-outline',
    });
  }

  if (filters.bedroomValues && filters.bedroomValues.length > 0) {
    const sorted = [...filters.bedroomValues].sort((a, b) => a - b);
    const label = sorted
      .map((b) => (b === 0 ? 'Studio' : b >= 5 ? '5+' : String(b)))
      .join(', ');
    badges.push({ label: `${label} BHK`, icon: 'bed-outline' });
  } else if (filters.bedrooms) {
    badges.push({ label: `${filters.bedrooms}+ BHK`, icon: 'bed-outline' });
  }

  if (filters.bathrooms) {
    badges.push({ label: `${filters.bathrooms}+ Baths`, icon: 'water-outline' });
  }

  if (filters.propTypes && filters.propTypes.length > 0) {
    badges.push({
      label: filters.propTypes.map((t) => PROP_TYPE_LABELS[t] || t).join(', '),
      icon: 'business-outline',
    });
  } else if (filters.prop_type) {
    badges.push({
      label: PROP_TYPE_LABELS[filters.prop_type] || filters.prop_type,
      icon: 'business-outline',
    });
  }

  if (filters.furnishing && filters.furnishing.length > 0) {
    badges.push({
      label: filters.furnishing.map((f) => FURNISHING_LABELS[f]).join(', '),
      icon: 'sparkles-outline',
    });
  }

  if (filters.petPolicy === 'ALLOWED') {
    badges.push({ label: 'Pet Friendly', icon: 'paw-outline' });
  } else if (filters.petPolicy === 'NO_PETS') {
    badges.push({ label: 'No Pets', icon: 'ban-outline' });
  }

  if (filters.spaceType === 'PRIVATE_ROOM') {
    badges.push({ label: 'Private Room', icon: 'bed-outline' });
  } else if (filters.spaceType === 'ENTIRE_HOME') {
    badges.push({ label: 'Entire Home', icon: 'home-outline' });
  }

  if (filters.possessionStatus === 'READY_TO_MOVE') {
    badges.push({ label: 'Ready to Move', icon: 'checkmark-circle-outline' });
  } else if (filters.possessionStatus === 'UNDER_CONSTRUCTION') {
    badges.push({ label: 'Under Construction', icon: 'construct-outline' });
  }

  if (filters.amenities && filters.amenities.length > 0) {
    badges.push({
      label:
        filters.amenities.length === 1
          ? filters.amenities[0].replace(/_/g, ' ')
          : `${filters.amenities.length} Amenities`,
      icon: 'options-outline',
    });
  }

  if (filters.reraOnly) {
    badges.push({ label: 'RERA Registered', icon: 'shield-checkmark-outline' });
  }

  if (filters.zeroBrokerage) {
    badges.push({ label: 'Zero Brokerage', icon: 'ribbon-outline' });
  }

  if (filters.hasVideoTour) {
    badges.push({ label: 'Video Tour', icon: 'videocam-outline' });
  }

  if (filters.keyword && filters.keyword.trim()) {
    badges.push({ label: `“${filters.keyword.trim()}”`, icon: 'search-outline' });
  }

  return badges;
}

export type QuickFilterSectionId =
  | 'price'
  | 'rooms'
  | 'propTypes'
  | 'furnishing'
  | 'rentPrefs'
  | 'salePrefs'
  | 'amenities'
  | 'details'
  | 'media'
  | 'keyword';

export interface ActiveFilterChipItem {
  id: string;
  label: string;
  section: QuickFilterSectionId;
  sheetTitle: string;
  /** False for single boolean toggles (renders compact `[ ⊗ Label ]` without trailing chevron). */
  expandable: boolean;
  clearKeys: Array<keyof MobileFilterState>;
}

const AMENITY_CHIP_LABELS: Record<AmenityFilterKey, string> = {
  AC: 'AC',
  PARKING: 'Parking',
  POWER_BACKUP: 'Power Backup',
  POOL: 'Pool',
  GYM: 'Gym',
  SECURITY: 'Security',
  LIFT: 'Lift',
  CLUBHOUSE: 'Clubhouse',
  EV_CHARGING: 'EV Charging',
  LAUNDRY: 'Laundry',
  DECK: 'Deck',
  VAASTU: 'Vaastu',
};

const QUICK_FILTER_SECTION_KEYS: Record<QuickFilterSectionId, Array<keyof MobileFilterState>> = {
  price: ['minPrice', 'maxPrice', 'priceRange'],
  rooms: ['bedroomValues', 'bedrooms', 'bathrooms'],
  propTypes: ['propTypes', 'prop_type'],
  furnishing: ['furnishing'],
  rentPrefs: ['spaceType', 'moveInWindow', 'petPolicy', 'shortTermLease', 'dealsOnly', 'zeroBrokerage'],
  salePrefs: ['possessionStatus', 'maxMaintenance', 'reraOnly', 'zeroBrokerage'],
  amenities: ['amenities'],
  details: ['minAreaSqft', 'maxAreaSqft', 'facing', 'minParking', 'floorPreference', 'maxPropertyAgeYears'],
  media: ['hasVideoTour', 'has3DTour', 'hasFloorPlan', 'isVerified', 'maxDaysListed'],
  keyword: ['keyword'],
};

function formatCompactPriceRange(
  filters: MobileFilterState,
  mode: FilterListingMode
): string {
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const minStr = formatFilterPriceChip(filters.minPrice, mode, 'min');
    const maxStr = formatFilterPriceChip(filters.maxPrice, mode, 'max');
    if (filters.minPrice && filters.maxPrice) {
      const cleanMin = minStr.replace(/\/mo$/i, '');
      return `${cleanMin} to ${maxStr}`;
    }
    if (filters.minPrice) {
      return `${minStr}+`;
    }
    return `Up to ${maxStr}`;
  }
  const legacyLabels: Record<string, string> = {
    under_50l: 'Under ₹50L',
    '50l_1cr': '₹50L to ₹1Cr',
    '1cr_3cr': '₹1Cr to ₹3Cr',
    above_3cr: '₹3Cr+',
  };
  return (filters.priceRange && legacyLabels[filters.priceRange]) || filters.priceRange || 'Price';
}

function formatSqftCompact(sqft: number): string {
  return sqft.toLocaleString('en-IN');
}

/**
 * Generates interactive horizontal filter chips with 1-to-1 parity with `countActiveFilters()`.
 */
export function buildActiveFilterChips(
  filters: MobileFilterState | undefined,
  fallbackMode?: FilterListingMode
): ActiveFilterChipItem[] {
  const chips: ActiveFilterChipItem[] = [];
  if (!filters) return chips;

  const mode: FilterListingMode =
    filters.list_type || (fallbackMode === 'SALE' ? 'SALE' : 'RENT');

  // 1. Price
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined || filters.priceRange) {
    chips.push({
      id: 'price',
      label: formatCompactPriceRange(filters, mode),
      section: 'price',
      sheetTitle: mode === 'RENT' ? 'Monthly rent' : 'Price range',
      expandable: true,
      clearKeys: ['minPrice', 'maxPrice', 'priceRange'],
    });
  }

  // 2. Bedrooms
  if (filters.bedroomValues && filters.bedroomValues.length > 0) {
    const sorted = [...filters.bedroomValues].sort((a, b) => a - b);
    const label =
      sorted.length === 1 && sorted[0] === 0
        ? 'Studio'
        : `${sorted.map((b) => (b === 0 ? 'Studio' : b >= 5 ? '5+' : String(b))).join(', ')} BHK`;
    chips.push({
      id: 'bedrooms',
      label,
      section: 'rooms',
      sheetTitle: 'Beds & Baths',
      expandable: true,
      clearKeys: ['bedroomValues', 'bedrooms'],
    });
  } else if (filters.bedrooms) {
    chips.push({
      id: 'bedrooms',
      label: `${filters.bedrooms}+ BHK`,
      section: 'rooms',
      sheetTitle: 'Beds & Baths',
      expandable: true,
      clearKeys: ['bedroomValues', 'bedrooms'],
    });
  }

  // 3. Bathrooms
  if (filters.bathrooms) {
    chips.push({
      id: 'bathrooms',
      label: `${filters.bathrooms}+ Baths`,
      section: 'rooms',
      sheetTitle: 'Beds & Baths',
      expandable: true,
      clearKeys: ['bathrooms'],
    });
  }

  // 4. Home type
  if (filters.propTypes && filters.propTypes.length > 0) {
    const label =
      filters.propTypes.length === 1
        ? PROP_TYPE_LABELS[filters.propTypes[0]] || filters.propTypes[0]
        : `Home type (${filters.propTypes.length})`;
    chips.push({
      id: 'propTypes',
      label,
      section: 'propTypes',
      sheetTitle: 'Home type',
      expandable: true,
      clearKeys: ['propTypes', 'prop_type'],
    });
  } else if (filters.prop_type) {
    chips.push({
      id: 'propTypes',
      label: PROP_TYPE_LABELS[filters.prop_type] || filters.prop_type,
      section: 'propTypes',
      sheetTitle: 'Home type',
      expandable: true,
      clearKeys: ['propTypes', 'prop_type'],
    });
  }

  // 5. Furnishing
  if (filters.furnishing && filters.furnishing.length > 0) {
    const label =
      filters.furnishing.length === 1
        ? FURNISHING_LABELS[filters.furnishing[0]]
        : `Furnishing (${filters.furnishing.length})`;
    chips.push({
      id: 'furnishing',
      label,
      section: 'furnishing',
      sheetTitle: 'Furnishing',
      expandable: true,
      clearKeys: ['furnishing'],
    });
  }

  // 6–10. Rent preferences
  if (filters.spaceType) {
    chips.push({
      id: 'spaceType',
      label: filters.spaceType === 'PRIVATE_ROOM' ? 'Private room' : 'Entire home',
      section: 'rentPrefs',
      sheetTitle: 'Rent preferences',
      expandable: true,
      clearKeys: ['spaceType'],
    });
  }
  if (filters.moveInWindow) {
    const moveLabel =
      filters.moveInWindow === 'IMMEDIATE'
        ? 'Immediate move-in'
        : filters.moveInWindow === '15_DAYS'
          ? 'Within 15d'
          : 'Within 30d';
    chips.push({
      id: 'moveInWindow',
      label: moveLabel,
      section: 'rentPrefs',
      sheetTitle: 'Rent preferences',
      expandable: true,
      clearKeys: ['moveInWindow'],
    });
  }
  if (filters.petPolicy) {
    chips.push({
      id: 'petPolicy',
      label: filters.petPolicy === 'ALLOWED' ? 'Pet friendly' : 'No pets',
      section: 'rentPrefs',
      sheetTitle: 'Rent preferences',
      expandable: true,
      clearKeys: ['petPolicy'],
    });
  }
  if (filters.shortTermLease) {
    chips.push({
      id: 'shortTermLease',
      label: 'Short-term',
      section: 'rentPrefs',
      sheetTitle: 'Rent preferences',
      expandable: false,
      clearKeys: ['shortTermLease'],
    });
  }
  if (filters.dealsOnly) {
    chips.push({
      id: 'dealsOnly',
      label: 'Special deals',
      section: 'rentPrefs',
      sheetTitle: 'Rent preferences',
      expandable: false,
      clearKeys: ['dealsOnly'],
    });
  }

  // 11–12. Sale preferences
  if (filters.possessionStatus) {
    chips.push({
      id: 'possessionStatus',
      label:
        filters.possessionStatus === 'READY_TO_MOVE'
          ? 'Ready to move'
          : 'Under construction',
      section: 'salePrefs',
      sheetTitle: 'Sale preferences',
      expandable: true,
      clearKeys: ['possessionStatus'],
    });
  }
  if (filters.maxMaintenance) {
    chips.push({
      id: 'maxMaintenance',
      label: `Maint. ≤ ₹${filters.maxMaintenance.toLocaleString('en-IN')}`,
      section: 'salePrefs',
      sheetTitle: 'Sale preferences',
      expandable: true,
      clearKeys: ['maxMaintenance'],
    });
  }

  // 13. Amenities
  if (filters.amenities && filters.amenities.length > 0) {
    const label =
      filters.amenities.length === 1
        ? AMENITY_CHIP_LABELS[filters.amenities[0]] || filters.amenities[0].replace(/_/g, ' ')
        : `Amenities (${filters.amenities.length})`;
    chips.push({
      id: 'amenities',
      label,
      section: 'amenities',
      sheetTitle: 'Amenities',
      expandable: true,
      clearKeys: ['amenities'],
    });
  }

  // 14–18. Property details
  if (filters.minAreaSqft || filters.maxAreaSqft) {
    let label = 'Area';
    if (filters.minAreaSqft && filters.maxAreaSqft) {
      label = `${formatSqftCompact(filters.minAreaSqft)}–${formatSqftCompact(filters.maxAreaSqft)} sqft`;
    } else if (filters.minAreaSqft) {
      label = `${formatSqftCompact(filters.minAreaSqft)}+ sqft`;
    } else if (filters.maxAreaSqft) {
      label = `Up to ${formatSqftCompact(filters.maxAreaSqft)} sqft`;
    }
    chips.push({
      id: 'area',
      label,
      section: 'details',
      sheetTitle: 'Property details',
      expandable: true,
      clearKeys: ['minAreaSqft', 'maxAreaSqft'],
    });
  }
  if (filters.facing && filters.facing.length > 0) {
    chips.push({
      id: 'facing',
      label:
        filters.facing.length === 1
          ? `${filters.facing[0]} facing`
          : `Facing (${filters.facing.length})`,
      section: 'details',
      sheetTitle: 'Property details',
      expandable: true,
      clearKeys: ['facing'],
    });
  }
  if (filters.minParking) {
    chips.push({
      id: 'minParking',
      label: `${filters.minParking}+ Parking`,
      section: 'details',
      sheetTitle: 'Property details',
      expandable: true,
      clearKeys: ['minParking'],
    });
  }
  if (filters.floorPreference) {
    const floorLabel =
      filters.floorPreference === 'SINGLE_STORY'
        ? 'Single story'
        : filters.floorPreference === 'MID_FLOOR'
          ? 'Mid floor'
          : 'High-rise';
    chips.push({
      id: 'floorPreference',
      label: floorLabel,
      section: 'details',
      sheetTitle: 'Property details',
      expandable: true,
      clearKeys: ['floorPreference'],
    });
  }
  if (filters.maxPropertyAgeYears) {
    chips.push({
      id: 'maxPropertyAgeYears',
      label: `≤ ${filters.maxPropertyAgeYears} yrs old`,
      section: 'details',
      sheetTitle: 'Property details',
      expandable: true,
      clearKeys: ['maxPropertyAgeYears'],
    });
  }

  // 19–25. Media, Trust & Freshness
  if (filters.hasVideoTour) {
    chips.push({
      id: 'hasVideoTour',
      label: 'Video tour',
      section: 'media',
      sheetTitle: 'Media & listing',
      expandable: false,
      clearKeys: ['hasVideoTour'],
    });
  }
  if (filters.has3DTour) {
    chips.push({
      id: 'has3DTour',
      label: '3D tour',
      section: 'media',
      sheetTitle: 'Media & listing',
      expandable: false,
      clearKeys: ['has3DTour'],
    });
  }
  if (filters.hasFloorPlan) {
    chips.push({
      id: 'hasFloorPlan',
      label: 'Floor plan',
      section: 'media',
      sheetTitle: 'Media & listing',
      expandable: false,
      clearKeys: ['hasFloorPlan'],
    });
  }
  if (filters.isVerified) {
    chips.push({
      id: 'isVerified',
      label: 'Verified',
      section: 'media',
      sheetTitle: 'Media & listing',
      expandable: false,
      clearKeys: ['isVerified'],
    });
  }
  if (filters.reraOnly) {
    chips.push({
      id: 'reraOnly',
      label: 'RERA Verified',
      section: 'salePrefs',
      sheetTitle: 'Sale preferences',
      expandable: false,
      clearKeys: ['reraOnly'],
    });
  }
  if (filters.zeroBrokerage) {
    chips.push({
      id: 'zeroBrokerage',
      label: 'Zero brokerage',
      section: mode === 'RENT' ? 'rentPrefs' : 'salePrefs',
      sheetTitle: mode === 'RENT' ? 'Rent preferences' : 'Sale preferences',
      expandable: false,
      clearKeys: ['zeroBrokerage'],
    });
  }
  if (filters.maxDaysListed) {
    chips.push({
      id: 'maxDaysListed',
      label: `Listed ≤ ${filters.maxDaysListed}d`,
      section: 'media',
      sheetTitle: 'Media & listing',
      expandable: true,
      clearKeys: ['maxDaysListed'],
    });
  }

  // 26. Keyword
  if (filters.keyword && filters.keyword.trim()) {
    chips.push({
      id: 'keyword',
      label: `“${filters.keyword.trim()}”`,
      section: 'keyword',
      sheetTitle: 'Keywords',
      expandable: true,
      clearKeys: ['keyword'],
    });
  }

  return chips;
}

/**
 * Clears specific keys from a filter object while preserving `list_type` and all other criteria.
 */
export function clearFilterKeys(
  filters: MobileFilterState,
  keys: Array<keyof MobileFilterState>
): MobileFilterState {
  const next: MobileFilterState = { ...filters };
  for (const key of keys) {
    if (key === 'list_type') continue;
    next[key] = undefined;
  }
  return next;
}

/**
 * Clears only the filter keys belonging to a specific quick-edit sheet section.
 */
export function clearQuickFilterSection(
  filters: MobileFilterState,
  section: QuickFilterSectionId
): MobileFilterState {
  return clearFilterKeys(filters, QUICK_FILTER_SECTION_KEYS[section]);
}

/**
 * Returns true if any filter criterion within a quick-edit section is currently active.
 */
export function hasActiveFiltersInSection(
  filters: MobileFilterState | undefined,
  section: QuickFilterSectionId
): boolean {
  if (!filters) return false;
  for (const key of QUICK_FILTER_SECTION_KEYS[section]) {
    const val = filters[key];
    if (Array.isArray(val)) {
      if (val.length > 0) return true;
    } else if (typeof val === 'string') {
      if (val.trim().length > 0) return true;
    } else if (val !== undefined && val !== null && val !== false) {
      return true;
    }
  }
  return false;
}

/**
 * Generates a concise, filter-aware default name for a saved search (≤ 44 chars).
 */
export function generateSmartSearchName(
  filters: MobileFilterState | undefined,
  regionName?: string,
  searchQuery?: string,
  hasPolygon?: boolean
): string {
  const mode: FilterListingMode = filters?.list_type || 'RENT';

  // Build concise location stem
  let loc = (regionName || searchQuery || '').trim();
  loc = loc
    .replace(/\b(luxury\s+homes?|properties|for\s+rent|for\s+sale)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (loc) {
    loc = loc
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  const descriptorParts: string[] = [];

  if (filters?.bedroomValues && filters.bedroomValues.length > 0) {
    const sorted = [...filters.bedroomValues].sort((a, b) => a - b);
    const bhkStr =
      sorted.length === 1
        ? sorted[0] === 0
          ? 'Studio'
          : sorted[0] >= 5
            ? '5+ BHK'
            : `${sorted[0]} BHK`
        : `${sorted.map((b) => (b === 0 ? 'Studio' : b >= 5 ? '5+' : String(b))).join('–')} BHK`;
    descriptorParts.push(bhkStr);
  } else if (filters?.bedrooms) {
    descriptorParts.push(`${filters.bedrooms}+ BHK`);
  }

  if (filters?.furnishing?.length === 1) {
    descriptorParts.push(
      filters.furnishing[0] === 'FURNISHED'
        ? 'Furnished'
        : filters.furnishing[0] === 'SEMI_FURNISHED'
          ? 'Semi-Furnished'
          : 'Unfurnished'
    );
  }

  const propTypes = filters?.propTypes?.length
    ? filters.propTypes
    : filters?.prop_type
      ? [filters.prop_type]
      : [];
  if (propTypes.length === 1) {
    descriptorParts.push(PROP_TYPE_LABELS[propTypes[0]] || propTypes[0]);
  } else if (propTypes.length > 1) {
    descriptorParts.push(mode === 'RENT' ? 'Rentals' : 'Homes');
  }

  if (descriptorParts.length === 0) {
    descriptorParts.push(mode === 'RENT' ? 'Rentals' : 'Homes');
  } else if (propTypes.length === 0 && mode === 'RENT') {
    descriptorParts.push('Rentals');
  }

  // Optional crisp price suffix when no location or short headline
  let priceTag = '';
  if (filters?.maxPrice && !filters?.minPrice) {
    priceTag = `under ${formatFilterPriceChip(filters.maxPrice, mode, 'max')}`;
  } else if (filters?.minPrice && !filters?.maxPrice) {
    priceTag = `${formatFilterPriceChip(filters.minPrice, mode, 'min')}+`;
  } else if (filters?.minPrice && filters?.maxPrice) {
    priceTag = `${formatFilterPriceChip(filters.minPrice, mode, 'min')}–${formatFilterPriceChip(filters.maxPrice, mode, 'max')}`;
  }

  const coreDesc = descriptorParts.join(' ');
  let fullTitle = '';
  if (hasPolygon) {
    const areaTitle = loc ? `${loc} Zone` : 'Custom Area';
    fullTitle = descriptorParts.length > 0 ? `${coreDesc} · ${areaTitle}` : areaTitle;
  } else if (loc) {
    fullTitle = `${coreDesc} · ${loc}`;
  } else if (priceTag) {
    fullTitle = `${coreDesc} ${priceTag}`;
  } else {
    fullTitle = coreDesc;
  }

  if (priceTag && loc && fullTitle.length + priceTag.length + 1 <= 44) {
    fullTitle = `${fullTitle} ${priceTag}`;
  }

  const trimmed = fullTitle.trim();
  if (!trimmed) return 'Saved Search';
  return trimmed.length > 44 ? `${trimmed.slice(0, 43).trim()}…` : trimmed;
}

function normalizePolygonForFingerprint(polygon: any): Array<[number, number]> | null {
  if (!Array.isArray(polygon) || polygon.length < 3) return null;
  const pts: Array<[number, number]> = [];
  for (const pt of polygon) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const lat = Number(pt[1]);
      const lng = Number(pt[0]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pts.push([Number(lat.toFixed(3)), Number(lng.toFixed(3))]);
      }
    } else if (pt && typeof pt === 'object') {
      const lat = Number(pt.latitude ?? pt.lat);
      const lng = Number(pt.longitude ?? pt.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        pts.push([Number(lat.toFixed(3)), Number(lng.toFixed(3))]);
      }
    }
  }
  return pts.length >= 3 ? pts : null;
}

/**
 * Produces a deterministic fingerprint string for comparing whether two saved searches
 * represent the exact same query, filter criteria, and boundary polygon.
 */
export function buildSavedSearchFingerprint(
  query?: string | null,
  filters?: Record<string, any> | null,
  polygon?: any
): string {
  const normQuery = String(query || '').trim().toLowerCase();
  const raw = filters || {};
  const cleanFilters: Record<string, any> = {};

  const canonicalMode = String(raw.list_type || raw.listType || 'RENT').toUpperCase();
  cleanFilters.list_type = canonicalMode === 'SALE' ? 'SALE' : 'RENT';

  const keys = Object.keys(raw).sort();
  for (const k of keys) {
    if (k === 'list_type' || k === 'listType') continue;
    const val = raw[k];
    if (val === undefined || val === null || val === false || val === '') continue;
    if (Array.isArray(val)) {
      if (val.length === 0) continue;
      cleanFilters[k] = [...val].sort((a, b) => String(a).localeCompare(String(b)));
    } else {
      cleanFilters[k] = val;
    }
  }

  return JSON.stringify({
    q: normQuery,
    f: cleanFilters,
    p: normalizePolygonForFingerprint(polygon),
  });
}
