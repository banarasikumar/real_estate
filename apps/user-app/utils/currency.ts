/**
 * Indian Rupee (INR) formatting and monthly payment estimation utilities
 * adhering to Zillow-style full precision with en-IN grouping and compact
 * Cr/L notation for tight pills and charts.
 */

export interface MonthlyEstimateOptions {
  downPaymentPercent?: number;
  annualInterestRate?: number;
  tenureYears?: number;
  hoaMonthly?: number;
  annualTaxRate?: number;
  annualInsurance?: number;
  bedrooms?: number;
  parkingSpaces?: number;
}

/**
 * Zillow-style full precision with Indian digit grouping (e.g. ₹3,20,00,000 or ₹1,85,000/mo).
 */
export function formatINRFull(price?: number | null, listType?: string): string {
  if (price === undefined || price === null || Number.isNaN(price) || price <= 0) {
    return '₹--';
  }
  const suffix = listType === 'RENT' ? '/mo' : '';
  return `₹${Math.round(price).toLocaleString('en-IN')}${suffix}`;
}

/**
 * Compact Indian luxury notation for tight sticky pills, donut centers, and badges
 * (e.g. ₹3.2 Cr, ₹38.5 Cr, ₹1.85 L/mo, ₹85k/mo).
 */
export function formatINRCompact(price?: number | null, listType?: string): string {
  if (price === undefined || price === null || Number.isNaN(price) || price <= 0) {
    return '₹--';
  }
  const suffix = listType === 'RENT' ? '/mo' : '';

  if (price >= 10000000) {
    const cr = price / 10000000;
    const formatted = Number(cr.toFixed(2)).toString();
    return `₹${formatted} Cr${suffix}`;
  }
  if (price >= 100000) {
    const l = price / 100000;
    const formatted = Number(l.toFixed(2)).toString();
    return `₹${formatted} L${suffix}`;
  }
  if (price >= 1000) {
    return `₹${Math.round(price / 1000)}k${suffix}`;
  }
  return `₹${Math.round(price).toLocaleString('en-IN')}${suffix}`;
}

/**
 * Rate per square foot formatted in Indian grouping (e.g. ₹17,297/sq.ft. or ₹98/sq.ft./mo).
 */
export function formatINRPerSqft(
  price?: number | null,
  areaSqft?: number | null,
  listType?: string
): string | null {
  if (!price || !areaSqft || price <= 0 || areaSqft <= 0) {
    return null;
  }
  const rate = Math.round(price / areaSqft);
  const suffix = listType === 'RENT' ? '/sq.ft./mo' : '/sq.ft.';
  return `₹${rate.toLocaleString('en-IN')}${suffix}`;
}

/**
 * Shared monthly EMI / rental cost estimator so the Property Details overview
 * "Est. ₹.../mo" link and InteractiveMortgageCalculator stay 100% consistent.
 */
export function estimateMonthlyPayment(
  price: number,
  listType?: string,
  options: MonthlyEstimateOptions = {}
): number {
  const safePrice = Math.max(0, price || 0);
  if (safePrice === 0) return 0;

  if (listType === 'RENT') {
    const beds = options.bedrooms ?? 2;
    const utilities = Math.round(4000 + beds * 1000);
    const insurance = 1000;
    const parking = (options.parkingSpaces ?? 0) > 0 ? 5000 : 0;
    return Math.round(safePrice + utilities + insurance + parking);
  }

  const downPct = options.downPaymentPercent ?? 20;
  const annualRate = options.annualInterestRate ?? 8.5;
  const tenureYears = options.tenureYears ?? 20;

  const downPayment = Math.round(safePrice * (downPct / 100));
  const principal = Math.max(0, safePrice - downPayment);
  const months = Math.max(1, tenureYears * 12);
  const monthlyRate = annualRate / 100 / 12;

  let monthlyPI = 0;
  if (principal > 0) {
    if (monthlyRate > 0) {
      const factor = Math.pow(1 + monthlyRate, months);
      monthlyPI = (principal * (monthlyRate * factor)) / (factor - 1);
    } else {
      monthlyPI = principal / months;
    }
  }

  const taxRate = options.annualTaxRate ?? 0.004;
  const monthlyTax = Math.round((safePrice * taxRate) / 12);

  const annualIns = options.annualInsurance ?? Math.round(safePrice * 0.001);
  const monthlyIns = Math.round(annualIns / 12);

  const monthlyMaintenance =
    options.hoaMonthly ?? Math.min(45000, Math.max(6000, Math.round(safePrice * 0.00035)));

  return Math.round(monthlyPI + monthlyTax + monthlyIns + monthlyMaintenance);
}

// ---------------------------------------------------------------------------
// NRI Display Currency Conversion & Indian State Stamp Duty Estimator
// ---------------------------------------------------------------------------

export type DisplayCurrency = 'INR' | 'USD' | 'AED';

export const DISPLAY_CURRENCY_OPTIONS: readonly {
  code: DisplayCurrency;
  symbol: string;
  label: string;
}[] = [
  { code: 'INR', symbol: '₹', label: '₹ INR' },
  { code: 'USD', symbol: '$', label: 'US$' },
  { code: 'AED', symbol: 'AED ', label: 'AED' },
];

