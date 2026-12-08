'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Minus,
  Plus,
  ShieldCheck,
  Zap,
  Droplets,
  Wifi,
  Sparkles,
  Layers,
  RotateCcw,
  Landmark,
  Check,
} from 'lucide-react';
import {
  DisplayCurrency,
  INDIAN_STAMP_DUTY_STATES,
  estimateIndianClosingCosts,
  formatPriceInCurrency,
} from '../../utils/formatters';
import { useWebTheme } from '../WebThemeProvider';

export interface InteractiveMortgageCalculatorProps {
  price?: number | string;
  listingType?: 'SALE' | 'RENT';
  propertyTaxRate?: number;
  hoaMonthly?: number;
  displayCurrency?: DisplayCurrency;
}

type LoanTermType = '30_YEAR' | '15_YEAR' | '5_1_ARM';

interface SliceData {
  id: string;
  label: string;
  amount: number;
  color: string;
  percentage: number;
}

export function getDefaultPriceAndSymbol(
  price?: number | string,
  isRent: boolean = false
): { amount: number; symbol: string } {
  const defaultPrice = isRent ? 150000 : 35000000;
  if (typeof price === 'number' && !isNaN(price)) {
    return { amount: price > 0 ? price : defaultPrice, symbol: '₹' };
  }
  if (typeof price === 'string') {
    const lower = price.toLowerCase().trim();
    if (lower.includes('cr')) {
      const match = lower.match(/([0-9.]+)\s*cr/);
      if (match) return { amount: parseFloat(match[1]) * 10000000, symbol: '₹' };
    }
    if (lower.includes('lac') || lower.includes('lakh')) {
      const match = lower.match(/([0-9.]+)\s*(?:lac|lakh)/);
      if (match) return { amount: parseFloat(match[1]) * 100000, symbol: '₹' };
    }
    if (lower.includes('k')) {
      const match = lower.match(/([0-9.]+)\s*k/);
      if (match) return { amount: parseFloat(match[1]) * 1000, symbol: '₹' };
    }
    const cleanNum = parseFloat(price.replace(/[^0-9.]/g, ''));
    if (!isNaN(cleanNum) && cleanNum > 0) {
      return { amount: cleanNum, symbol: '₹' };
    }
  }
  return { amount: defaultPrice, symbol: '₹' };
}

export const parsePriceProp = getDefaultPriceAndSymbol;

function formatAmount(amountINR: number, currency: DisplayCurrency = 'INR'): string {
  if (currency === 'INR') {
    return `₹${Math.round(amountINR).toLocaleString('en-IN')}`;
  }
  return formatPriceInCurrency(amountINR, currency);
}

