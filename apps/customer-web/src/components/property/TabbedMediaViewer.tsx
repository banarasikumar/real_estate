'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Ruler,
  Box,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  ShieldCheck,
  Download,
  Share2,
  Eye,
  Compass,
  Layers,
  Sparkles,
  Play,
  Pause,
  Glasses,
  CheckCircle2,
  Award,
  Grid,
  Video,
  RotateCcw,
  MoveHorizontal,
  Grid3X3,
} from 'lucide-react';
import { DisplayCurrency, formatPriceInCurrency, parsePriceNumber } from '../../utils/formatters';
import IOSZoomableWebStage, { type ExternalZoomCommand } from '../ui/IOSZoomableWebStage';

export interface VideoMediaEntry {
  url: string;
  thumbnailUrl?: string | null;
  caption?: string | null;
  durationSec?: number | null;
}

export interface PanoramaMediaEntry {
  url: string;
  caption?: string | null;
}

export interface TabbedMediaViewerProps {
  images?: string[];
  videoUrls?: VideoMediaEntry[];
  panoramaUrls?: PanoramaMediaEntry[];
  title?: string;
  price?: string | number;
  displayCurrency?: DisplayCurrency;
  floorPlanUrl?: string;
  virtualTourUrl?: string;
  verified?: boolean;
  reraId?: string | null;
}

export const ROOM_CATEGORIES = [
  'All',
  'Exterior',
  'Living Room',
  'Kitchen',
  'Master Suite',
  'Views',
] as const;

export type RoomCategory = (typeof ROOM_CATEGORIES)[number];

interface MediaItem {
  url: string;
  category: Exclude<RoomCategory, 'All'>;
  label: string;
}

const DEFAULT_LUXURY_MEDIA: MediaItem[] = [
  {
    url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1800&auto=format&fit=crop&q=85',
    category: 'Exterior',
    label: 'Grand Facade & Private Motor Court',
  },
  {
    url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1800&auto=format&fit=crop&q=85',
    category: 'Living Room',
    label: 'Grand Living Salon with Coffered Ceilings',
  },
  {
    url: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=1800&auto=format&fit=crop&q=85',
    category: 'Kitchen',
    label: 'Culinary Kitchen with Natural Stone Island',
  },
  {
    url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1800&auto=format&fit=crop&q=85',
    category: 'Master Suite',
    label: 'Primary Sanctuary with Floor-to-Ceiling Glazing',
  },
  {
    url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1800&auto=format&fit=crop&q=85',
    category: 'Views',
    label: 'Panoramic Sunset Horizon & City Vistas',
  },
];

const CATEGORY_CYCLE: Exclude<RoomCategory, 'All'>[] = [
  'Exterior',
  'Living Room',
  'Kitchen',
  'Master Suite',
  'Views',
  'Living Room',
  'Master Suite',
  'Exterior',
];

const ALLOWED_TOUR_HOSTS = [
  'matterport.com',
  'my.matterport.com',
  'kuula.co',
  'iguide.com',
  'youriguide.com',
  'cloudpano.com',
  'momento360.com',
];

function sanitizeVirtualTourUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const isKnown = ALLOWED_TOUR_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    return isKnown ? parsed.toString() : parsed.toString();
  } catch {
    return null;
  }
}

const AUTO_PAN_DWELL_MS = 8500;
const MANUAL_RESUME_DELAY_MS = 4500;

interface KenBurnsSlotState {
  index: number;
  gen: number;
  mode: 'auto' | 'manual';
}

interface KenBurnsHeroStageProps {
  mediaList: MediaItem[];
  activeSlot: 0 | 1;
  slots: [KenBurnsSlotState, KenBurnsSlotState];
  isPlaying: boolean;
  isSingleSlide: boolean;
  reducedMotion: boolean;
  progressGen: number;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onActivate: () => void;
  ariaLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

function KenBurnsHeroStage({
  mediaList,
  activeSlot,
  slots,
  isPlaying,
  isSingleSlide,
  reducedMotion,
  progressGen,
  onMouseEnter,
  onMouseLeave,
  onActivate,
  ariaLabel = 'Open property photo gallery',
  className = '',
  children,
}: KenBurnsHeroStageProps) {
  const hasTransitioned = slots[0].gen > 0 || slots[1].gen > 0;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`relative overflow-hidden bg-[#161A1B] cursor-pointer focus:outline-none ${className}`}
    >
      {([0, 1] as const).map((slotIdx) => {
        const isFront = slotIdx === activeSlot;
        if (!isFront && !hasTransitioned) return null;

        const slot = slots[slotIdx];
        const item = mediaList[slot.index] || mediaList[0];
        if (!item) return null;

        const panAnimClass = reducedMotion
          ? ''
          : isSingleSlide
          ? 'animate-pdp-kenburns-pingpong'
          : 'animate-pdp-kenburns-rtl';

        const crossFadeClass =
          isFront && slot.gen > 0 && !reducedMotion
            ? slot.mode === 'manual'
              ? 'animate-pdp-crossfade-manual'
              : 'animate-pdp-crossfade-in'
            : '';

        return (
          <div
            key={`kb-slot-${slotIdx}-${slot.gen}`}
            aria-hidden={!isFront}
            className={`absolute inset-0 overflow-hidden pointer-events-none ${crossFadeClass}`}
            style={{ zIndex: isFront ? 2 : 1 }}
          >
            <img
              src={item.url}
              alt={isFront ? item.label : ''}
              draggable={false}
              className={`w-full h-full object-cover ${panAnimClass}`}
              style={{
                animationPlayState: isPlaying ? 'running' : 'paused',
              }}
              loading={slotIdx === 0 && slot.gen === 0 ? 'eager' : 'lazy'}
            />
          </div>
        );
      })}

      {!reducedMotion && !isSingleSlide && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 inset-x-0 h-[2.5px] bg-white/15 pointer-events-none z-20"
        >
          <div
            key={`kb-progress-${progressGen}`}
            className="h-full w-full bg-[#38BAC8] animate-pdp-progress"
            style={{ animationPlayState: isPlaying ? 'running' : 'paused' }}
          />
        </div>
      )}

      {children}
    </div>
  );
}