export const INR_PER_UNIT: Record<DisplayCurrency, number> = {
  INR: 1,
  USD: 84.5,
  AED: 23.0,
};

/**
 * Formats an INR base price into INR, USD, or AED for NRI comparison pills
 * while keeping INR as the exact primary system of record.
 */
export function formatPriceInCurrency(
  priceINR?: number | null,
  currency: DisplayCurrency = 'INR',
  listType?: string,
  compact: boolean = false
): string {
  if (currency === 'INR') {
    return compact ? formatINRCompact(priceINR, listType) : formatINRFull(priceINR, listType);
  }
  if (priceINR === undefined || priceINR === null || Number.isNaN(priceINR) || priceINR <= 0) {
    return '--';
  }
  const suffix = listType === 'RENT' ? '/mo' : '';
  const converted = priceINR / INR_PER_UNIT[currency];
  const prefix = currency === 'USD' ? 'US$' : 'AED ';

  if (compact) {
    if (converted >= 1_000_000) {
      return `${prefix}${Number((converted / 1_000_000).toFixed(2))}M${suffix}`;
    }
    if (converted >= 1_000) {
      return `${prefix}${Math.round(converted / 1_000)}K${suffix}`;
    }
  }
  return `${prefix}${Math.round(converted).toLocaleString('en-US')}${suffix}`;
}

export function formatPerSqftInCurrency(
  priceINR?: number | null,
  areaSqft?: number | null,
  currency: DisplayCurrency = 'INR',
  listType?: string
): string | null {
  if (currency === 'INR') {
    return formatINRPerSqft(priceINR, areaSqft, listType);
  }
  if (!priceINR || !areaSqft || priceINR <= 0 || areaSqft <= 0) {
    return null;
  }
  const convertedRate = priceINR / areaSqft / INR_PER_UNIT[currency];
  const prefix = currency === 'USD' ? 'US$' : 'AED ';
  const suffix = listType === 'RENT' ? '/sq.ft./mo' : '/sq.ft.';
  return `${prefix}${Math.round(convertedRate).toLocaleString('en-US')}${suffix}`;
}

export interface IndianClosingCostEstimate {
  stateLabel: string;
  stampDutyRatePct: number;
  stampDutyAmount: number;
  registrationRatePct: number;
  registrationFee: number;
  legalAndGstNote: string;
  totalClosingCost: number;
  totalAllInCost: number;
}

/**
 * Estimates Indian state Stamp Duty & Registration charges by city/state,
 * including female-buyer rebate rules where applicable.
 */
export function estimateIndianClosingCosts(
  priceINR: number,
  stateOrCity?: string,
  isFemaleBuyer: boolean = false
): IndianClosingCostEstimate {
  const safePrice = Math.max(0, priceINR || 0);
  const loc = (stateOrCity || '').toLowerCase();

  let stateLabel = 'India Standard';
  let stampDutyRatePct = 5.0;
  let registrationRatePct = 1.0;
  let registrationCap: number | null = null;

  if (loc.includes('mumbai') || loc.includes('maharashtra') || loc.includes('pune')) {
    stateLabel = 'Maharashtra';
    stampDutyRatePct = isFemaleBuyer ? 5.0 : 6.0;
    registrationRatePct = 1.0;
    registrationCap = 30000;
  } else if (loc.includes('bangalore') || loc.includes('bengaluru') || loc.includes('karnataka')) {
    stateLabel = 'Karnataka';
    stampDutyRatePct = 5.0;
    registrationRatePct = 1.0;
  } else if (loc.includes('delhi') || loc.includes('ncr') || loc.includes('gurgaon') || loc.includes('gurugram')) {
    stateLabel = 'Delhi NCR';
    stampDutyRatePct = isFemaleBuyer ? 4.0 : 6.0;
    registrationRatePct = 1.0;
  } else if (loc.includes('goa')) {
    stateLabel = 'Goa';
    stampDutyRatePct = 4.5;
    registrationRatePct = 3.0;
  } else if (loc.includes('ranchi') || loc.includes('jharkhand')) {
    stateLabel = 'Jharkhand';
    stampDutyRatePct = 4.0;
    registrationRatePct = 3.0;
  }

  const stampDutyAmount = Math.round(safePrice * (stampDutyRatePct / 100));
  const rawReg = Math.round(safePrice * (registrationRatePct / 100));
  const registrationFee = registrationCap !== null ? Math.min(rawReg, registrationCap) : rawReg;
  const totalClosingCost = stampDutyAmount + registrationFee;

  return {
    stateLabel,
    stampDutyRatePct,
    stampDutyAmount,
    registrationRatePct,
    registrationFee,
    legalAndGstNote:
      registrationCap !== null
        ? `Includes ₹${registrationCap.toLocaleString('en-IN')} state registration cap (Resale GST exempt)`
        : 'Resale ready-to-move properties are GST exempt (under-construction 5% GST)',
    totalClosingCost,
    totalAllInCost: safePrice + totalClosingCost,
  };
}
