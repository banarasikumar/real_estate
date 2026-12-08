/**
 * Shared currency, NRI multi-currency, and Indian stamp duty formatting utilities
 */

export type DisplayCurrency = "INR" | "USD" | "AED";

export function parsePriceNumber(price?: number | string | null): number {
  if (typeof price === "number") {
    return Number.isFinite(price) && price > 0 ? price : 0;
  }
  if (typeof price === "string") {
    const lower = price.toLowerCase().trim();
    if (!lower) return 0;
    const matchCr = lower.match(/([0-9]+(?:\.[0-9]+)?)\s*cr/);
    if (matchCr) return Math.round(parseFloat(matchCr[1]) * 10000000);
    const matchLac = lower.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:lac|lakh|l\b)/);
    if (matchLac) return Math.round(parseFloat(matchLac[1]) * 100000);
    const matchK = lower.match(/([0-9]+(?:\.[0-9]+)?)\s*k\b/);
    if (matchK) return Math.round(parseFloat(matchK[1]) * 1000);
    const num = parseFloat(price.replace(/[^0-9.]/g, ""));
    return !isNaN(num) && num > 0 ? Math.round(num) : 0;
  }
  return 0;
}

export function formatPricePill(price: number | string): string {
  if (typeof price === "string") {
    if (price.startsWith("₹")) return price;
    const num = parsePriceNumber(price);
    if (num <= 0) return price;
    price = num;
  }
  if (typeof price === "number") {
    if (price >= 10000000) {
      const cr = price / 10000000;
      return `₹${cr % 1 === 0 ? cr : cr.toFixed(cr < 10 ? 2 : 1)} Cr`;
    }
    if (price >= 100000) {
      const lac = price / 100000;
      return `₹${lac % 1 === 0 ? lac : lac.toFixed(lac < 10 ? 1 : 0)} L`;
    }
    if (price >= 1000) {
      return `₹${(price / 1000).toFixed(0)}k`;
    }
    return `₹${price.toLocaleString("en-IN")}`;
  }
  return "₹0";
}

export function formatPriceLabel(price?: number): string {
  if (!price || price <= 0) return "";
  if (price >= 10000000) {
    const cr = price / 10000000;
    return `₹${cr % 1 === 0 ? cr : cr.toFixed(cr < 10 ? 1 : 0)} Cr`;
  }
  if (price >= 100000) {
    const lac = price / 100000;
    return `₹${lac % 1 === 0 ? lac : lac.toFixed(0)} L`;
  }
  if (price >= 1000) {
    return `₹${(price / 1000).toFixed(0)}k`;
  }
  return `₹${price.toLocaleString("en-IN")}`;
}

export function formatINRFull(amountINR: number): string {
  return `₹${Math.round(amountINR).toLocaleString("en-IN")}`;
}

const FX_RATES: Record<DisplayCurrency, number> = {
  INR: 1,
  USD: 1 / 84.5,
  AED: 3.6725 / 84.5,
};

export function formatPriceInCurrency(
  amountINR: number,
  currency: DisplayCurrency = "INR",
  isRent: boolean = false
): string {
  const safeAmount = Math.max(0, amountINR);
  const suffix = isRent ? "/mo" : "";

  if (currency === "INR") {
    if (safeAmount >= 10000000) {
      const cr = safeAmount / 10000000;
      return `₹${cr % 1 === 0 ? cr : cr.toFixed(2)} Cr${suffix}`;
    }
    if (safeAmount >= 100000) {
      const lac = safeAmount / 100000;
      return `₹${lac % 1 === 0 ? lac : lac.toFixed(1)} L${suffix}`;
    }
    return `₹${Math.round(safeAmount).toLocaleString("en-IN")}${suffix}`;
  }

  const converted = safeAmount * FX_RATES[currency];
  const symbol = currency === "USD" ? "US$" : "AED ";

  if (converted >= 1000000) {
    return `${symbol}${(converted / 1000000).toFixed(2)}M${suffix}`;
  }
  if (converted >= 1000 && !isRent) {
    return `${symbol}${Math.round(converted).toLocaleString("en-US")}${suffix}`;
  }
  return `${symbol}${Math.round(converted).toLocaleString("en-US")}${suffix}`;
}

export function formatPerSqftInCurrency(
  amountINR: number,
  sqft: number,
  currency: DisplayCurrency = "INR"
): string {
  if (!amountINR || !sqft || sqft <= 0) return "";
  const inrPerSqft = amountINR / sqft;
  if (currency === "INR") {
    return `₹${Math.round(inrPerSqft).toLocaleString("en-IN")}/sq.ft.`;
  }
  const converted = Math.round(inrPerSqft * FX_RATES[currency]);
  const symbol = currency === "USD" ? "US$" : "AED ";
  return `${symbol}${converted.toLocaleString("en-US")}/sq.ft.`;
}

export interface IndianStateStampDutySpec {
  code: string;
  name: string;
  maleRate: number;
  femaleRate: number;
  regRate: number;
  regCapINR?: number;
}

export const INDIAN_STAMP_DUTY_STATES: IndianStateStampDutySpec[] = [
  { code: "MH", name: "Maharashtra (Mumbai / Pune)", maleRate: 6.0, femaleRate: 5.0, regRate: 1.0, regCapINR: 30000 },
  { code: "KA", name: "Karnataka (Bengaluru)", maleRate: 5.6, femaleRate: 5.6, regRate: 1.0 },
  { code: "DL", name: "Delhi NCR", maleRate: 6.0, femaleRate: 4.0, regRate: 1.0 },
  { code: "HR", name: "Haryana (Gurugram)", maleRate: 7.0, femaleRate: 5.0, regRate: 1.0 },
  { code: "UP", name: "Uttar Pradesh (Noida)", maleRate: 7.0, femaleRate: 6.0, regRate: 1.0 },
  { code: "TS", name: "Telangana (Hyderabad)", maleRate: 5.5, femaleRate: 5.5, regRate: 0.5 },
  { code: "TN", name: "Tamil Nadu (Chennai)", maleRate: 7.0, femaleRate: 7.0, regRate: 4.0 },
  { code: "GJ", name: "Gujarat (Ahmedabad / Surat)", maleRate: 4.9, femaleRate: 4.9, regRate: 1.0 },
];

export function estimateIndianClosingCosts(
  priceINR: number,
  stateCode: string,
  isFemaleBuyer: boolean
) {
  const state =
    INDIAN_STAMP_DUTY_STATES.find((s) => s.code === stateCode) ||
    INDIAN_STAMP_DUTY_STATES[0];
  const effectiveStampRate = isFemaleBuyer ? state.femaleRate : state.maleRate;
  const maleStampDuty = Math.round((priceINR * state.maleRate) / 100);
  const stampDuty = Math.round((priceINR * effectiveStampRate) / 100);
  const femaleRebateSavings = Math.max(0, maleStampDuty - stampDuty);
  const rawReg = Math.round((priceINR * state.regRate) / 100);
  const registrationFee = state.regCapINR ? Math.min(rawReg, state.regCapINR) : rawReg;
  const totalClosingCosts = stampDuty + registrationFee;
  const brokerageSavings = Math.round(priceINR * 0.01); // 1% standard buyer brokerage waived

  return {
    state,
    stampDuty,
    registrationFee,
    femaleRebateSavings,
    totalClosingCosts,
    effectiveStampRate,
    brokerageSavings,
  };
}