export default function InteractiveMortgageCalculator({
  price,
  listingType = 'SALE',
  propertyTaxRate: initialPropTaxRate = 1.2,
  hoaMonthly: initialHoa = 5000,
  displayCurrency = 'INR',
}: InteractiveMortgageCalculatorProps) {
  const { isDark } = useWebTheme();

  const parsedPriceData = useMemo(() => {
    return getDefaultPriceAndSymbol(price, listingType === 'RENT');
  }, [price, listingType]);

  const currencySymbol = parsedPriceData.symbol;

  const [activeMode, setActiveMode] = useState<'SALE' | 'RENT'>(
    listingType === 'RENT' ? 'RENT' : 'SALE'
  );

  useEffect(() => {
    if (listingType) {
      setActiveMode(listingType === 'RENT' ? 'RENT' : 'SALE');
    }
  }, [listingType]);

  // SALE STATE
  const [homePrice, setHomePrice] = useState<number>(
    listingType === 'RENT' ? 35000000 : parsedPriceData.amount
  );
  const [downPaymentPercent, setDownPaymentPercent] = useState<number>(20);
  const [interestRate, setInterestRate] = useState<number>(8.5);
  const [loanTerm, setLoanTerm] = useState<LoanTermType>('30_YEAR');
  const [taxRate, setTaxRate] = useState<number>(initialPropTaxRate || 1.2);
  const [homeInsuranceMonthly, setHomeInsuranceMonthly] = useState<number>(2500);
  const [hoaMonthly, setHoaMonthly] = useState<number>(initialHoa ?? 5000);

  // INDIAN STATE STAMP DUTY STATE
  const [selectedStateCode, setSelectedStateCode] = useState<string>('MH');
  const [isFemaleBuyer, setIsFemaleBuyer] = useState<boolean>(true);

  useEffect(() => {
    if (activeMode === 'SALE' && parsedPriceData.amount > 0) {
      setHomePrice(parsedPriceData.amount);
    }
  }, [parsedPriceData.amount, activeMode]);

  // RENT STATE
  const [baseRent, setBaseRent] = useState<number>(
    listingType === 'RENT' ? parsedPriceData.amount : 150000
  );
  const [utilitiesElectric, setUtilitiesElectric] = useState<number>(4500);
  const [utilitiesWater, setUtilitiesWater] = useState<number>(1500);
  const [utilitiesFiber, setUtilitiesFiber] = useState<number>(1200);
  const [rentersInsuranceMonthly, setRentersInsuranceMonthly] = useState<number>(1000);
  const [securityDepositMonths, setSecurityDepositMonths] = useState<number>(2);
  const [applicationFee, setApplicationFee] = useState<number>(5000);

  useEffect(() => {
    if (activeMode === 'RENT' && parsedPriceData.amount > 0) {
      setBaseRent(parsedPriceData.amount);
    }
  }, [parsedPriceData.amount, activeMode]);

  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const handleReset = () => {
    if (activeMode === 'SALE') {
      setHomePrice(parsedPriceData.amount || 35000000);
      setDownPaymentPercent(20);
      setInterestRate(8.5);
      setLoanTerm('30_YEAR');
      setTaxRate(initialPropTaxRate || 1.2);
      setHomeInsuranceMonthly(2500);
      setHoaMonthly(initialHoa ?? 5000);
      setSelectedStateCode('MH');
      setIsFemaleBuyer(true);
    } else {
      setBaseRent(parsedPriceData.amount || 150000);
      setUtilitiesElectric(4500);
      setUtilitiesWater(1500);
      setUtilitiesFiber(1200);
      setRentersInsuranceMonthly(1000);
      setSecurityDepositMonths(2);
      setApplicationFee(5000);
    }
  };

  const saleCalculations = useMemo(() => {
    const downPaymentAmount = Math.round(homePrice * (downPaymentPercent / 100));
    const principalLoan = Math.max(0, homePrice - downPaymentAmount);

    let years = 30;
    let effectiveRate = interestRate;
    if (loanTerm === '15_YEAR') {
      years = 15;
      effectiveRate = Math.max(1, interestRate - 0.5);
    } else if (loanTerm === '5_1_ARM') {
      years = 30;
      effectiveRate = Math.max(1, interestRate - 0.75);
    }

    const n = years * 12;
    const r = effectiveRate / 100 / 12;
    let monthlyPrincipalAndInterest = 0;
    if (principalLoan > 0 && n > 0) {
      if (r === 0) {
        monthlyPrincipalAndInterest = principalLoan / n;
      } else {
        const factor = Math.pow(1 + r, n);
        monthlyPrincipalAndInterest = principalLoan * ((r * factor) / (factor - 1));
      }
    }

    const monthlyTaxes = (homePrice * (taxRate / 100)) / 12;
    const totalMonthlyPayment =
      monthlyPrincipalAndInterest + monthlyTaxes + homeInsuranceMonthly + hoaMonthly;

    const totalLoanCost = monthlyPrincipalAndInterest * n;
    const totalInterestPaid = Math.max(0, totalLoanCost - principalLoan);

    return {
      downPaymentAmount,
      principalLoan,
      monthlyPrincipalAndInterest,
      monthlyTaxes,
      monthlyInsurance: homeInsuranceMonthly,
      monthlyHoaFee: hoaMonthly,
      totalMonthlyPayment,
      totalInterestPaid,
      totalLoanCost,
    };
  }, [homePrice, downPaymentPercent, interestRate, loanTerm, taxRate, homeInsuranceMonthly, hoaMonthly]);

  const closingCosts = useMemo(
    () => estimateIndianClosingCosts(homePrice, selectedStateCode, isFemaleBuyer),
    [homePrice, selectedStateCode, isFemaleBuyer]
  );

  const rentCalculations = useMemo(() => {
    const totalUtilities = utilitiesElectric + utilitiesWater + utilitiesFiber;
    const totalMonthlyRentCost = baseRent + totalUtilities + rentersInsuranceMonthly;
    const securityDeposit = baseRent * securityDepositMonths;
    const totalMoveInCost = baseRent + securityDeposit + applicationFee + rentersInsuranceMonthly;
    return {
      baseRent,
      totalUtilities,
      rentersInsuranceMonthly,
      totalMonthlyRentCost,
      securityDeposit,
      totalMoveInCost,
    };
  }, [
    baseRent,
    utilitiesElectric,
    utilitiesWater,
    utilitiesFiber,
    rentersInsuranceMonthly,
    securityDepositMonths,
    applicationFee,
  ]);

  // Monochrome Imperial Emerald + Champagne Bronze tonal slices
  const palette = useMemo(
    () => ({
      s1: isDark ? '#2EC4A0' : '#084235',
      s2: isDark ? '#179B7C' : '#0D5C4B',
      s3: isDark ? '#0F766E' : '#1E7D68',
      s4: isDark ? '#D6B074' : '#855D2B',
      track: isDark ? '#2E2B27' : '#E7E5E0',
    }),
    [isDark]
  );

  const slices: SliceData[] = useMemo(() => {
    if (activeMode === 'SALE') {
      const total = saleCalculations.totalMonthlyPayment;
      return [
        { id: 'pi', label: 'Principal & Interest', amount: saleCalculations.monthlyPrincipalAndInterest, color: palette.s1 },
        { id: 'taxes', label: 'Property Taxes', amount: saleCalculations.monthlyTaxes, color: palette.s2 },
        { id: 'insurance', label: 'Home Insurance', amount: saleCalculations.monthlyInsurance, color: palette.s3 },
        { id: 'hoa', label: 'Society & Maint.', amount: saleCalculations.monthlyHoaFee, color: palette.s4 },
      ].map((item) => ({
        ...item,
        percentage: total > 0 ? (item.amount / total) * 100 : 0,
      }));
    } else {
      const total = rentCalculations.totalMonthlyRentCost;
      return [
        { id: 'rent', label: 'Base Rent', amount: rentCalculations.baseRent, color: palette.s1 },
        { id: 'utilities', label: 'Monthly Utilities', amount: rentCalculations.totalUtilities, color: palette.s2 },
        { id: 'renters_insurance', label: "Renter's Insurance", amount: rentCalculations.rentersInsuranceMonthly, color: palette.s4 },
      ].map((item) => ({
        ...item,
        percentage: total > 0 ? (item.amount / total) * 100 : 0,
      }));
    }
  }, [activeMode, saleCalculations, rentCalculations, palette]);

  const totalMonthlyCost =
    activeMode === 'SALE'
      ? saleCalculations.totalMonthlyPayment
      : rentCalculations.totalMonthlyRentCost;

  const activeHoveredSliceData = useMemo(
    () => (hoveredSlice ? slices.find((s) => s.id === hoveredSlice) || null : null),
    [hoveredSlice, slices]
  );

  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  let accumulatedOffset = 0;

  return (
    <div className="w-full relative overflow-hidden rounded-3xl bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] shadow-card transition-all duration-300">
      <div className="relative p-6 sm:p-8 space-y-8">
        {/* Header & Mode Switcher */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-[#E7E5E0] dark:border-[#2E2B27]">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] border border-[#CBE5DC] dark:border-[#1F4B3F]">
                <Sparkles className="w-4 h-4" />
              </span>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F4F0]">
                Payment, EMI &amp; Stamp Duty
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#A8A29E] mt-1">
              {activeMode === 'SALE'
                ? 'Transparent EMI schedule, Indian state stamp duty, and zero-brokerage savings'
                : 'Complete monthly living costs and refundable move-in deposit estimate'}
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            <div className="inline-flex p-1 rounded-2xl bg-[#F4F2ED] dark:bg-[#22201D] border border-[#E7E5E0] dark:border-[#2E2B27] w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setActiveMode('SALE')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeMode === 'SALE'
                    ? 'bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] shadow-xs'
                    : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0]'
                }`}
              >
                Purchase EMI
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('RENT')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeMode === 'RENT'
                    ? 'bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] shadow-xs'
                    : 'text-[#57534E] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#F5F4F0]'
                }`}
              >
                Rental Cost
              </button>
            </div>
            <button
              type="button"
              onClick={handleReset}
              title="Reset calculator"
              className="p-2.5 rounded-xl bg-[#F4F2ED] dark:bg-[#22201D] hover:bg-[#E7E5E0] dark:hover:bg-[#2E2B27] text-[#57534E] dark:text-[#A8A29E] transition-all border border-[#E7E5E0] dark:border-[#2E2B27] hidden sm:flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT CONTROLS */}
          <div className="lg:col-span-7 space-y-5">
            {activeMode === 'SALE' ? (
              <div className="space-y-5">
                {/* 1. Home Price */}
                <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 sm:p-5 border border-[#E7E5E0] dark:border-[#2E2B27]">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Residence Price (INR)
                    </label>
                    <span className="text-xs font-medium text-[#0D5C4B] dark:text-[#2EC4A0] tabular-nums">
                      {formatPriceInCurrency(homePrice, displayCurrency)}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-xl font-bold text-[#78716C] dark:text-[#A8A29E]">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      value={homePrice ? Math.round(homePrice).toLocaleString('en-IN') : ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value.replace(/[^0-9]/g, ''));
                        setHomePrice(isNaN(val) ? 0 : val);
                      }}
                      className="w-full pl-9 pr-4 py-3 bg-white dark:bg-[#181614] rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0] focus:outline-none focus:ring-2 focus:ring-[#0D5C4B]/20 dark:focus:ring-[#2EC4A0]/20 focus:border-[#0D5C4B] dark:focus:border-[#2EC4A0] tabular-nums"
                    />
                  </div>
                </div>

                {/* 2. Down Payment */}
                <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 sm:p-5 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-3">
                  <div className="flex justify-between items-baseline">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Down Payment
                    </label>
                    <div className="text-right">
                      <span className="text-lg font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(saleCalculations.downPaymentAmount, displayCurrency)}
                      </span>
                      <span className="ml-1.5 text-xs font-bold px-2 py-0.5 rounded-full bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0]">
                        {downPaymentPercent}%
                      </span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={downPaymentPercent}
                    onChange={(e) => setDownPaymentPercent(Number(e.target.value))}
                    className="w-full h-2 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    {[10, 15, 20, 25, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDownPaymentPercent(pct)}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          downPaymentPercent === pct
                            ? 'bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C]'
                            : 'bg-white dark:bg-[#181614] text-[#57534E] dark:text-[#A8A29E] border border-[#E7E5E0] dark:border-[#2E2B27]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[11px] text-[#78716C] dark:text-[#A8A29E]">
                    <span>Loan Principal:</span>
                    <span className="font-semibold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                      {formatAmount(saleCalculations.principalLoan, displayCurrency)} ({100 - downPaymentPercent}% LTV)
                    </span>
                  </div>
                </div>

                {/* 3. Interest Rate & Loan Term */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                        Interest Rate
                      </label>
                      <div className="flex items-center gap-1 bg-white dark:bg-[#181614] p-1 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27]">
                        <button
                          type="button"
                          onClick={() => setInterestRate((p) => Math.max(6.0, +(p - 0.1).toFixed(2)))}
                          aria-label="Decrease rate"
                          className="w-6 h-6 rounded-lg bg-[#F4F2ED] dark:bg-[#22201D] flex items-center justify-center text-[#1C1917] dark:text-[#F5F4F0] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-14 text-center font-bold text-xs text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                          {interestRate.toFixed(2)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setInterestRate((p) => Math.min(14.0, +(p + 0.1).toFixed(2)))}
                          aria-label="Increase rate"
                          className="w-6 h-6 rounded-lg bg-[#F4F2ED] dark:bg-[#22201D] flex items-center justify-center text-[#1C1917] dark:text-[#F5F4F0] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={6.0}
                      max={14.0}
                      step={0.1}
                      value={interestRate}
                      onChange={(e) => setInterestRate(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                    />
                  </div>

                  <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-2.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E] block">
                      Loan Tenure
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: '30_YEAR', label: '30 Yr' },
                        { id: '15_YEAR', label: '15 Yr' },
                        { id: '5_1_ARM', label: '5/1 Fix' },
                      ].map((term) => (
                        <button
                          key={term.id}
                          type="button"
                          onClick={() => setLoanTerm(term.id as LoanTermType)}
                          className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            loanTerm === term.id
                              ? 'bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] border-transparent'
                              : 'bg-white dark:bg-[#181614] text-[#57534E] dark:text-[#A8A29E] border-[#E7E5E0] dark:border-[#2E2B27]'
                          }`}
                        >
                          {term.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Taxes, Insurance & Society Maint. */}
                <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 sm:p-5 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#78716C] dark:text-[#A8A29E]" />
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Property Tax, Insurance &amp; Society Maintenance
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27]">
                      <div className="flex justify-between text-xs text-[#57534E] dark:text-[#A8A29E] mb-1">
                        <span>Tax</span>
                        <span className="font-bold text-[#0D5C4B] dark:text-[#2EC4A0]">{taxRate}%/yr</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={3.0}
                        step={0.05}
                        value={taxRate}
                        onChange={(e) => setTaxRate(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27]">
                      <div className="flex justify-between text-xs text-[#57534E] dark:text-[#A8A29E] mb-1">
                        <span>Insurance</span>
                        <span className="font-bold text-[#1C1917] dark:text-[#F5F4F0]">
                          {formatAmount(homeInsuranceMonthly, displayCurrency)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={15000}
                        step={250}
                        value={homeInsuranceMonthly}
                        onChange={(e) => setHomeInsuranceMonthly(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27]">
                      <div className="flex justify-between text-xs text-[#57534E] dark:text-[#A8A29E] mb-1">
                        <span>Society HOA</span>
                        <span className="font-bold text-[#855D2B] dark:text-[#D6B074]">
                          {formatAmount(hoaMonthly, displayCurrency)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={50000}
                        step={500}
                        value={hoaMonthly}
                        onChange={(e) => setHoaMonthly(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#855D2B] dark:accent-[#D6B074]"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. INDIAN STATE STAMP DUTY & REGISTRATION ESTIMATOR */}
                <div className="bg-[#FAF5EC] dark:bg-[#282117] rounded-2xl p-4 sm:p-5 border border-[#E9D9BF] dark:border-[#473923] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-[#855D2B] dark:text-[#D6B074]" />
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#855D2B] dark:text-[#D6B074]">
                        Indian Stamp Duty &amp; Registration Estimator
                      </h4>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EEF7F4] dark:bg-[#132A24] text-[#0D5C4B] dark:text-[#2EC4A0] border border-[#CBE5DC] dark:border-[#1F4B3F]">
                      <Check className="w-3 h-3" />
                      Zero Buyer Brokerage (Save {formatPriceInCurrency(closingCosts.brokerageSavings, displayCurrency)})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] font-bold text-[#57534E] dark:text-[#A8A29E] mb-1">
                        Select State / Metro Circle
                      </label>
                      <select
                        value={selectedStateCode}
                        onChange={(e) => setSelectedStateCode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#181614] border border-[#E7E5E0] dark:border-[#2E2B27] text-xs font-semibold text-[#1C1917] dark:text-[#F5F4F0] outline-none cursor-pointer"
                      >
                        {INDIAN_STAMP_DUTY_STATES.map((st) => (
                          <option key={st.code} value={st.code}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsFemaleBuyer(!isFemaleBuyer)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer mt-4 sm:mt-4 ${
                        isFemaleBuyer
                          ? 'bg-[#0D5C4B] dark:bg-[#2EC4A0] text-white dark:text-[#0A221C] border-transparent'
                          : 'bg-white dark:bg-[#181614] text-[#1C1917] dark:text-[#F5F4F0] border-[#E7E5E0] dark:border-[#2E2B27]'
                      }`}
                    >
                      <span>Female Co-Owner Rebate</span>
                      <span className="font-extrabold">{isFemaleBuyer ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E9D9BF] dark:border-[#473923] text-xs">
                    <div>
                      <span className="text-[#57534E] dark:text-[#A8A29E] block text-[11px]">
                        Stamp Duty ({closingCosts.effectiveStampRate}%)
                      </span>
                      <span className="font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(closingCosts.stampDuty, displayCurrency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#57534E] dark:text-[#A8A29E] block text-[11px]">
                        Registration Fee
                      </span>
                      <span className="font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(closingCosts.registrationFee, displayCurrency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#57534E] dark:text-[#A8A29E] block text-[11px]">
                        Total Closing Cost
                      </span>
                      <span className="font-extrabold text-[#0D5C4B] dark:text-[#2EC4A0] tabular-nums">
                        {formatAmount(closingCosts.totalClosingCosts, displayCurrency)}
                      </span>
                    </div>
                  </div>
                  {closingCosts.femaleRebateSavings > 0 && (
                    <p className="text-[11px] font-semibold text-[#0D5C4B] dark:text-[#2EC4A0]">
                      Woman-buyer concession saves {formatAmount(closingCosts.femaleRebateSavings, displayCurrency)} in {closingCosts.state.name}.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* RENT CONTROLS */
              <div className="space-y-5">
                <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 sm:p-5 border border-[#E7E5E0] dark:border-[#2E2B27]">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Monthly Base Rent
                    </label>
                    <span className="text-xs font-medium text-[#78716C] dark:text-[#A8A29E]">
                      Per Month
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-xl font-bold text-[#78716C] dark:text-[#A8A29E]">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      value={baseRent ? Math.round(baseRent).toLocaleString('en-IN') : ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value.replace(/[^0-9]/g, ''));
                        setBaseRent(isNaN(val) ? 0 : val);
                      }}
                      className="w-full pl-9 pr-4 py-3 bg-white dark:bg-[#181614] rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] text-2xl font-bold text-[#1C1917] dark:text-[#F5F4F0] outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div className="bg-[#FAF9F6] dark:bg-[#22201D] rounded-2xl p-4 sm:p-5 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E]">
                      Estimated Monthly Utilities
                    </label>
                    <span className="text-sm font-bold text-[#0D5C4B] dark:text-[#2EC4A0] tabular-nums">
                      +{formatAmount(rentCalculations.totalUtilities, displayCurrency)}/mo
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] font-semibold">
                        <Zap className="w-3.5 h-3.5 text-[#855D2B] dark:text-[#D6B074]" />
                        <span>Power</span>
                      </div>
                      <div className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(utilitiesElectric, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={1000}
                        max={20000}
                        step={250}
                        value={utilitiesElectric}
                        onChange={(e) => setUtilitiesElectric(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] font-semibold">
                        <Droplets className="w-3.5 h-3.5 text-[#0D5C4B] dark:text-[#2EC4A0]" />
                        <span>Water &amp; Maint.</span>
                      </div>
                      <div className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(utilitiesWater, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={300}
                        max={6000}
                        step={100}
                        value={utilitiesWater}
                        onChange={(e) => setUtilitiesWater(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#181614] p-3 rounded-xl border border-[#E7E5E0] dark:border-[#2E2B27] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#A8A29E] font-semibold">
                        <Wifi className="w-3.5 h-3.5 text-[#0D5C4B] dark:text-[#2EC4A0]" />
                        <span>Fiber</span>
                      </div>
                      <div className="text-sm font-bold text-[#1C1917] dark:text-[#F5F4F0] tabular-nums">
                        {formatAmount(utilitiesFiber, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={4000}
                        step={100}
                        value={utilitiesFiber}
                        onChange={(e) => setUtilitiesFiber(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#E7E5E0] dark:bg-[#2E2B27] rounded-lg appearance-none cursor-pointer accent-[#0D5C4B] dark:accent-[#2EC4A0]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-[#1C1917] text-white rounded-2xl p-5 shadow-lg space-y-4">
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wider text-[#A8A29E]">
                        Upfront Move-In Outlay
                      </span>
                      <h4 className="text-2xl font-black text-white tabular-nums">
                        {formatAmount(rentCalculations.totalMoveInCost, displayCurrency)}
                      </h4>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#132A24] text-[#2EC4A0] border border-[#1F4B3F]">
                      Refundable Deposit Included
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#A8A29E] block">First Month</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(baseRent, displayCurrency)}
                      </span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#A8A29E] block">Deposit ({securityDepositMonths}mo)</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(rentCalculations.securityDeposit, displayCurrency)}
                      </span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#A8A29E] block">Agreement Fee</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(applicationFee, displayCurrency)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: MONOCHROME EMERALD TONAL DONUT */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#FAF9F6] dark:bg-[#22201D] rounded-3xl p-6 border border-[#E7E5E0] dark:border-[#2E2B27] space-y-6">
            <div className="text-center w-full">
              <span className="text-xs font-bold uppercase tracking-widest text-[#78716C] dark:text-[#A8A29E]">
                {activeMode === 'SALE'
                  ? 'Estimated Total Monthly Payment'
                  : 'Estimated Total Monthly Outlay'}
              </span>
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1C1917] dark:text-[#F5F4F0] mt-1 tabular-nums">
                {formatAmount(totalMonthlyCost, displayCurrency)}
                <span className="text-sm font-semibold text-[#78716C] dark:text-[#A8A29E] ml-1">
                  /mo
                </span>
              </div>
            </div>

            <div className="relative w-full flex items-center justify-center">
              <svg viewBox="0 0 200 200" className="w-56 h-56 sm:w-60 sm:h-60 select-none">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={palette.track}
                  strokeWidth="20"
                />
                <g transform="rotate(-90 100 100)">
                  {slices.map((slice) => {
                    const fraction = totalMonthlyCost > 0 ? slice.amount / totalMonthlyCost : 0;
                    if (fraction <= 0.001) return null;
                    const dashLength = fraction * circumference;
                    const spaceLength = circumference - dashLength;
                    const offset = accumulatedOffset;
                    accumulatedOffset += fraction;
                    const isHovered = hoveredSlice === slice.id;
                    const isAnyHovered = hoveredSlice !== null;

                    return (
                      <circle
                        key={slice.id}
                        cx="100"
                        cy="100"
                        r={radius}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth={isHovered ? 25 : 20}
                        strokeDasharray={`${dashLength} ${spaceLength}`}
                        strokeDashoffset={`${-offset * circumference}`}
                        strokeLinecap="round"
                        className="cursor-pointer transition-all duration-300"
                        style={{ opacity: isAnyHovered ? (isHovered ? 1 : 0.4) : 1 }}
                        onMouseEnter={() => setHoveredSlice(slice.id)}
                        onMouseLeave={() => setHoveredSlice(null)}
                      />
                    );
                  })}
                </g>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none p-4 text-center">
                {activeHoveredSliceData ? (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E] block truncate max-w-[120px]">
                      {activeHoveredSliceData.label}
                    </span>
                    <span className="text-lg font-extrabold text-[#1C1917] dark:text-[#F5F4F0] block tabular-nums">
                      {formatAmount(activeHoveredSliceData.amount, displayCurrency)}
                    </span>
                    <span className="text-[11px] font-semibold text-[#0D5C4B] dark:text-[#2EC4A0] block">
                      {activeHoveredSliceData.percentage.toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#78716C] dark:text-[#A8A29E] block">
                      Monthly Total
                    </span>
                    <span className="text-lg font-extrabold text-[#1C1917] dark:text-[#F5F4F0] block tabular-nums">
                      {formatAmount(totalMonthlyCost, displayCurrency)}
                    </span>
                    <span className="text-[11px] font-medium text-[#78716C] dark:text-[#A8A29E] block">
                      per month
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="w-full divide-y divide-[#E7E5E0] dark:divide-[#2E2B27] border-t border-[#E7E5E0] dark:border-[#2E2B27] pt-2 text-xs">
              {slices.map((slice) => {
                const isHovered = hoveredSlice === slice.id;
                return (
                  <div
                    key={slice.id}
                    onMouseEnter={() => setHoveredSlice(slice.id)}
                    onMouseLeave={() => setHoveredSlice(null)}
                    className={`flex items-center justify-between py-2.5 px-2 rounded-xl transition-all cursor-pointer ${
                      isHovered ? 'bg-white dark:bg-[#181614]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-medium text-[#1C1917] dark:text-[#F5F4F0]">
                        {slice.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-semibold text-[#78716C] dark:text-[#A8A29E] text-[11px]">
                        {slice.percentage.toFixed(0)}%
                      </span>
                      <span className="font-bold text-[#1C1917] dark:text-[#F5F4F0] text-right min-w-[75px]">
                        {formatAmount(slice.amount, displayCurrency)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeMode === 'SALE' && (
              <div className="w-full bg-[#EEF7F4] dark:bg-[#132A24] border border-[#CBE5DC] dark:border-[#1F4B3F] rounded-2xl p-4 text-xs space-y-1">
                <div className="flex justify-between text-[#0D5C4B] dark:text-[#2EC4A0] font-bold tabular-nums">
                  <span>Total Tenure Interest:</span>
                  <span>{formatAmount(saleCalculations.totalInterestPaid, displayCurrency)}</span>
                </div>
                <div className="flex justify-between text-[#57534E] dark:text-[#A8A29E] text-[11px] tabular-nums">
                  <span>Total P&amp;I Outflow:</span>
                  <span>{formatAmount(saleCalculations.totalLoanCost, displayCurrency)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export { InteractiveMortgageCalculator };