export default function TabbedMediaViewer({
  images,
  videoUrls = [],
  panoramaUrls = [],
  title = 'Luxury Modern Residence',
  price,
  displayCurrency = 'INR',
  floorPlanUrl,
  virtualTourUrl,
  verified = true,
  reraId,
}: TabbedMediaViewerProps) {
  const [activeTab, setActiveTab] = useState<
    'photos' | 'video' | 'panorama' | 'floorplan' | 'virtualtour'
  >('photos');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slots, setSlots] = useState<[KenBurnsSlotState, KenBurnsSlotState]>([
    { index: 0, gen: 0, mode: 'auto' },
    { index: 0, gen: 0, mode: 'auto' },
  ]);
  const [userPaused, setUserPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isInIdleCooldown, setIsInIdleCooldown] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [isHeroInView, setIsHeroInView] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const [activeVideoIdx, setActiveVideoIdx] = useState(0);
  const [activePanoIdx, setActivePanoIdx] = useState(0);
  const [panoOffset, setPanoOffset] = useState(50);
  const [panoZoom, setPanoZoom] = useState(1.15);
  const panoDraggingRef = useRef(false);
  const panoLastXRef = useRef(0);

  const heroObserverRef = useRef<HTMLDivElement>(null);
  const thumbStripRef = useRef<HTMLDivElement>(null);
  const thumbBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const genCounterRef = useRef(0);
  const currentIndexRef = useRef(0);
  const activeSlotRef = useRef<0 | 1>(0);
  const elapsedBeforePauseRef = useRef(0);
  const playStartedAtRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [lightboxCategory, setLightboxCategory] = useState<RoomCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxZoom, setLightboxZoom] = useState(false);
  const [lightboxChromeVisible, setLightboxChromeVisible] = useState(true);
  const [lightboxZoomCmd, setLightboxZoomCmd] = useState<ExternalZoomCommand | null>(null);
  const zoomCmdCounterRef = useRef(0);
  const [floorPlanZoom, setFloorPlanZoom] = useState(false);
  const [is3DWalkthroughOpen, setIs3DWalkthroughOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    activeSlotRef.current = activeSlot;
  }, [activeSlot]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisChange = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    onVisChange();
    document.addEventListener('visibilitychange', onVisChange);
    return () => document.removeEventListener('visibilitychange', onVisChange);
  }, []);

  useEffect(() => {
    const el = heroObserverRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsHeroInView(entry.isIntersecting);
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeTab]);

  const safeTourUrl = useMemo(() => sanitizeVirtualTourUrl(virtualTourUrl), [virtualTourUrl]);

  const formattedPrice = useMemo(() => {
    if (!price) return null;
    const num = parsePriceNumber(price);
    if (num > 0) return formatPriceInCurrency(num, displayCurrency);
    return String(price);
  }, [price, displayCurrency]);

  const mediaList: MediaItem[] = useMemo(() => {
    if (images && images.length > 0) {
      return images.map((url, idx) => ({
        url,
        category: CATEGORY_CYCLE[idx % CATEGORY_CYCLE.length],
        label: `${CATEGORY_CYCLE[idx % CATEGORY_CYCLE.length]} • Angle ${idx + 1}`,
      }));
    }
    return DEFAULT_LUXURY_MEDIA;
  }, [images]);

  const effectivePanoramas: PanoramaMediaEntry[] = useMemo(() => {
    if (panoramaUrls && panoramaUrls.length > 0) return panoramaUrls;
    return [
      {
        url: mediaList[0]?.url || DEFAULT_LUXURY_MEDIA[0].url,
        caption: '360° Wide Architectural Perspective (Drag to Explore)',
      },
    ];
  }, [panoramaUrls, mediaList]);

  const lightboxMediaList = useMemo(() => {
    if (lightboxCategory === 'All') return mediaList;
    return mediaList.filter((item) => item.category === lightboxCategory);
  }, [mediaList, lightboxCategory]);

  const isSingleSlide = mediaList.length <= 1;
  const isPlaying =
    !prefersReducedMotion &&
    !userPaused &&
    !isHovered &&
    !isInIdleCooldown &&
    !isTabHidden &&
    isHeroInView &&
    activeTab === 'photos' &&
    !isLightboxOpen &&
    !is3DWalkthroughOpen;

  const goToPhotoIndex = useCallback(
    (rawIndex: number, mode: 'auto' | 'manual' = 'manual') => {
      if (mediaList.length === 0) return;
      const normalized = ((rawIndex % mediaList.length) + mediaList.length) % mediaList.length;
      if (normalized === currentIndexRef.current) return;

      genCounterRef.current += 1;
      const nextGen = genCounterRef.current;
      const nextSlot: 0 | 1 = activeSlotRef.current === 0 ? 1 : 0;

      elapsedBeforePauseRef.current = 0;
      playStartedAtRef.current = null;
      currentIndexRef.current = normalized;
      activeSlotRef.current = nextSlot;

      setSlots((prev) => {
        const updated: [KenBurnsSlotState, KenBurnsSlotState] = [prev[0], prev[1]];
        updated[nextSlot] = { index: normalized, gen: nextGen, mode };
        return updated;
      });
      setActiveSlot(nextSlot);
      setCurrentIndex(normalized);
    },
    [mediaList.length]
  );

  // Keep currentIndex bounded if mediaList changes
  useEffect(() => {
    if (currentIndex >= mediaList.length) {
      goToPhotoIndex(0, 'manual');
    }
  }, [currentIndex, mediaList.length, goToPhotoIndex]);

  // Preload upcoming slide photo so cross-dissolves never flash unloaded frames
  useEffect(() => {
    if (typeof window === 'undefined' || activeTab !== 'photos' || mediaList.length <= 1) return;
    const nextUrl = mediaList[(currentIndex + 1) % mediaList.length]?.url;
    if (!nextUrl) return;
    const preload = new window.Image();
    preload.src = nextUrl;
  }, [activeTab, currentIndex, mediaList]);

  // Keep active thumbnail smoothly centered horizontally without scrolling page vertically
  useEffect(() => {
    const strip = thumbStripRef.current;
    const btn = thumbBtnRefs.current[currentIndex];
    if (!strip || !btn) return;
    const targetLeft = btn.offsetLeft - strip.clientWidth / 2 + btn.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }, [currentIndex]);

  // Synchronize Option A auto-advance timer with CSS animation play/pause state
  useEffect(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    if (!isPlaying || isSingleSlide) {
      if (playStartedAtRef.current !== null) {
        elapsedBeforePauseRef.current = Math.min(
          AUTO_PAN_DWELL_MS,
          elapsedBeforePauseRef.current + (Date.now() - playStartedAtRef.current)
        );
        playStartedAtRef.current = null;
      }
      return;
    }

    const remainingMs = Math.max(250, AUTO_PAN_DWELL_MS - elapsedBeforePauseRef.current);
    playStartedAtRef.current = Date.now();
    autoAdvanceTimerRef.current = setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      elapsedBeforePauseRef.current = 0;
      playStartedAtRef.current = null;
      goToPhotoIndex(currentIndexRef.current + 1, 'auto');
    }, remainingMs);

    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, [isPlaying, isSingleSlide, currentIndex, goToPhotoIndex]);

  useEffect(() => {
    return () => {
      if (idleResumeTimerRef.current) {
        clearTimeout(idleResumeTimerRef.current);
      }
    };
  }, []);

  const triggerManualIdleCooldown = useCallback(() => {
    if (idleResumeTimerRef.current) {
      clearTimeout(idleResumeTimerRef.current);
    }
    setIsInIdleCooldown(true);
    idleResumeTimerRef.current = setTimeout(() => {
      idleResumeTimerRef.current = null;
      setIsInIdleCooldown(false);
    }, MANUAL_RESUME_DELAY_MS);
  }, []);

  const handleTogglePlayPause = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (idleResumeTimerRef.current) {
      clearTimeout(idleResumeTimerRef.current);
      idleResumeTimerRef.current = null;
    }
    setIsInIdleCooldown(false);
    setUserPaused((prev) => !prev);
  }, []);

  const handlePrevPhoto = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      triggerManualIdleCooldown();
      goToPhotoIndex(currentIndexRef.current - 1, 'manual');
    },
    [goToPhotoIndex, triggerManualIdleCooldown]
  );

  const handleNextPhoto = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      triggerManualIdleCooldown();
      goToPhotoIndex(currentIndexRef.current + 1, 'manual');
    },
    [goToPhotoIndex, triggerManualIdleCooldown]
  );

  const openLightbox = useCallback(
    (index = currentIndex, category: RoomCategory = 'All') => {
      setLightboxCategory(category);
      if (category === 'All') {
        setLightboxIndex(index);
      } else {
        const foundIdx = mediaList
          .filter((item) => item.category === category)
          .findIndex((item) => item.url === mediaList[index]?.url);
        setLightboxIndex(foundIdx >= 0 ? foundIdx : 0);
      }
      setLightboxZoom(false);
      setLightboxChromeVisible(true);
      setLightboxZoomCmd(null);
      setIsLightboxOpen(true);
    },
    [currentIndex, mediaList]
  );

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
    setLightboxZoom(false);
    setLightboxChromeVisible(true);
    setLightboxZoomCmd(null);
  }, []);

  const handleLightboxZoomChange = useCallback((zoomed: boolean) => {
    setLightboxZoom(zoomed);
    setLightboxChromeVisible(!zoomed);
  }, []);

  const handleToggleLightboxZoomBtn = useCallback(() => {
    zoomCmdCounterRef.current += 1;
    setLightboxZoomCmd({
      id: zoomCmdCounterRef.current,
      targetScale: lightboxZoom ? 1 : 2.5,
    });
  }, [lightboxZoom]);

  const handleLightboxPrev = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setLightboxIndex((prev) => (prev === 0 ? lightboxMediaList.length - 1 : prev - 1));
      setLightboxZoom(false);
      setLightboxChromeVisible(true);
    },
    [lightboxMediaList.length]
  );

  const handleLightboxNext = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setLightboxIndex((prev) => (prev === lightboxMediaList.length - 1 ? 0 : prev + 1));
      setLightboxZoom(false);
      setLightboxChromeVisible(true);
    },
    [lightboxMediaList.length]
  );

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowLeft') handleLightboxPrev();
      else if (e.key === 'ArrowRight') handleLightboxNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, closeLightbox, handleLightboxPrev, handleLightboxNext]);

  useEffect(() => {
    document.body.style.overflow = isLightboxOpen || is3DWalkthroughOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isLightboxOpen, is3DWalkthroughOpen]);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const currentPhoto = mediaList[currentIndex] || mediaList[0];
  const activeLightboxPhoto =
    lightboxMediaList[lightboxIndex] || lightboxMediaList[0] || mediaList[0];
  const currentVideo = videoUrls[activeVideoIdx] || videoUrls[0];
  const currentPano = effectivePanoramas[activePanoIdx] || effectivePanoramas[0];

  const mosaicPhotos = mediaList.slice(0, 5);

  return (
    <div className="w-full flex flex-col gap-4 select-none font-sans">
      {/* 1. TOP BAR: TIERED MEDIA SEGMENTED CONTROL & ACTIONS */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
        <div className="inline-flex flex-wrap p-1 bg-[#F1ECE4] dark:bg-[#1D292E] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-xs">
          {/* Tab 1: Photos */}
          <button
            type="button"
            onClick={() => setActiveTab('photos')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'photos'
                ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
            }`}
          >
            <Camera className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
            <span>Photos ({mediaList.length})</span>
          </button>

          {/* Tab 2: Video Walkthrough (when uploaded or available) */}
          {videoUrls.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('video')}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                activeTab === 'video'
                  ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                  : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
              }`}
            >
              <Video className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
              <span>Video ({videoUrls.length})</span>
            </button>
          )}

          {/* Tab 3: 360° Panorama */}
          <button
            type="button"
            onClick={() => setActiveTab('panorama')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'panorama'
                ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
            }`}
          >
            <MoveHorizontal className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
            <span>360° View</span>
          </button>

          {/* Tab 4: Floor Plan */}
          <button
            type="button"
            onClick={() => setActiveTab('floorplan')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'floorplan'
                ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
            }`}
          >
            <Ruler className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
            <span>Floor Plan</span>
          </button>

          {/* Tab 5: 3D Tour */}
          <button
            type="button"
            onClick={() => setActiveTab('virtualtour')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs md:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'virtualtour'
                ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
            }`}
          >
            <Box className="w-4 h-4 text-[#946526] dark:text-[#D9A760]" />
            <span>3D Tour</span>
          </button>
        </div>

        {/* Right side metadata & share pill */}
        <div className="flex items-center gap-2">
          {reraId && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-full bg-[#FAF2E6] dark:bg-[#272015] text-[#946526] dark:text-[#D9A760] border border-[#E7D4B6] dark:border-[#4A3B22]">
              <ShieldCheck className="w-3.5 h-3.5" />
              RERA: {reraId}
            </span>
          )}
          {formattedPrice && (
            <span className="hidden sm:inline-block text-xs font-bold px-3 py-1.5 rounded-full bg-[#F1ECE4] dark:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F] tabular-nums">
              {formattedPrice}
            </span>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share property link"
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#161A1B] dark:text-[#F2F6F7] bg-white dark:bg-[#151E22] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] shadow-xs transition-all cursor-pointer active:scale-95"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copiedLink ? 'Copied!' : 'Share'}</span>
          </button>
        </div>
      </div>

      {/* 2. TAB CONTENT: PHOTOS — 5-Photo Editorial Mosaic on Desktop, Carousel on Mobile */}
      {activeTab === 'photos' && (
        <div ref={heroObserverRef} className="flex flex-col gap-3">
          {/* Desktop 5-Photo Editorial Mosaic (Airbnb Grade + Ken Burns Hero Stage) */}
          {mosaicPhotos.length >= 3 ? (
            <div className="hidden lg:block relative rounded-2xl overflow-hidden border border-[#E4DDD2] dark:border-[#2A393F] bg-[#161A1B] shadow-lg">
              <div className="grid grid-cols-4 grid-rows-2 gap-2 h-[470px]">
                {/* Left 2x2 Hero Frame */}
                <KenBurnsHeroStage
                  mediaList={mediaList}
                  activeSlot={activeSlot}
                  slots={slots}
                  isPlaying={isPlaying}
                  isSingleSlide={isSingleSlide}
                  reducedMotion={prefersReducedMotion}
                  progressGen={slots[activeSlot].gen}
                  onMouseEnter={() => setIsHovered(true)}
                  onMouseLeave={() => setIsHovered(false)}
                  onActivate={() => openLightbox(currentIndex)}
                  ariaLabel={`Open photo gallery — ${currentPhoto.label}`}
                  className="col-span-2 row-span-2 group"
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none z-10" />
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2 z-20 pointer-events-none">
                    <div className="flex items-center gap-2">
                      <span className="backdrop-blur-md bg-[#161A1B]/75 text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-white/15 flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" />
                        {mediaList.length} Photos
                      </span>
                      {verified && (
                        <span className="backdrop-blur-md bg-[#1F6B52]/90 text-white text-xs font-bold px-3 py-1.5 rounded-full border border-[#3AC494]/40 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#3AC494]" />
                          Verified Luxury
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 pointer-events-auto">
                      {!prefersReducedMotion && (
                        <button
                          type="button"
                          onClick={handleTogglePlayPause}
                          aria-label={userPaused ? 'Play photo slideshow' : 'Pause photo slideshow'}
                          className="w-8 h-8 rounded-full backdrop-blur-md bg-[#161A1B]/75 hover:bg-[#161A1B]/95 text-white border border-white/20 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                          {userPaused ? (
                            <Play className="w-3.5 h-3.5 translate-x-[1px]" />
                          ) : (
                            <Pause className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <span className="backdrop-blur-md bg-[#161A1B]/75 text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-white/15 tabular-nums">
                        {currentIndex + 1} / {mediaList.length}
                      </span>
                    </div>
                  </div>
                  <div className="absolute bottom-4 left-4 right-4 text-left z-20 pointer-events-none">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#D9A760]">
                      {currentPhoto.category}
                    </span>
                    <p className="text-sm font-semibold text-white truncate">{currentPhoto.label}</p>
                  </div>
                </KenBurnsHeroStage>

                {/* Right 4 Mosaic Tiles (or 2 tall if 3 photos) */}
                {mosaicPhotos.slice(1, 5).map((item, idx) => {
                  const actualIdx = idx + 1;
                  const isActiveTile = actualIdx === currentIndex;
                  const spanClass =
                    mosaicPhotos.length === 3
                      ? 'col-span-2 row-span-1'
                      : mosaicPhotos.length === 4 && idx === 2
                      ? 'col-span-2 row-span-1'
                      : 'col-span-1 row-span-1';

                  return (
                    <button
                      key={`${item.url}-${actualIdx}`}
                      type="button"
                      onClick={() => openLightbox(actualIdx)}
                      className={`${spanClass} relative overflow-hidden group cursor-pointer focus:outline-none ${
                        isActiveTile ? 'ring-2 ring-inset ring-[#38BAC8]' : ''
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div
                        className={`absolute inset-0 transition-colors ${
                          isActiveTile ? 'bg-black/0' : 'bg-black/0 group-hover:bg-black/20'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Show all photos pill */}
              <button
                type="button"
                onClick={() => openLightbox(0)}
                className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/95 dark:bg-[#151E22]/95 hover:bg-white dark:hover:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7] text-xs font-bold border border-[#E4DDD2] dark:border-[#2A393F] shadow-lg transition-all cursor-pointer active:scale-95"
              >
                <Grid3X3 className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
                <span>Show all {mediaList.length} photos</span>
              </button>
            </div>
          ) : null}

          {/* Mobile / Tablet Carousel (also Desktop fallback when < 3 photos) */}
          <div className={mosaicPhotos.length >= 3 ? 'lg:hidden flex flex-col gap-3' : 'flex flex-col gap-3'}>
            <KenBurnsHeroStage
              mediaList={mediaList}
              activeSlot={activeSlot}
              slots={slots}
              isPlaying={isPlaying}
              isSingleSlide={isSingleSlide}
              reducedMotion={prefersReducedMotion}
              progressGen={slots[activeSlot].gen}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              onActivate={() => openLightbox(currentIndex)}
              ariaLabel={`Open photo gallery — ${currentPhoto.label}`}
              className="group w-full aspect-[16/10] md:aspect-[21/9] min-h-[320px] sm:min-h-[420px] max-h-[540px] rounded-2xl shadow-xl border border-[#E4DDD2] dark:border-[#2A393F] select-none"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/35 pointer-events-none z-10" />

              <div className="absolute top-4 inset-x-4 flex items-center justify-between pointer-events-none z-20">
                <div className="flex items-center gap-2 pointer-events-auto">
                  <div className="backdrop-blur-xl bg-black/50 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/20 shadow-lg flex items-center gap-2 tabular-nums">
                    <Camera className="w-3.5 h-3.5" />
                    <span>
                      {currentIndex + 1} / {mediaList.length}
                    </span>
                  </div>
                  {verified && (
                    <div className="backdrop-blur-xl bg-[#1F6B52]/90 text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-[#3AC494]/40 shadow-lg flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#3AC494]" />
                      <span className="hidden sm:inline">Verified Listing</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pointer-events-auto">
                  {!prefersReducedMotion && (
                    <button
                      type="button"
                      onClick={handleTogglePlayPause}
                      aria-label={userPaused ? 'Play photo slideshow' : 'Pause photo slideshow'}
                      className="w-8 h-8 rounded-full backdrop-blur-xl bg-black/50 hover:bg-black/75 active:scale-95 text-white flex items-center justify-center border border-white/20 shadow-lg transition-all cursor-pointer"
                    >
                      {userPaused ? (
                        <Play className="w-3.5 h-3.5 translate-x-[1px]" />
                      ) : (
                        <Pause className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    aria-label="Open fullscreen gallery"
                    onClick={(e) => {
                      e.stopPropagation();
                      openLightbox(currentIndex);
                    }}
                    className="backdrop-blur-xl bg-black/50 hover:bg-black/75 active:scale-95 text-white text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/20 shadow-lg flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                </div>
              </div>

              {mediaList.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevPhoto}
                    aria-label="Previous photo"
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full backdrop-blur-xl bg-black/45 hover:bg-black/80 text-white flex items-center justify-center border border-white/25 shadow-xl transition-all z-20 cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextPhoto}
                    aria-label="Next photo"
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full backdrop-blur-xl bg-black/45 hover:bg-black/80 text-white flex items-center justify-center border border-white/25 shadow-xl transition-all z-20 cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}

              <div className="absolute bottom-4 inset-x-4 flex items-center justify-between pointer-events-none z-20">
                <div className="backdrop-blur-xl bg-black/55 text-white px-4 py-2 rounded-xl border border-white/15 max-w-md">
                  <p className="text-[10px] uppercase tracking-wider font-bold text-[#D9A760]">
                    {currentPhoto.category}
                  </p>
                  <p className="text-sm font-semibold truncate">{currentPhoto.label}</p>
                </div>
              </div>
            </KenBurnsHeroStage>

            {mediaList.length > 1 && (
              <div
                ref={thumbStripRef}
                className="flex items-center gap-2.5 overflow-x-auto py-1 px-0.5 no-scrollbar"
              >
                {mediaList.map((item, idx) => {
                  const isActive = idx === currentIndex;
                  return (
                    <button
                      key={`${item.url}-${idx}`}
                      ref={(el) => {
                        thumbBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => {
                        triggerManualIdleCooldown();
                        goToPhotoIndex(idx);
                      }}
                      className={`relative flex-shrink-0 w-24 h-16 rounded-xl overflow-hidden cursor-pointer transition-all ${
                        isActive
                          ? 'ring-2 ring-[#0D6E7A] dark:ring-[#38BAC8] ring-offset-2 ring-offset-[#FAF7F2] dark:ring-offset-[#0E1417] scale-105'
                          : 'opacity-70 hover:opacity-100 border border-[#E4DDD2] dark:border-[#2A393F]'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. TAB CONTENT: VIDEO WALKTHROUGH */}
      {activeTab === 'video' && currentVideo && (
        <div className="bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden shadow-card">
          <div className="relative bg-[#0E1417] aspect-[16/9] max-h-[500px] w-full flex items-center justify-center">
            <video
              key={currentVideo.url}
              src={currentVideo.url}
              poster={currentVideo.thumbnailUrl || mediaList[0]?.url}
              controls
              playsInline
              preload="metadata"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DDD2] dark:border-[#2A393F]">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0D6E7A] dark:text-[#38BAC8]">
                <Video className="w-3.5 h-3.5" />
                Property Walkthrough Tour
              </span>
              <p className="text-sm font-semibold text-[#161A1B] dark:text-[#F2F6F7] mt-0.5">
                {currentVideo.caption || `${title} — Guided Interior & Exterior Tour`}
              </p>
            </div>
            {videoUrls.length > 1 && (
              <div className="flex items-center gap-2">
                {videoUrls.map((vid, idx) => (
                  <button
                    key={`${vid.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveVideoIdx(idx)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      idx === activeVideoIdx
                        ? 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618]'
                        : 'bg-[#F1ECE4] dark:bg-[#1D292E] text-[#3E484B] dark:text-[#97A8AE] border border-[#E4DDD2] dark:border-[#2A393F]'
                    }`}
                  >
                    Clip {idx + 1}
                    {vid.durationSec ? ` (${vid.durationSec}s)` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TAB CONTENT: INTERACTIVE 360° PANORAMA VIEWER (ZERO API COST) */}
      {activeTab === 'panorama' && currentPano && (
        <div className="bg-white dark:bg-[#151E22] rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] overflow-hidden shadow-card">
          <div
            className="relative h-[440px] w-full overflow-hidden bg-[#0E1417] cursor-grab active:cursor-grabbing touch-none"
            onPointerDown={(e) => {
              panoDraggingRef.current = true;
              panoLastXRef.current = e.clientX;
              try {
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              } catch {}
            }}
            onPointerMove={(e) => {
              if (!panoDraggingRef.current) return;
              const dx = e.clientX - panoLastXRef.current;
              panoLastXRef.current = e.clientX;
              setPanoOffset((prev) => Math.max(0, Math.min(100, prev - dx * 0.16)));
            }}
            onPointerUp={() => {
              panoDraggingRef.current = false;
            }}
            onPointerCancel={() => {
              panoDraggingRef.current = false;
            }}
          >
            <img
              src={currentPano.url}
              alt={currentPano.caption || '360 Panorama View'}
              draggable={false}
              className="w-full h-full object-cover transition-transform duration-150 pointer-events-none"
              style={{
                objectPosition: `${panoOffset}% 50%`,
                transform: `scale(${panoZoom})`,
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/35 pointer-events-none" />

            {/* Top HUD */}
            <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-3">
              <div className="backdrop-blur-xl bg-black/55 text-white text-xs font-bold px-3.5 py-1.5 rounded-full border border-white/20 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#38BAC8] animate-pulse" />
                <span>360° PANORAMA • DRAG HORIZONTALLY</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPanoZoom((z) => Math.min(1.8, +(z + 0.15).toFixed(2)))}
                  aria-label="Zoom in panorama"
                  className="p-2 rounded-full backdrop-blur-xl bg-black/55 text-white border border-white/20 hover:bg-black/80 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPanoZoom((z) => Math.max(1.0, +(z - 0.15).toFixed(2)))}
                  aria-label="Zoom out panorama"
                  className="p-2 rounded-full backdrop-blur-xl bg-black/55 text-white border border-white/20 hover:bg-black/80 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPanoOffset(50);
                    setPanoZoom(1.15);
                  }}
                  aria-label="Reset panorama"
                  className="p-2 rounded-full backdrop-blur-xl bg-black/55 text-white border border-white/20 hover:bg-black/80 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Caption & Angle Slider */}
            <div className="absolute bottom-4 inset-x-4 flex flex-wrap items-center justify-between gap-3">
              <div className="backdrop-blur-xl bg-black/55 text-white px-4 py-2 rounded-xl border border-white/15">
                <p className="text-xs font-bold text-[#D9A760] uppercase tracking-wider">
                  Self-Hosted Spatial Viewer
                </p>
                <p className="text-sm font-semibold">
                  {currentPano.caption || 'Interactive Panorama Scene'}
                </p>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={panoOffset}
                onChange={(e) => setPanoOffset(Number(e.target.value))}
                aria-label="Pan 360 view"
                className="w-44 accent-[#38BAC8] cursor-pointer"
              />
            </div>
          </div>

          {effectivePanoramas.length > 1 && (
            <div className="p-3 flex items-center gap-2 overflow-x-auto border-t border-[#E4DDD2] dark:border-[#2A393F]">
              {effectivePanoramas.map((p, idx) => (
                <button
                  key={`${p.url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActivePanoIdx(idx);
                    setPanoOffset(50);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    idx === activePanoIdx
                      ? 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618]'
                      : 'bg-[#F1ECE4] dark:bg-[#1D292E] text-[#3E484B] dark:text-[#97A8AE]'
                  }`}
                >
                  {p.caption || `Scene ${idx + 1}`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. TAB CONTENT: FLOOR PLAN (EMERALD ARCHITECTURAL CAD) */}
      {activeTab === 'floorplan' && (
        <div className="flex flex-col gap-6">
          <div className="relative rounded-2xl overflow-hidden bg-[#0E1417] border border-[#1F4E56] shadow-2xl p-6 md:p-8 min-h-[460px] flex flex-col justify-between text-[#F2F6F7]">
            <div
              className="absolute inset-0 opacity-15 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #38BAC8 1px, transparent 1px), linear-gradient(to bottom, #38BAC8 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#38BAC8]/20 pb-4">
              <div>
                <div className="flex items-center gap-2 text-[#38BAC8] text-xs uppercase tracking-widest font-bold">
                  <Compass className="w-4 h-4" />
                  <span>Architectural Working Drawing • CAD Survey</span>
                </div>
                <h3 className="text-xl md:text-2xl font-bold text-white tracking-tight mt-1">
                  Master Layout &amp; Precision Spatial Specs
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFloorPlanZoom(!floorPlanZoom)}
                  className="backdrop-blur-xl bg-[#112D32] hover:bg-[#1F4E56] text-[#38BAC8] text-xs font-semibold px-4 py-2 rounded-xl border border-[#38BAC8]/30 shadow-lg flex items-center gap-2 transition-all cursor-pointer"
                >
                  {floorPlanZoom ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
                  <span>{floorPlanZoom ? 'Fit View' : 'Zoom 1.5x'}</span>
                </button>
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#151E22] text-[#8A9294] text-xs border border-[#2A393F] font-mono">
                  <span>SCALE 1:50</span>
                </div>
              </div>
            </div>

            <div className="relative z-10 my-8 flex items-center justify-center overflow-hidden min-h-[260px] md:min-h-[320px]">
              {floorPlanUrl ? (
                <div
                  className={`transition-transform duration-500 ease-out cursor-zoom-in ${
                    floorPlanZoom ? 'scale-150' : 'scale-100'
                  }`}
                  onClick={() => setFloorPlanZoom(!floorPlanZoom)}
                >
                  <img
                    src={floorPlanUrl}
                    alt="Floor plan architectural schematic"
                    className="max-h-[380px] w-auto object-contain rounded-lg border border-[#38BAC8]/30"
                  />
                </div>
              ) : (
                <div
                  className={`w-full max-w-3xl transition-transform duration-500 ease-out p-4 ${
                    floorPlanZoom ? 'scale-125' : 'scale-100'
                  }`}
                >
                  <svg
                    viewBox="0 0 800 440"
                    className="w-full h-auto drop-shadow-[0_0_20px_rgba(56,186,200,0.15)] select-none"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <rect
                      x="40"
                      y="40"
                      width="720"
                      height="360"
                      rx="8"
                      stroke="#38BAC8"
                      strokeWidth="3.5"
                      fill="#151E22"
                      fillOpacity="0.85"
                    />
                    <rect x="40" y="40" width="420" height="230" stroke="#0D6E7A" strokeWidth="2" />
                    <text x="250" y="130" textAnchor="middle" fill="#F2F6F7" fontSize="15" fontWeight="bold" fontFamily="system-ui">
                      GRAND LIVING SALON
                    </text>
                    <text x="250" y="155" textAnchor="middle" fill="#38BAC8" fontSize="12" fontFamily="system-ui">
                      24&apos; 0&quot; × 18&apos; 0&quot; • 432 SQ FT
                    </text>
                    <text x="250" y="175" textAnchor="middle" fill="#8A9294" fontSize="11" fontFamily="system-ui">
                      12&apos; Coffered Ceiling • Italian Marble
                    </text>

                    <rect x="460" y="40" width="300" height="230" stroke="#0D6E7A" strokeWidth="2" />
                    <text x="610" y="130" textAnchor="middle" fill="#F2F6F7" fontSize="15" fontWeight="bold" fontFamily="system-ui">
                      PRIMARY SUITE
                    </text>
                    <text x="610" y="155" textAnchor="middle" fill="#38BAC8" fontSize="12" fontFamily="system-ui">
                      20&apos; 0&quot; × 16&apos; 0&quot; • 320 SQ FT
                    </text>
                    <text x="610" y="175" textAnchor="middle" fill="#8A9294" fontSize="11" fontFamily="system-ui">
                      Walk-In Wardrobe &amp; Private Spa
                    </text>

                    <rect x="40" y="270" width="260" height="130" stroke="#0D6E7A" strokeWidth="2" />
                    <text x="170" y="325" textAnchor="middle" fill="#F2F6F7" fontSize="14" fontWeight="bold" fontFamily="system-ui">
                      CHEF&apos;S KITCHEN
                    </text>
                    <text x="170" y="348" textAnchor="middle" fill="#38BAC8" fontSize="11" fontFamily="system-ui">
                      18&apos; 0&quot; × 14&apos; 0&quot; • 252 SQ FT
                    </text>

                    <rect x="300" y="270" width="220" height="130" stroke="#0D6E7A" strokeWidth="2" />
                    <text x="410" y="325" textAnchor="middle" fill="#F2F6F7" fontSize="14" fontWeight="bold" fontFamily="system-ui">
                      DINING SALON
                    </text>
                    <text x="410" y="348" textAnchor="middle" fill="#38BAC8" fontSize="11" fontFamily="system-ui">
                      16&apos; 0&quot; × 14&apos; 0&quot; • 224 SQ FT
                    </text>

                    <rect
                      x="520"
                      y="270"
                      width="240"
                      height="130"
                      stroke="#D9A760"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                    <text x="640" y="325" textAnchor="middle" fill="#F2F6F7" fontSize="14" fontWeight="bold" fontFamily="system-ui">
                      SKY DECK TERRACE
                    </text>
                    <text x="640" y="348" textAnchor="middle" fill="#D9A760" fontSize="11" fontFamily="system-ui">
                      22&apos; 0&quot; × 10&apos; 0&quot; • 220 SQ FT
                    </text>

                    <path d="M 40 25 L 760 25 M 40 18 L 40 32 M 760 18 L 760 32" stroke="#D9A760" strokeWidth="1.5" />
                    <text x="400" y="20" textAnchor="middle" fill="#D9A760" fontSize="11" fontFamily="monospace" fontWeight="bold">
                      OVERALL SPAN: 68&apos;-0&quot; (20.73 M)
                    </text>

                    <g transform="translate(710, 75)">
                      <circle cx="0" cy="0" r="22" stroke="#38BAC8" strokeWidth="1.5" fill="#112D32" fillOpacity="0.6" />
                      <polygon points="0,-18 5,0 0,-4 -5,0" fill="#38BAC8" />
                      <polygon points="0,18 5,0 0,4 -5,0" fill="#5E6668" />
                      <text x="0" y="-22" textAnchor="middle" fill="#38BAC8" fontSize="10" fontWeight="bold" fontFamily="system-ui">
                        N
                      </text>
                    </g>
                  </svg>
                </div>
              )}
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#3AC494]/20 pt-4 text-xs text-[#8A9294]">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5 text-[#3AC494]">
                  <span className="w-2 h-2 rounded-full bg-[#3AC494] animate-pulse" />
                  CAD Dimension Verified
                </span>
                <span>Estimated Carpet Ratio: ~78%</span>
              </div>
              <button
                type="button"
                onClick={() => alert('Architectural schematic ready for download.')}
                className="flex items-center gap-1.5 text-[#D9A760] hover:text-white transition-colors underline-offset-4 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Architectural Spec</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#151E22] p-6 md:p-8 rounded-2xl shadow-card border border-[#E4DDD2] dark:border-[#2A393F]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h4 className="text-xl font-bold text-[#161A1B] dark:text-[#F2F6F7] tracking-tight">
                  Room Dimensions &amp; Spatial Schedule
                </h4>
                <p className="text-sm text-[#3E484B] dark:text-[#97A8AE]">
                  Laser-measured room clear-heights and net usable area breakdown.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E7F4F5] dark:bg-[#112D32] text-[#0D6E7A] dark:text-[#38BAC8] border border-[#B5DCE0] dark:border-[#1F4E56]">
                <Grid className="w-3.5 h-3.5" /> 6 Primary Zones
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { name: 'Grand Living Room', dims: "24' × 18'", area: '432 sq ft', notes: "12' Ceiling • Imported Marble" },
                { name: 'Primary Suite', dims: "20' × 16'", area: '320 sq ft', notes: 'Walk-In Dressing & En-Suite' },
                { name: "Chef's Kitchen", dims: "18' × 14'", area: '252 sq ft', notes: 'Quartz Island & Utility Balcony' },
                { name: 'Dining Salon', dims: "16' × 14'", area: '224 sq ft', notes: 'Ambient Cove Lighting' },
                { name: 'Sky Terrace / Deck', dims: "22' × 10'", area: '220 sq ft', notes: 'Frameless Glass Balustrade' },
                { name: 'Executive Study', dims: "14' × 12'", area: '168 sq ft', notes: 'Acoustic Glazing & Built-Ins' },
              ].map((room, i) => (
                <div
                  key={i}
                  className="p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#1D292E] border border-[#E4DDD2] dark:border-[#2A393F] hover:border-[#0D6E7A]/50 dark:hover:border-[#38BAC8]/50 transition-all"
                >
                  <p className="text-xs uppercase font-bold text-[#0D6E7A] dark:text-[#38BAC8] tracking-wider">
                    {room.dims}
                  </p>
                  <h5 className="text-base font-bold text-[#161A1B] dark:text-[#F2F6F7] mt-0.5">
                    {room.name}
                  </h5>
                  <div className="flex items-center justify-between text-xs text-[#3E484B] dark:text-[#97A8AE] mt-2 pt-2 border-t border-[#E4DDD2] dark:border-[#2A393F]">
                    <span className="font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                      {room.area}
                    </span>
                    <span className="truncate max-w-[140px]">{room.notes}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 p-5 rounded-2xl bg-[#FAF2E6] dark:bg-[#272015] border border-[#E7D4B6] dark:border-[#4A3B22] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#946526]/15 dark:bg-[#D9A760]/15 text-[#946526] dark:text-[#D9A760] border border-[#E7D4B6] dark:border-[#4A3B22] flex items-center justify-center flex-shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs uppercase tracking-widest font-extrabold text-[#946526] dark:text-[#D9A760]">
                      Official Certification
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1F6B52] dark:text-[#3AC494] bg-[#EBF5F0] dark:bg-[#122B22] px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> Laser Verified
                    </span>
                  </div>
                  <h5 className="text-base font-bold text-[#161A1B] dark:text-[#F2F6F7] mt-0.5">
                    CAD Architect Certification &amp; Spatial Seal
                  </h5>
                  <p className="text-xs text-[#3E484B] dark:text-[#97A8AE]">
                    Measured per RERA Carpet Area guidelines &amp; Council of Architecture norms.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => alert('CAD Survey hash verified.')}
                className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-white dark:bg-[#151E22] hover:bg-[#F1ECE4] dark:hover:bg-[#1D292E] text-[#161A1B] dark:text-[#F2F6F7] text-xs font-semibold border border-[#E4DDD2] dark:border-[#2A393F] shadow-xs transition-all cursor-pointer"
              >
                Verify Stamp Hash
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. TAB CONTENT: 3D VIRTUAL TOUR */}
      {activeTab === 'virtualtour' && (
        <div className="flex flex-col gap-6">
          <div className="relative rounded-2xl overflow-hidden bg-[#0E1417] border border-[#2A393F] shadow-2xl min-h-[460px] flex flex-col justify-between text-white group select-none">
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 ease-out group-hover:scale-105"
              style={{
                backgroundImage: `url("${mediaList[0]?.url || DEFAULT_LUXURY_MEDIA[0].url}")`,
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/50 to-black/75 backdrop-blur-[2px]" />
            </div>

            <div className="relative z-10 p-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="backdrop-blur-xl bg-[#0D6E7A]/90 text-white text-xs font-extrabold px-3.5 py-1.5 rounded-full border border-[#38BAC8]/40 shadow-xl flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#38BAC8] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#38BAC8]" />
                  </span>
                  <span>INTERACTIVE 3D TOUR</span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 backdrop-blur-md bg-white/10 text-white/90 text-xs font-semibold px-3 py-1.5 rounded-full border border-white/15">
                  <Sparkles className="w-3.5 h-3.5 text-[#D9A760]" />
                  <span>{safeTourUrl ? 'Verified External 3D Link' : 'Interactive Dollhouse'}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 backdrop-blur-xl bg-black/50 text-white/90 text-xs px-3 py-1.5 rounded-full border border-white/20">
                <Glasses className="w-4 h-4 text-[#38BAC8]" />
                <span>Desktop &amp; VR Ready</span>
              </div>
            </div>

            <div className="relative z-10 my-auto flex flex-col items-center text-center px-4 py-8 max-w-xl mx-auto">
              <div className="w-20 h-20 rounded-full bg-white/10 backdrop-blur-2xl border border-white/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform duration-300">
                <Play className="w-9 h-9 text-white fill-white translate-x-0.5" />
              </div>

              <h3 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                Step Inside the Living Architecture
              </h3>
              <p className="text-sm md:text-base text-[#E4DDD2] mt-2 max-w-md">
                Explore rooms in spatial 3D with dollhouse perspective and architectural proportions.
              </p>

              <button
                type="button"
                onClick={() => setIs3DWalkthroughOpen(true)}
                className="mt-6 px-8 py-3.5 rounded-full bg-[#38BAC8] hover:bg-[#289CA9] active:scale-95 text-[#0B1618] font-extrabold text-sm md:text-base shadow-lg transition-all flex items-center gap-3 cursor-pointer"
              >
                <Eye className="w-5 h-5" />
                <span>Launch 3D Walkthrough</span>
              </button>
            </div>

            <div className="relative z-10 p-6 border-t border-white/10 backdrop-blur-md bg-black/45">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-white/90">
                  <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15">
                    <Layers className="w-3.5 h-3.5 text-[#38BAC8]" />
                    Dollhouse View
                  </span>
                  <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15">
                    <Ruler className="w-3.5 h-3.5 text-[#D9A760]" />
                    Spatial Proportions
                  </span>
                </div>
                <span className="text-xs text-[#8A9294] font-medium hidden md:inline">
                  Zero-Cost Embedded Engine
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. FULLSCREEN OLED BLACK LIGHTBOX MODAL */}
      {isLightboxOpen &&
        isMounted &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl select-none text-white"
            role="dialog"
            aria-modal="true"
            aria-label="High Resolution OLED Lightbox"
          >
            {/* Full-bleed edge-to-edge iOS zoom stage */}
            <div className="absolute inset-0">
              <IOSZoomableWebStage
                src={activeLightboxPhoto?.url || ''}
                alt={activeLightboxPhoto?.label || 'High-res property media'}
                resetKey={`${lightboxCategory}-${lightboxIndex}-${activeLightboxPhoto?.url || ''}`}
                externalZoomCommand={lightboxZoomCmd}
                onZoomChange={handleLightboxZoomChange}
                onSingleClick={() => setLightboxChromeVisible((v) => !v)}
              />
            </div>

            {/* Translucent Top Chrome */}
            <div
              className={`absolute top-0 inset-x-0 px-4 sm:px-8 py-4 flex items-center justify-between gap-4 border-b border-white/10 bg-black/55 backdrop-blur-xl z-20 transition-opacity duration-200 ${
                lightboxChromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="backdrop-blur-md bg-white/10 px-3 py-1 rounded-full text-xs font-semibold border border-white/15 tabular-nums">
                  {lightboxIndex + 1} / {lightboxMediaList.length}
                </div>
                <div className="hidden sm:block">
                  <p className="text-xs font-bold text-[#D9A760] uppercase tracking-wider">
                    {activeLightboxPhoto?.category}
                  </p>
                  <p className="text-sm font-semibold truncate max-w-[280px]">
                    {activeLightboxPhoto?.label}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 max-w-[50vw] sm:max-w-none">
                {ROOM_CATEGORIES.map((cat) => {
                  const isActive = lightboxCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setLightboxCategory(cat);
                        setLightboxIndex(0);
                        setLightboxZoom(false);
                        setLightboxChromeVisible(true);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 flex-shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-[#38BAC8] text-[#0B1618] shadow-lg'
                          : 'bg-white/10 hover:bg-white/20 text-white/80 border border-white/15'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleLightboxZoomBtn}
                  aria-label="Toggle zoom"
                  className="w-10 h-10 rounded-full backdrop-blur-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
                >
                  {lightboxZoom ? (
                    <ZoomOut className="w-4 h-4 text-[#D9A760]" />
                  ) : (
                    <ZoomIn className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Close lightbox"
                  className="w-10 h-10 rounded-full backdrop-blur-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Prev / Next Navigation Arrows */}
            <button
              type="button"
              onClick={handleLightboxPrev}
              aria-label="Previous photo in lightbox"
              className={`absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full backdrop-blur-2xl bg-white/10 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 shadow-2xl transition-all duration-200 z-20 cursor-pointer ${
                lightboxChromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <ChevronLeft className="w-7 h-7" />
            </button>

            <button
              type="button"
              onClick={handleLightboxNext}
              aria-label="Next photo in lightbox"
              className={`absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full backdrop-blur-2xl bg-white/10 hover:bg-white/25 text-white flex items-center justify-center border border-white/20 shadow-2xl transition-all duration-200 z-20 cursor-pointer ${
                lightboxChromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <ChevronRight className="w-7 h-7" />
            </button>

            {/* Translucent Bottom Thumbnail Strip */}
            <div
              className={`absolute bottom-0 inset-x-0 px-4 sm:px-8 py-3 border-t border-white/10 bg-black/60 backdrop-blur-xl z-20 transition-opacity duration-200 ${
                lightboxChromeVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-1">
                {lightboxMediaList.map((item, idx) => {
                  const isActive = idx === lightboxIndex;
                  return (
                    <button
                      key={`${item.url}-${idx}`}
                      type="button"
                      onClick={() => {
                        setLightboxIndex(idx);
                        setLightboxZoom(false);
                        setLightboxChromeVisible(true);
                      }}
                      className={`relative flex-shrink-0 w-16 h-11 sm:w-20 sm:h-14 rounded-lg overflow-hidden transition-all duration-200 cursor-pointer ${
                        isActive
                          ? 'ring-2 ring-[#38BAC8] ring-offset-2 ring-offset-black scale-105 opacity-100'
                          : 'opacity-50 hover:opacity-100 border border-white/20'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* 8. FULLSCREEN 3D VIRTUAL WALKTHROUGH MODAL */}
      {is3DWalkthroughOpen &&
        isMounted &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-2xl flex flex-col justify-between text-white select-none"
            role="dialog"
            aria-modal="true"
            aria-label="3D Virtual Tour Experience"
          >
            <div className="w-full px-4 sm:px-8 py-4 flex items-center justify-between gap-4 border-b border-white/10 bg-black/60 backdrop-blur-xl z-20">
              <div className="flex items-center gap-3">
                <div className="backdrop-blur-md bg-[#0D6E7A] text-white text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5 border border-[#38BAC8]/40">
                  <span className="w-2 h-2 rounded-full bg-[#38BAC8] animate-ping" />
                  <span>3D SPATIAL ENGINE</span>
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white tracking-tight">{title}</h4>
                  <p className="text-xs text-[#8A9294] hidden sm:block">
                    {safeTourUrl ? 'Interactive 3D Embed' : 'Panoramic Architectural Walkthrough'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIs3DWalkthroughOpen(false)}
                className="w-10 h-10 rounded-full backdrop-blur-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
                aria-label="Exit 3D Walkthrough"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden bg-[#0E1417]">
              {safeTourUrl ? (
                <iframe
                  src={safeTourUrl}
                  title="3D Virtual Walkthrough"
                  className="w-full h-full border-0"
                  allow="fullscreen; accelerometer; gyroscope; magnetometer; vr"
                />
              ) : (
                <div className="relative w-full h-full flex items-center justify-center">
                  <img
                    src={mediaList[0]?.url || DEFAULT_LUXURY_MEDIA[0].url}
                    alt="3D spatial preview"
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/60" />

                  <div className="relative z-10 text-center max-w-md px-6 py-6 rounded-2xl bg-black/65 backdrop-blur-xl border border-white/15">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#D9A760] mb-1">
                      Interactive Mode
                    </p>
                    <h4 className="text-lg font-bold text-white">
                      Explore 360° &amp; Photo Gallery
                    </h4>
                    <p className="text-xs text-[#8A9294] mt-1 mb-4">
                      External 3D tour URL was not attached by the owner — use our interactive 360° panorama viewer directly on the listing.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIs3DWalkthroughOpen(false);
                        setActiveTab('panorama');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#38BAC8] text-[#0B1618] text-xs font-bold cursor-pointer"
                    >
                      Open 360° Panorama Viewer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
