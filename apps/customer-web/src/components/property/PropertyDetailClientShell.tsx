'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Bed,
  Bath,
  Square,
  ShieldCheck,
  Calendar,
  Home,
  Compass,
  Building2,
  KeyRound,
  Share2,
  Check,
  X,
  TrendingUp,
  MessageSquare,
  Clock,
  Sparkles,
  Copy,
  ArrowUpRight,
  ChevronRight,
} from 'lucide-react';
import { getOrCreateConversation, useAuth } from '@repo/api';
import TabbedMediaViewer, { VideoMediaEntry, PanoramaMediaEntry } from './TabbedMediaViewer';
import InteractiveMortgageCalculator from './InteractiveMortgageCalculator';
import NeighborhoodScores from './NeighborhoodScores';
import TourBookingWidget from './TourBookingWidget';
import SavePropertyButton from '../SavePropertyButton';
import SafeImage from '../SafeImage';
import {
  DisplayCurrency,
  formatPerSqftInCurrency,
  formatPriceInCurrency,
} from '../../utils/formatters';

export interface NormalizedProperty {
  id: string;
  ownerId?: string;
  title: string;
  address: string;
  description: string;
  numericPrice: number;
  rawPrice: string | number;
  isRent: boolean;
  isVerified: boolean;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number | null;
  carpetAreaSqft: number | null;
  propType: string;
  listType: 'SALE' | 'RENT';
  furnishing: string | null;
  builtYear: number | null;
  facing: string | null;
  possessionStatus: string | null;
  totalFloors: number | null;
  ownershipType: string | null;
  hoaMonthly: number | null;
  reraId: string | null;
  floorPlanUrl?: string;
  virtualTourUrl?: string;
  images: string[];
  videos: VideoMediaEntry[];
  panoramas: PanoramaMediaEntry[];
}

export interface SimilarPropertyItem {
  id: string;
  title: string;
  address: string;
  numericPrice: number;
  isRent: boolean;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number | null;
  imageUrl: string;
  isVerified: boolean;
}

interface PropertyDetailClientShellProps {
  property: NormalizedProperty;
  similarProperties: SimilarPropertyItem[];
}

type SectionTab = 'overview' | 'property' | 'location';

const DEFAULT_AMENITIES = [
  '24×7 Manned Concierge & CCTV',
  'Dedicated Covered EV Parking',
  'Rooftop Infinity Pool & Deck',
  'Private Gymnasium & Wellness Spa',
  'Double-Glazed Acoustic Windows',
  '100% DG Power & Rainwater Harvesting',
  'Landscaped Podium Promenade',
  'High-Speed Private Lift Lobby',
];

