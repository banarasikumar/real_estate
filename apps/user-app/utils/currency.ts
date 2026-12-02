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
