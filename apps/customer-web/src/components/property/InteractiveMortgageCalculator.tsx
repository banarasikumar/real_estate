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

  // Velvet Rose + Champagne Gold tonal slices
  const palette = useMemo(
    () => ({
      s1: isDark ? '#F43F68' : '#9E1238',
      s2: '#D61F4C',
      s3: isDark ? '#A82247' : '#B84A67',
      s4: isDark ? '#E0B06A' : '#B5813C',
      track: isDark ? '#3A2F35' : '#EAE2DA',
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
    <div className="w-full relative overflow-hidden rounded-3xl bg-white dark:bg-[#1C171A] border border-[#EAE2DA] dark:border-[#3A2F35] shadow-card transition-all duration-300">
      <div className="relative p-6 sm:p-8 space-y-8">
        {/* Header & Mode Switcher */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-[#EAE2DA] dark:border-[#3A2F35]">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-xl bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] border border-[#F7C6D2] dark:border-[#5E2538]">
                <Sparkles className="w-4 h-4" />
              </span>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1B1618] dark:text-[#FDF9FA]">
                Payment, EMI &amp; Stamp Duty
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-[#6D6266] dark:text-[#B8A7AE] mt-1">
              {activeMode === 'SALE'
                ? 'Transparent EMI schedule, Indian state stamp duty, and zero-brokerage savings'
                : 'Complete monthly living costs and refundable move-in deposit estimate'}
            </p>
          </div>

          <div className="flex items-center gap-2 self-stretch sm:self-auto">
            <div className="inline-flex p-1 rounded-2xl bg-[#F5EFEA] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setActiveMode('SALE')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeMode === 'SALE'
                    ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white shadow-xs'
                    : 'text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]'
                }`}
              >
                Purchase EMI
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('RENT')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeMode === 'RENT'
                    ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white shadow-xs'
                    : 'text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]'
                }`}
              >
                Rental Cost
              </button>
            </div>
            <button
              type="button"
              onClick={handleReset}
              title="Reset calculator"
              className="p-2.5 rounded-xl bg-[#F5EFEA] dark:bg-[#261F23] hover:bg-[#EAE2DA] dark:hover:bg-[#3A2F35] text-[#6D6266] dark:text-[#B8A7AE] transition-all border border-[#EAE2DA] dark:border-[#3A2F35] hidden sm:flex items-center justify-center cursor-pointer"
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
                <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 sm:p-5 border border-[#EAE2DA] dark:border-[#3A2F35]">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                      Residence Price (INR)
                    </label>
                    <span className="text-xs font-medium text-[#D61F4C] dark:text-[#F43F68] tabular-nums">
                      {formatPriceInCurrency(homePrice, displayCurrency)}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-xl font-bold text-[#83777C] dark:text-[#B8A7AE]">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      value={homePrice ? Math.round(homePrice).toLocaleString('en-IN') : ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value.replace(/[^0-9]/g, ''));
                        setHomePrice(isNaN(val) ? 0 : val);
                      }}
                      className="w-full pl-9 pr-4 py-3 bg-white dark:bg-[#1C171A] rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA] focus:outline-none focus:ring-2 focus:ring-[#D61F4C]/20 dark:focus:ring-[#F43F68]/20 focus:border-[#D61F4C] dark:focus:border-[#F43F68] tabular-nums"
                    />
                  </div>
                </div>

                {/* 2. Down Payment */}
                <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 sm:p-5 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-3">
                  <div className="flex justify-between items-baseline">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                      Down Payment
                    </label>
                    <div className="text-right">
                      <span className="text-lg font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(saleCalculations.downPaymentAmount, displayCurrency)}
                      </span>
                      <span className="ml-1.5 text-xs font-bold px-2 py-0.5 rounded-full bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68]">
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
                    className="w-full h-2 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                  />
                  <div className="flex items-center gap-2 pt-1">
                    {[10, 15, 20, 25, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setDownPaymentPercent(pct)}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                          downPaymentPercent === pct
                            ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white'
                            : 'bg-white dark:bg-[#1C171A] text-[#6D6266] dark:text-[#B8A7AE] border border-[#EAE2DA] dark:border-[#3A2F35]'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[11px] text-[#83777C] dark:text-[#B8A7AE]">
                    <span>Loan Principal:</span>
                    <span className="font-semibold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                      {formatAmount(saleCalculations.principalLoan, displayCurrency)} ({100 - downPaymentPercent}% LTV)
                    </span>
                  </div>
                </div>

                {/* 3. Interest Rate & Loan Term */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                        Interest Rate
                      </label>
                      <div className="flex items-center gap-1 bg-white dark:bg-[#1C171A] p-1 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35]">
                        <button
                          type="button"
                          onClick={() => setInterestRate((p) => Math.max(6.0, +(p - 0.1).toFixed(2)))}
                          aria-label="Decrease rate"
                          className="w-6 h-6 rounded-lg bg-[#F5EFEA] dark:bg-[#261F23] flex items-center justify-center text-[#1B1618] dark:text-[#FDF9FA] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-14 text-center font-bold text-xs text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                          {interestRate.toFixed(2)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setInterestRate((p) => Math.min(14.0, +(p + 0.1).toFixed(2)))}
                          aria-label="Increase rate"
                          className="w-6 h-6 rounded-lg bg-[#F5EFEA] dark:bg-[#261F23] flex items-center justify-center text-[#1B1618] dark:text-[#FDF9FA] cursor-pointer"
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
                      className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                    />
                  </div>

                  <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-2.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE] block">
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
                              ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white border-transparent'
                              : 'bg-white dark:bg-[#1C171A] text-[#6D6266] dark:text-[#B8A7AE] border-[#EAE2DA] dark:border-[#3A2F35]'
                          }`}
                        >
                          {term.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Taxes, Insurance & Society Maint. */}
                <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 sm:p-5 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#83777C] dark:text-[#B8A7AE]" />
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                      Property Tax, Insurance &amp; Society Maintenance
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <div className="flex justify-between text-xs text-[#6D6266] dark:text-[#B8A7AE] mb-1">
                        <span>Tax</span>
                        <span className="font-bold text-[#D61F4C] dark:text-[#F43F68]">{taxRate}%/yr</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={3.0}
                        step={0.05}
                        value={taxRate}
                        onChange={(e) => setTaxRate(parseFloat(e.target.value))}
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <div className="flex justify-between text-xs text-[#6D6266] dark:text-[#B8A7AE] mb-1">
                        <span>Insurance</span>
                        <span className="font-bold text-[#1B1618] dark:text-[#FDF9FA]">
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
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <div className="flex justify-between text-xs text-[#6D6266] dark:text-[#B8A7AE] mb-1">
                        <span>Society HOA</span>
                        <span className="font-bold text-[#B5813C] dark:text-[#E0B06A]">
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
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#B5813C] dark:accent-[#E0B06A]"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. INDIAN STATE STAMP DUTY & REGISTRATION ESTIMATOR */}
                <div className="bg-[#FBF4E8] dark:bg-[#2E2316] rounded-2xl p-4 sm:p-5 border border-[#EDD9BC] dark:border-[#4D3A22] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Landmark className="w-4 h-4 text-[#B5813C] dark:text-[#E0B06A]" />
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#B5813C] dark:text-[#E0B06A]">
                        Indian Stamp Duty &amp; Registration Estimator
                      </h4>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] border border-[#F7C6D2] dark:border-[#5E2538]">
                      <Check className="w-3 h-3" />
                      Zero Buyer Brokerage (Save {formatPriceInCurrency(closingCosts.brokerageSavings, displayCurrency)})
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-[11px] font-bold text-[#6D6266] dark:text-[#B8A7AE] mb-1">
                        Select State / Metro Circle
                      </label>
                      <select
                        value={selectedStateCode}
                        onChange={(e) => setSelectedStateCode(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1C171A] border border-[#EAE2DA] dark:border-[#3A2F35] text-xs font-semibold text-[#1B1618] dark:text-[#FDF9FA] outline-none cursor-pointer"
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
                          ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white border-transparent'
                          : 'bg-white dark:bg-[#1C171A] text-[#1B1618] dark:text-[#FDF9FA] border-[#EAE2DA] dark:border-[#3A2F35]'
                      }`}
                    >
                      <span>Female Co-Owner Rebate</span>
                      <span className="font-extrabold">{isFemaleBuyer ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EDD9BC] dark:border-[#4D3A22] text-xs">
                    <div>
                      <span className="text-[#6D6266] dark:text-[#B8A7AE] block text-[11px]">
                        Stamp Duty ({closingCosts.effectiveStampRate}%)
                      </span>
                      <span className="font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(closingCosts.stampDuty, displayCurrency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D6266] dark:text-[#B8A7AE] block text-[11px]">
                        Registration Fee
                      </span>
                      <span className="font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(closingCosts.registrationFee, displayCurrency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6D6266] dark:text-[#B8A7AE] block text-[11px]">
                        Total Closing Cost
                      </span>
                      <span className="font-extrabold text-[#D61F4C] dark:text-[#F43F68] tabular-nums">
                        {formatAmount(closingCosts.totalClosingCosts, displayCurrency)}
                      </span>
                    </div>
                  </div>
                  {closingCosts.femaleRebateSavings > 0 && (
                    <p className="text-[11px] font-semibold text-[#D61F4C] dark:text-[#F43F68]">
                      Woman-buyer concession saves {formatAmount(closingCosts.femaleRebateSavings, displayCurrency)} in {closingCosts.state.name}.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* RENT CONTROLS */
              <div className="space-y-5">
                <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 sm:p-5 border border-[#EAE2DA] dark:border-[#3A2F35]">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                      Monthly Base Rent
                    </label>
                    <span className="text-xs font-medium text-[#83777C] dark:text-[#B8A7AE]">
                      Per Month
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-4 text-xl font-bold text-[#83777C] dark:text-[#B8A7AE]">
                      {currencySymbol}
                    </span>
                    <input
                      type="text"
                      value={baseRent ? Math.round(baseRent).toLocaleString('en-IN') : ''}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value.replace(/[^0-9]/g, ''));
                        setBaseRent(isNaN(val) ? 0 : val);
                      }}
                      className="w-full pl-9 pr-4 py-3 bg-white dark:bg-[#1C171A] rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA] outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div className="bg-[#FDFBF7] dark:bg-[#261F23] rounded-2xl p-4 sm:p-5 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE]">
                      Estimated Monthly Utilities
                    </label>
                    <span className="text-sm font-bold text-[#D61F4C] dark:text-[#F43F68] tabular-nums">
                      +{formatAmount(rentCalculations.totalUtilities, displayCurrency)}/mo
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#6D6266] dark:text-[#B8A7AE] font-semibold">
                        <Zap className="w-3.5 h-3.5 text-[#B5813C] dark:text-[#E0B06A]" />
                        <span>Power</span>
                      </div>
                      <div className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(utilitiesElectric, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={1000}
                        max={20000}
                        step={250}
                        value={utilitiesElectric}
                        onChange={(e) => setUtilitiesElectric(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#6D6266] dark:text-[#B8A7AE] font-semibold">
                        <Droplets className="w-3.5 h-3.5 text-[#D61F4C] dark:text-[#F43F68]" />
                        <span>Water &amp; Maint.</span>
                      </div>
                      <div className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(utilitiesWater, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={300}
                        max={6000}
                        step={100}
                        value={utilitiesWater}
                        onChange={(e) => setUtilitiesWater(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                      />
                    </div>
                    <div className="bg-white dark:bg-[#1C171A] p-3 rounded-xl border border-[#EAE2DA] dark:border-[#3A2F35] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#6D6266] dark:text-[#B8A7AE] font-semibold">
                        <Wifi className="w-3.5 h-3.5 text-[#D61F4C] dark:text-[#F43F68]" />
                        <span>Fiber</span>
                      </div>
                      <div className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {formatAmount(utilitiesFiber, displayCurrency)}
                      </div>
                      <input
                        type="range"
                        min={500}
                        max={4000}
                        step={100}
                        value={utilitiesFiber}
                        onChange={(e) => setUtilitiesFiber(parseInt(e.target.value, 10))}
                        className="w-full h-1.5 bg-[#EAE2DA] dark:bg-[#3A2F35] rounded-lg appearance-none cursor-pointer accent-[#D61F4C] dark:accent-[#F43F68]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-[#1B1618] text-white rounded-2xl p-5 shadow-lg space-y-4">
                  <div className="flex justify-between items-center border-b border-white/10 pb-3">
                    <div>
                      <span className="text-xs font-medium uppercase tracking-wider text-[#B0A4A9]">
                        Upfront Move-In Outlay
                      </span>
                      <h4 className="text-2xl font-black text-white tabular-nums">
                        {formatAmount(rentCalculations.totalMoveInCost, displayCurrency)}
                      </h4>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#351722] text-[#F43F68] border border-[#5E2538]">
                      Refundable Deposit Included
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#B0A4A9] block">First Month</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(baseRent, displayCurrency)}
                      </span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#B0A4A9] block">Deposit ({securityDepositMonths}mo)</span>
                      <span className="font-bold text-white tabular-nums">
                        {formatAmount(rentCalculations.securityDeposit, displayCurrency)}
                      </span>
                    </div>
                    <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                      <span className="text-[#B0A4A9] block">Agreement Fee</span>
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
          <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#FDFBF7] dark:bg-[#261F23] rounded-3xl p-6 border border-[#EAE2DA] dark:border-[#3A2F35] space-y-6">
            <div className="text-center w-full">
              <span className="text-xs font-bold uppercase tracking-widest text-[#83777C] dark:text-[#B8A7AE]">
                {activeMode === 'SALE'
                  ? 'Estimated Total Monthly Payment'
                  : 'Estimated Total Monthly Outlay'}
              </span>
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B1618] dark:text-[#FDF9FA] mt-1 tabular-nums">
                {formatAmount(totalMonthlyCost, displayCurrency)}
                <span className="text-sm font-semibold text-[#83777C] dark:text-[#B8A7AE] ml-1">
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
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE] block truncate max-w-[120px]">
                      {activeHoveredSliceData.label}
                    </span>
                    <span className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] block tabular-nums">
                      {formatAmount(activeHoveredSliceData.amount, displayCurrency)}
                    </span>
                    <span className="text-[11px] font-semibold text-[#D61F4C] dark:text-[#F43F68] block">
                      {activeHoveredSliceData.percentage.toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#83777C] dark:text-[#B8A7AE] block">
                      Monthly Total
                    </span>
                    <span className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] block tabular-nums">
                      {formatAmount(totalMonthlyCost, displayCurrency)}
                    </span>
                    <span className="text-[11px] font-medium text-[#83777C] dark:text-[#B8A7AE] block">
                      per month
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="w-full divide-y divide-[#EAE2DA] dark:divide-[#3A2F35] border-t border-[#EAE2DA] dark:border-[#3A2F35] pt-2 text-xs">
              {slices.map((slice) => {
                const isHovered = hoveredSlice === slice.id;
                return (
                  <div
                    key={slice.id}
                    onMouseEnter={() => setHoveredSlice(slice.id)}
                    onMouseLeave={() => setHoveredSlice(null)}
                    className={`flex items-center justify-between py-2.5 px-2 rounded-xl transition-all cursor-pointer ${
                      isHovered ? 'bg-white dark:bg-[#1C171A]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="font-medium text-[#1B1618] dark:text-[#FDF9FA]">
                        {slice.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="font-semibold text-[#83777C] dark:text-[#B8A7AE] text-[11px]">
                        {slice.percentage.toFixed(0)}%
                      </span>
                      <span className="font-bold text-[#1B1618] dark:text-[#FDF9FA] text-right min-w-[75px]">
                        {formatAmount(slice.amount, displayCurrency)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {activeMode === 'SALE' && (
              <div className="w-full bg-[#FFF0F3] dark:bg-[#351722] border border-[#F7C6D2] dark:border-[#5E2538] rounded-2xl p-4 text-xs space-y-1">
                <div className="flex justify-between text-[#D61F4C] dark:text-[#F43F68] font-bold tabular-nums">
                  <span>Total Tenure Interest:</span>
                  <span>{formatAmount(saleCalculations.totalInterestPaid, displayCurrency)}</span>
                </div>
                <div className="flex justify-between text-[#6D6266] dark:text-[#B8A7AE] text-[11px] tabular-nums">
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