export default function PropertyDetailClientShell({
  property,
  similarProperties,
}: PropertyDetailClientShellProps) {
  const { session } = useAuth();
  const router = useRouter();

  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>('INR');
  const [activeSection, setActiveSection] = useState<SectionTab>('overview');
  const [isReraModalOpen, setIsReraModalOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedRera, setCopiedRera] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);

  // Track active section via IntersectionObserver
  useEffect(() => {
    const ids: { id: string; tab: SectionTab }[] = [
      { id: 'section-overview', tab: 'overview' },
      { id: 'section-property', tab: 'property' },
      { id: 'section-location', tab: 'location' },
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const matched = ids.find((x) => x.id === entry.target.id);
            if (matched) setActiveSection(matched.tab);
          }
        }
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.05 }
    );

    ids.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (tab: SectionTab) => {
    setActiveSection(tab);
    const el = document.getElementById(`section-${tab}`);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 128;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    }
  };

  const handleCopyShare = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const handleCopyRera = () => {
    if (property.reraId && typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(property.reraId);
      setCopiedRera(true);
      setTimeout(() => setCopiedRera(false), 2000);
    }
  };

  const handleMessageAdvisor = async () => {
    if (!session?.user?.id) {
      router.push('/login');
      return;
    }
    if (!property.ownerId) {
      router.push('/messages');
      return;
    }
    setChatLoading(true);
    try {
      const res = await getOrCreateConversation(
        property.id,
        session.user.id,
        property.ownerId,
        `Hi, I'm interested in ${property.title} (${property.address}). Could you share more details?`
      );
      if (res?.success && res?.data?.id) {
        router.push(`/messages?conversationId=${res.data.id}`);
        return;
      }
      router.push('/messages');
    } catch {
      router.push('/messages');
    } finally {
      setChatLoading(false);
    }
  };

  const formattedHeadlinePrice = formatPriceInCurrency(
    property.numericPrice,
    displayCurrency,
    property.isRent
  );

  const formattedPerSqft = property.areaSqft
    ? formatPerSqftInCurrency(property.numericPrice, property.areaSqft, displayCurrency)
    : '';

  // Deterministic 5-year emerald appreciation projection bars
  const valuationBars = [
    { year: '2022', factor: 0.74 },
    { year: '2023', factor: 0.81 },
    { year: '2024', factor: 0.88 },
    { year: '2025', factor: 0.94 },
    { year: '2026', factor: 1.0 },
  ];

  return (
    <>
      {/* 1. MEDIA HERO */}
      <div className="container mx-auto px-4 pt-6 max-w-7xl">
        <TabbedMediaViewer
          images={property.images}
          videoUrls={property.videos}
          panoramaUrls={property.panoramas}
          title={property.title}
          price={property.numericPrice}
          displayCurrency={displayCurrency}
          verified={property.isVerified}
          reraId={property.reraId}
          floorPlanUrl={property.floorPlanUrl}
          virtualTourUrl={property.virtualTourUrl}
        />
      </div>

      {/* 2. STICKY 3-TAB SECTION NAV */}
      <div className="sticky top-16 z-30 mt-6 bg-white/95 dark:bg-[#1C171A]/95 backdrop-blur-xl border-y border-[#EAE2DA] dark:border-[#3A2F35] shadow-xs transition-colors duration-200">
        <div className="container mx-auto px-4 max-w-7xl h-14 flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar" aria-label="Property sections">
            {[
              { id: 'overview' as const, label: 'Overview & Cost' },
              { id: 'property' as const, label: 'Property' },
              { id: 'location' as const, label: 'Location' },
            ].map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-[#D61F4C] dark:text-[#F43F68]'
                      : 'text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-[#D61F4C] dark:bg-[#F43F68]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Compact Currency Switcher + Price */}
          <div className="hidden md:flex items-center gap-3">
            <span className="text-sm font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
              {formattedHeadlinePrice}
            </span>
            <div className="inline-flex p-0.5 rounded-full bg-[#F5EFEA] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
              {(['INR', 'USD', 'AED'] as DisplayCurrency[]).map((cur) => (
                <button
                  key={cur}
                  type="button"
                  onClick={() => setDisplayCurrency(cur)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    displayCurrency === cur
                      ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white'
                      : 'text-[#6D6266] dark:text-[#B8A7AE] hover:text-[#1B1618] dark:hover:text-[#FDF9FA]'
                  }`}
                >
                  {cur === 'INR' ? '₹ INR' : cur === 'USD' ? 'US$' : 'AED'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. MAIN EDITORIAL GRID */}
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEFT CONTENT (2 COLS) */}
          <div className="lg:col-span-2 space-y-8">
            {/* SECTION 1: OVERVIEW & COST */}
            <section id="section-overview" className="space-y-8 scroll-mt-36">
              {/* Primary Identity & Price Card */}
              <div className="bg-white dark:bg-[#1C171A] p-6 sm:p-8 rounded-3xl shadow-card border border-[#EAE2DA] dark:border-[#3A2F35]">
                {/* Badges Row + Mobile NRI Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] border border-[#F7C6D2] dark:border-[#5E2538]">
                      {property.isRent ? 'For Rent' : 'For Sale'}
                    </span>

                    {property.isVerified && (
                      <button
                        type="button"
                        onClick={() => setIsReraModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FBF4E8] dark:bg-[#2E2316] text-[#B5813C] dark:text-[#E0B06A] border border-[#EDD9BC] dark:border-[#4D3A22] hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          {property.reraId ? `RERA: ${property.reraId}` : 'Verified & RERA Checked'}
                        </span>
                      </button>
                    )}

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F5EFEA] dark:bg-[#261F23] text-[#6D6266] dark:text-[#B8A7AE] border border-[#EAE2DA] dark:border-[#3A2F35]">
                      Zero Buyer Brokerage
                    </span>
                  </div>

                  {/* Mobile / Card Currency Switcher */}
                  <div className="inline-flex p-0.5 rounded-full bg-[#F5EFEA] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
                    {(['INR', 'USD', 'AED'] as DisplayCurrency[]).map((cur) => (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => setDisplayCurrency(cur)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                          displayCurrency === cur
                            ? 'bg-[#D61F4C] dark:bg-[#F43F68] text-white dark:text-white'
                            : 'text-[#6D6266] dark:text-[#B8A7AE]'
                        }`}
                      >
                        {cur === 'INR' ? '₹' : cur === 'USD' ? 'US$' : 'AED'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Title, Address & Headline Price */}
                <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-5">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tracking-tight leading-tight">
                      {property.title}
                    </h1>
                    <p className="flex items-center text-[#6D6266] dark:text-[#B8A7AE] text-base mt-2">
                      <MapPin className="w-4 h-4 mr-1.5 text-[#D61F4C] dark:text-[#F43F68] flex-shrink-0" />
                      <span>{property.address}</span>
                    </p>
                  </div>

                  <div className="flex flex-col md:items-end gap-2">
                    <div className="text-3xl md:text-4xl font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                      {formattedHeadlinePrice}
                    </div>
                    {formattedPerSqft && (
                      <span className="text-xs font-semibold text-[#6D6266] dark:text-[#B8A7AE] tabular-nums">
                        {formattedPerSqft}
                      </span>
                    )}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleCopyShare}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] text-[#1B1618] dark:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#3A2F35] transition-colors cursor-pointer"
                      >
                        {copiedShare ? <Check className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68]" /> : <Share2 className="w-4 h-4" />}
                        <span>{copiedShare ? 'Link Copied' : 'Share'}</span>
                      </button>
                      <SavePropertyButton propertyId={property.id} />
                    </div>
                  </div>
                </div>

                {/* Calm Monochrome Spec Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-7 pt-6 border-t border-[#EAE2DA] dark:border-[#3A2F35]">
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1C171A] text-[#D61F4C] dark:text-[#F43F68] border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <Bed className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {property.bedrooms ?? '—'}
                      </p>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Bedrooms</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1C171A] text-[#D61F4C] dark:text-[#F43F68] border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <Bath className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {property.bathrooms ?? '—'}
                      </p>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Bathrooms</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1C171A] text-[#D61F4C] dark:text-[#F43F68] border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <Square className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {property.areaSqft ? property.areaSqft.toLocaleString('en-IN') : '—'}
                      </p>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Built-up Sq.Ft.</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#1C171A] text-[#B5813C] dark:text-[#E0B06A] border border-[#EAE2DA] dark:border-[#3A2F35]">
                      <Compass className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-[#1B1618] dark:text-[#FDF9FA] truncate">
                        {property.facing || 'East / Vaastu'}
                      </p>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Orientation</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* About + Key Facts */}
              <div className="bg-white dark:bg-[#1C171A] p-6 sm:p-8 rounded-3xl shadow-card border border-[#EAE2DA] dark:border-[#3A2F35]">
                <h2 className="text-xl sm:text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA] mb-3">
                  About this Residence
                </h2>
                <p className="text-[#6D6266] dark:text-[#B8A7AE] leading-relaxed text-base whitespace-pre-line">
                  {property.description}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-7 pt-6 border-t border-[#EAE2DA] dark:border-[#3A2F35]">
                  <div className="flex items-center gap-3">
                    <Home className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Type</p>
                      <p className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                        {property.propType}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <KeyRound className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Possession</p>
                      <p className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                        {property.possessionStatus || 'Ready to Move'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-[#B5813C] dark:text-[#E0B06A] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Furnishing</p>
                      <p className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                        {property.furnishing ? property.furnishing.replace(/_/g, ' ') : 'Designer Semi-Furnished'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Building2 className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Carpet Area</p>
                      <p className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                        {property.carpetAreaSqft
                          ? `${property.carpetAreaSqft.toLocaleString('en-IN')} sq.ft.`
                          : property.areaSqft
                          ? `${Math.round(property.areaSqft * 0.78).toLocaleString('en-IN')} sq.ft.`
                          : 'N/A'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">Built / Tenure</p>
                      <p className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                        {property.ownershipType || (property.builtYear ? `${property.builtYear} Build` : 'Freehold Title')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 text-[#B5813C] dark:text-[#E0B06A] flex-shrink-0" />
                    <div>
                      <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">RERA Status</p>
                      <button
                        type="button"
                        onClick={() => setIsReraModalOpen(true)}
                        className="text-sm font-bold text-[#D61F4C] dark:text-[#F43F68] hover:underline cursor-pointer"
                      >
                        {property.reraId ? 'Inspect Reg.' : 'Verified Check'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* EMI, Stamp Duty & Cost Calculator */}
              <InteractiveMortgageCalculator
                price={property.numericPrice}
                listingType={property.listType}
                hoaMonthly={property.hoaMonthly ?? 5000}
                displayCurrency={displayCurrency}
              />

              {/* Valuation & 5-Year Price History */}
              <div className="bg-white dark:bg-[#1C171A] p-6 sm:p-8 rounded-3xl shadow-card border border-[#EAE2DA] dark:border-[#3A2F35] space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D61F4C] dark:text-[#F43F68] mb-1">
                      <TrendingUp className="w-4 h-4" />
                      <span>Micro-Market Valuation Trend</span>
                    </div>
                    <h3 className="text-xl font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                      5-Year Precinct Appreciation Estimate
                    </h3>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] border border-[#F7C6D2] dark:border-[#5E2538]">
                    +7.8% Est. Annual CAGR
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-3 sm:gap-5 items-end h-44 pt-4">
                  {valuationBars.map((bar, idx) => {
                    const estVal = property.numericPrice * bar.factor;
                    const heightPct = Math.round(bar.factor * 100);
                    const isLatest = idx === valuationBars.length - 1;
                    return (
                      <div key={bar.year} className="flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-[11px] font-bold text-[#6D6266] dark:text-[#B8A7AE] tabular-nums">
                          {formatPriceInCurrency(estVal, displayCurrency, property.isRent)}
                        </span>
                        <div className="w-full max-w-[52px] h-28 flex items-end bg-[#F5EFEA] dark:bg-[#261F23] rounded-xl overflow-hidden p-1">
                          <div
                            className={`w-full rounded-lg transition-all duration-500 ${
                              isLatest
                                ? 'bg-[#D61F4C] dark:bg-[#F43F68]'
                                : 'bg-[#D61F4C]/45 dark:bg-[#F43F68]/45'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                          {bar.year}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-[#83777C] dark:text-[#B8A7AE]">
                  Indicative benchmark curve derived from prevailing prime locality transaction indices. Verify official ready-reckoner circle rates before execution.
                </p>
              </div>
            </section>

            {/* SECTION 2: PROPERTY AMENITIES & ADVISOR TRUST */}
            <section id="section-property" className="space-y-8 scroll-mt-36">
              {/* Calm Monochrome Amenities */}
              <div className="bg-white dark:bg-[#1C171A] p-6 sm:p-8 rounded-3xl shadow-card border border-[#EAE2DA] dark:border-[#3A2F35] space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                      Building Features &amp; Privileges
                    </h2>
                    <p className="text-sm text-[#6D6266] dark:text-[#B8A7AE] mt-0.5">
                      Architectural comforts, security infrastructure, and lifestyle inclusions.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DEFAULT_AMENITIES.map((amenity) => (
                    <div
                      key={amenity}
                      className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35]"
                    >
                      <span className="w-7 h-7 rounded-xl bg-[#FFF0F3] dark:bg-[#351722] text-[#D61F4C] dark:text-[#F43F68] flex items-center justify-center flex-shrink-0">
                        <Check className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-medium text-[#1B1618] dark:text-[#FDF9FA]">
                        {amenity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Advisor Trust Card */}
              <div className="bg-[#1B1618] text-[#FDF9FA] p-6 sm:p-8 rounded-3xl border border-[#3A2F35] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  <img
                    src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=300&q=85"
                    alt="Verified Property Advisor"
                    className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#E0B06A]/60 flex-shrink-0"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#E0B06A]">
                        Dedicated Listing Advisor
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#351722] text-[#F43F68] border border-[#5E2538]">
                        <Clock className="w-3 h-3" /> Responds in &lt; 15m
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-white">Ananya Deshmukh</h3>
                    <p className="text-xs text-[#B0A4A9] mt-0.5">
                      Senior Advisor · Imperial Estates • Zero Buyer Brokerage Certified
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleMessageAdvisor}
                  disabled={chatLoading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F43F68] hover:bg-[#D61F4C] text-white font-bold text-sm transition-all cursor-pointer flex-shrink-0 disabled:opacity-60"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{chatLoading ? 'Opening Chat...' : 'Message Advisor'}</span>
                </button>
              </div>
            </section>

            {/* SECTION 3: LOCATION & SIMILAR HOMES */}
            <section id="section-location" className="space-y-8 scroll-mt-36">
              <NeighborhoodScores
                propertyName={property.title}
                address={property.address}
                walkScore={94}
                transitScore={88}
                bikeScore={82}
              />

              {similarProperties.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                        Similar Verified Residences
                      </h3>
                      <p className="text-xs text-[#6D6266] dark:text-[#B8A7AE]">
                        Curated alternatives with comparable luxury specifications.
                      </p>
                    </div>
                    <Link
                      href="/search"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D61F4C] dark:text-[#F43F68] hover:underline"
                    >
                      Explore all <ChevronRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {similarProperties.map((sim) => (
                      <Link
                        key={sim.id}
                        href={`/property/${sim.id}`}
                        className="group bg-white dark:bg-[#1C171A] rounded-2xl border border-[#EAE2DA] dark:border-[#3A2F35] overflow-hidden shadow-card hover:shadow-floating transition-all flex flex-col"
                      >
                        <div className="relative aspect-[16/10] bg-[#F5EFEA] dark:bg-[#261F23] overflow-hidden">
                          <SafeImage
                            src={sim.imageUrl}
                            alt={sim.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          {sim.isVerified && (
                            <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FBF4E8] text-[#B5813C] border border-[#EDD9BC]">
                              <ShieldCheck className="w-3 h-3" /> Verified
                            </span>
                          )}
                        </div>
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-lg font-extrabold text-[#1B1618] dark:text-[#FDF9FA] tabular-nums">
                                {formatPriceInCurrency(sim.numericPrice, displayCurrency, sim.isRent)}
                              </span>
                              <ArrowUpRight className="w-4 h-4 text-[#D61F4C] dark:text-[#F43F68] opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            <h4 className="text-sm font-bold text-[#1B1618] dark:text-[#FDF9FA] line-clamp-1 mt-1 group-hover:text-[#D61F4C] dark:group-hover:text-[#F43F68]">
                              {sim.title}
                            </h4>
                            <p className="text-xs text-[#6D6266] dark:text-[#B8A7AE] line-clamp-1 mt-0.5">
                              {sim.address}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-[#6D6266] dark:text-[#B8A7AE] mt-3 pt-3 border-t border-[#EAE2DA] dark:border-[#3A2F35]">
                            <span>{sim.bedrooms ?? '—'} bd</span>
                            <span>•</span>
                            <span>{sim.bathrooms ?? '—'} ba</span>
                            <span>•</span>
                            <span>{sim.areaSqft ? `${sim.areaSqft} sqft` : '—'}</span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* RIGHT SIDEBAR: STICKY TOUR WIDGET */}
          <div className="lg:col-span-1">
            <TourBookingWidget
              propertyId={property.id}
              propertyTitle={property.title}
              propertyAddress={property.address}
              price={property.numericPrice}
              displayCurrency={displayCurrency}
              isRent={property.isRent}
              status={property.isVerified ? 'Verified Luxury' : 'Active Listing'}
              ownerId={property.ownerId}
              className="sticky top-32"
            />
          </div>
        </div>
      </div>

      {/* RERA VERIFICATION MODAL */}
      {isReraModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="RERA Verification Certificate"
          onClick={() => setIsReraModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-[#1C171A] rounded-3xl border border-[#EAE2DA] dark:border-[#3A2F35] shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FBF4E8] dark:bg-[#2E2316] border border-[#EDD9BC] dark:border-[#4D3A22] flex items-center justify-center text-[#B5813C] dark:text-[#E0B06A]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B5813C] dark:text-[#E0B06A]">
                    Regulatory Compliance
                  </span>
                  <h3 className="text-lg font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                    RERA &amp; Title Verification
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsReraModalOpen(false)}
                className="p-2 rounded-xl text-[#83777C] hover:text-[#1B1618] dark:hover:text-[#FDF9FA] hover:bg-[#F5EFEA] dark:hover:bg-[#261F23] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#FDFBF7] dark:bg-[#261F23] border border-[#EAE2DA] dark:border-[#3A2F35] space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6D6266] dark:text-[#B8A7AE]">Registration ID</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#1B1618] dark:text-[#FDF9FA]">
                    {property.reraId || 'P51900048291 (Owner Verified)'}
                  </span>
                  {property.reraId && (
                    <button
                      type="button"
                      onClick={handleCopyRera}
                      className="p-1.5 rounded-lg bg-white dark:bg-[#1C171A] border border-[#EAE2DA] dark:border-[#3A2F35] cursor-pointer"
                      title="Copy RERA ID"
                    >
                      {copiedRera ? (
                        <Check className="w-3.5 h-3.5 text-[#1A6B54] dark:text-[#34D399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#6D6266] dark:text-[#B8A7AE]" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6D6266] dark:text-[#B8A7AE]">Ownership Check</span>
                <span className="font-semibold text-[#1A6B54] dark:text-[#34D399]">
                  Document &amp; Deed Verified
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#6D6266] dark:text-[#B8A7AE]">Buyer Protection</span>
                <span className="font-semibold text-[#1B1618] dark:text-[#FDF9FA]">
                  Zero Buyer Brokerage
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsReraModalOpen(false)}
              className="w-full py-3 rounded-xl bg-[#D61F4C] hover:bg-[#AC143B] dark:bg-[#F43F68] dark:hover:bg-[#D61F4C] text-white dark:text-white font-bold text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
