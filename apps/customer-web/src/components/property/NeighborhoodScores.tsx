'use client';

import React, { useState } from 'react';
import {
  Footprints,
  Train,
  Bike,
  GraduationCap,
  MapPin,
  ShoppingCart,
  Utensils,
  TreePine,
  Zap,
  Award,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { useWebTheme } from '../WebThemeProvider';

export interface ScoreItem {
  id: 'walk' | 'transit' | 'bike';
  title: string;
  score: number;
  maxScore: number;
  label: string;
  description: string;
  tone: 'deep' | 'mid' | 'bronze';
  highlights: string[];
}

export interface SchoolItem {
  id: string;
  name: string;
  score: number;
  maxScore: number;
  distance: string;
  grades: string;
  type: 'Public' | 'Private' | 'International';
  district?: string;
  ratingBadge?: string;
  studentsPerTeacher?: string;
}

export interface HighlightTag {
  id: string;
  name: string;
  category: 'Groceries' | 'Dining' | 'Parks' | 'Transit' | 'Infrastructure' | 'Lifestyle';
  distance: string;
  walkingTime: string;
  iconName: 'ShoppingCart' | 'Utensils' | 'TreePine' | 'Train' | 'Zap';
}

export interface NeighborhoodScoresProps {
  propertyName?: string;
  address?: string;
  walkScore?: number;
  transitScore?: number;
  bikeScore?: number;
  schools?: SchoolItem[];
  highlights?: HighlightTag[];
  className?: string;
}

const DEFAULT_SCORES: ScoreItem[] = [
  {
    id: 'walk',
    title: 'Walk Score®',
    score: 94,
    maxScore: 100,
    label: "Walker's Paradise",
    description: 'Daily essentials & fine dining within effortless strolling distance',
    tone: 'deep',
    highlights: ['Gourmet Market (3 min walk)', 'Specialty Roasteries', 'Shaded Avenues'],
  },
  {
    id: 'transit',
    title: 'Transit Score®',
    score: 88,
    maxScore: 100,
    label: 'Excellent Transit',
    description: 'Direct access to metro corridors and arterial sea-link expressways',
    tone: 'mid',
    highlights: ['Metro Line Station (350m)', 'Sea-Link Expressway Access', '20 min to BKC Hub'],
  },
  {
    id: 'bike',
    title: 'Bike & Cycling Score',
    score: 82,
    maxScore: 100,
    label: 'Promenade Friendly',
    description: 'Dedicated waterfront cycling tracks and flat promenade loops',
    tone: 'bronze',
    highlights: ['Seafront Promenade Trail', 'Flat Elevation Profile', 'Protected Bike Lanes'],
  },
];

const DEFAULT_SCHOOLS: SchoolItem[] = [
  {
    id: '1',
    name: 'Dhirubhai Ambani International School',
    score: 10,
    maxScore: 10,
    distance: '2.4 km',
    grades: 'K–12 (IB)',
    type: 'International',
    district: 'Bandra-Kurla Corridor',
    ratingBadge: 'Top Ranked IB',
    studentsPerTeacher: '10:1 Ratio',
  },
  {
    id: '2',
    name: 'Cathedral & John Connon School',
    score: 10,
    maxScore: 10,
    distance: '3.8 km',
    grades: 'Pre-K–12 (ICSE)',
    type: 'Private',
    district: 'South Metro Precinct',
    ratingBadge: 'Heritage Excellence',
    studentsPerTeacher: '12:1 Ratio',
  },
  {
    id: '3',
    name: 'Bombay Scottish Academy',
    score: 9,
    maxScore: 10,
    distance: '1.6 km',
    grades: '1–12 (ISC)',
    type: 'Private',
    district: 'Mahim / West Coast',
    ratingBadge: 'STEM & Arts Honors',
    studentsPerTeacher: '14:1 Ratio',
  },
  {
    id: '4',
    name: 'Jamnabai Narsee International',
    score: 9,
    maxScore: 10,
    distance: '4.1 km',
    grades: 'IBDP / IGCSE',
    type: 'International',
    district: 'Juhu Precinct',
    ratingBadge: 'Global University Track',
    studentsPerTeacher: '11:1 Ratio',
  },
];

const DEFAULT_HIGHLIGHTS: HighlightTag[] = [
  {
    id: '1',
    name: "Nature's Basket Artisan",
    category: 'Groceries',
    distance: '350 m',
    walkingTime: '4 min walk',
    iconName: 'ShoppingCart',
  },
  {
    id: '2',
    name: 'Fine Dining Promenade',
    category: 'Dining',
    distance: '500 m',
    walkingTime: '6 min walk',
    iconName: 'Utensils',
  },
  {
    id: '3',
    name: 'Botanical Jogging Park',
    category: 'Parks',
    distance: '650 m',
    walkingTime: '8 min walk',
    iconName: 'TreePine',
  },
  {
    id: '4',
    name: 'Metro Interchange Hub',
    category: 'Transit',
    distance: '400 m',
    walkingTime: '5 min walk',
    iconName: 'Train',
  },
  {
    id: '5',
    name: 'Fast EV Charging Station',
    category: 'Infrastructure',
    distance: '150 m',
    walkingTime: '2 min walk',
    iconName: 'Zap',
  },
];

function getHighlightIcon(iconName: HighlightTag['iconName']) {
  const iconCls = 'w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]';
  switch (iconName) {
    case 'ShoppingCart':
      return <ShoppingCart className={iconCls} />;
    case 'Utensils':
      return <Utensils className={iconCls} />;
    case 'TreePine':
      return <TreePine className={iconCls} />;
    case 'Train':
      return <Train className={iconCls} />;
    case 'Zap':
      return <Zap className="w-4 h-4 text-[#946526] dark:text-[#D9A760]" />;
    default:
      return <MapPin className={iconCls} />;
  }
}

export default function NeighborhoodScores({
  address = 'Pali Hill, Bandra West, Mumbai',
  walkScore = 94,
  transitScore = 88,
  bikeScore = 82,
  schools = DEFAULT_SCHOOLS,
  highlights = DEFAULT_HIGHLIGHTS,
  className = '',
}: NeighborhoodScoresProps) {
  const { isDark } = useWebTheme();
  const [activeTab, setActiveTab] = useState<'all' | 'schools' | 'highlights'>('all');
  const [selectedHighlightCategory, setSelectedHighlightCategory] = useState<string>('ALL');

  const filteredHighlights =
    selectedHighlightCategory === 'ALL'
      ? highlights
      : highlights.filter((h) => h.category.toUpperCase() === selectedHighlightCategory);

  const scoresList: ScoreItem[] = [
    { ...DEFAULT_SCORES[0], score: walkScore },
    { ...DEFAULT_SCORES[1], score: transitScore },
    { ...DEFAULT_SCORES[2], score: bikeScore },
  ];

  return (
    <div
      className={`w-full bg-white dark:bg-[#151E22] rounded-3xl border border-[#E4DDD2] dark:border-[#2A393F] shadow-card p-6 sm:p-8 space-y-8 ${className}`}
    >
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4DDD2] dark:border-[#2A393F] pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#EBF5F0] dark:bg-[#122B22] text-[#1F6B52] dark:text-[#3AC494] border border-[#BFE0D2] dark:border-[#215240]">
              <Award className="w-3.5 h-3.5" />
              Verified Neighborhood Intelligence
            </span>
            <span className="text-xs text-[#5E6668] dark:text-[#97A8AE] font-medium">
              Updated Weekly
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#161A1B] dark:text-[#F2F6F7] tracking-tight">
            Neighborhood Scores &amp; Insights
          </h2>
          <p className="text-sm text-[#3E484B] dark:text-[#97A8AE] mt-1">
            Walkability, transit connectivity, and educational institutions near {address}.
          </p>
        </div>

        {/* View Segmented Switch */}
        <div className="flex items-center bg-[#F1ECE4] dark:bg-[#1D292E] p-1 rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] self-start sm:self-auto">
          {[
            { id: 'all', label: 'Overview' },
            { id: 'schools', label: `Schools (${schools.length})` },
            { id: 'highlights', label: `Highlights (${highlights.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] shadow-xs border border-[#E4DDD2] dark:border-[#2A393F]'
                  : 'text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Mobility Score Cards (Adriatic Tonal Rings) */}
      {(activeTab === 'all' || activeTab === 'highlights') && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#5E6668] dark:text-[#97A8AE]">
              Mobility &amp; Environmental Scores
            </h3>
            <span className="text-xs text-[#5E6668] dark:text-[#97A8AE]">Scores out of 100</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {scoresList.map((item) => {
              const isBronze = item.tone === 'bronze';
              const ringColor = isBronze
                ? isDark
                  ? '#D9A760'
                  : '#946526'
                : item.tone === 'mid'
                ? isDark
                  ? '#3AC494'
                  : '#1F6B52'
                : isDark
                ? '#38BAC8'
                : '#0D6E7A';

              const trackColor = isDark ? '#2A393F' : '#E4DDD2';

              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-3xl border shadow-xs transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 flex flex-col justify-between ${
                    isBronze
                      ? 'bg-[#FAF2E6]/70 dark:bg-[#272015]/60 border-[#E7D4B6] dark:border-[#4A3B22]'
                      : 'bg-[#E7F4F5]/70 dark:bg-[#112D32]/60 border-[#B5DCE0] dark:border-[#1F4E56]'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          {item.id === 'walk' && (
                            <Footprints className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
                          )}
                          {item.id === 'transit' && (
                            <Train className="w-4 h-4 text-[#0D6E7A] dark:text-[#38BAC8]" />
                          )}
                          {item.id === 'bike' && (
                            <Bike className="w-4 h-4 text-[#946526] dark:text-[#D9A760]" />
                          )}
                          <span className="text-xs font-bold text-[#3E484B] dark:text-[#97A8AE]">
                            {item.title}
                          </span>
                        </div>
                        <span
                          className={`inline-block text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                            isBronze
                              ? 'bg-[#946526] dark:bg-[#D9A760] text-white dark:text-[#0E1417]'
                              : 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618]'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>

                      {/* Radial Progress Gauge */}
                      <div className="relative w-14 h-14 flex items-center justify-center flex-shrink-0">
                        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 80 80">
                          <circle
                            cx="40"
                            cy="40"
                            r="34"
                            stroke={trackColor}
                            strokeWidth="8"
                            fill="transparent"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="34"
                            stroke={ringColor}
                            strokeWidth="8"
                            strokeDasharray="213.6"
                            strokeDashoffset={213.6 - (213.6 * item.score) / 100}
                            strokeLinecap="round"
                            fill="transparent"
                            className="transition-all duration-1000 ease-out"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-[#161A1B] dark:text-[#F2F6F7]">
                          <span className="text-base font-extrabold leading-none tabular-nums">
                            {item.score}
                          </span>
                          <span className="text-[9px] font-bold text-[#5E6668] dark:text-[#97A8AE]">
                            /100
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] font-medium leading-relaxed mb-4">
                      “{item.description}”
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E4DDD2]/70 dark:border-[#2A393F] space-y-1.5">
                    {item.highlights.map((h, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 text-[11px] text-[#3E484B] dark:text-[#97A8AE]"
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 flex-shrink-0 ${
                            isBronze
                              ? 'text-[#946526] dark:text-[#D9A760]'
                              : 'text-[#0D6E7A] dark:text-[#38BAC8]'
                          }`}
                        />
                        <span className="font-medium truncate">{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Nearby Academic Institutions */}
      {(activeTab === 'all' || activeTab === 'schools') && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#0D6E7A] dark:text-[#38BAC8]" />
                <h3 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                  Leading Schools &amp; Campuses
                </h3>
              </div>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] mt-0.5">
                Prominent international and ICSE/CBSE institutions near this residence.
              </p>
            </div>
            <span className="text-xs font-bold text-[#946526] dark:text-[#D9A760] bg-[#FAF2E6] dark:bg-[#272015] px-3 py-1 rounded-full border border-[#E7D4B6] dark:border-[#4A3B22] self-start sm:self-auto">
              Top Rated Education Hub
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schools.map((school) => (
              <div
                key={school.id}
                className="p-4 rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] bg-[#FAF7F2] dark:bg-[#1D292E] hover:border-[#0D6E7A]/40 dark:hover:border-[#38BAC8]/40 transition-all flex items-start justify-between gap-4 group"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-[#F1ECE4] dark:bg-[#151E22] text-[#161A1B] dark:text-[#F2F6F7] border border-[#E4DDD2] dark:border-[#2A393F]">
                      {school.type}
                    </span>
                    <span className="text-[11px] font-semibold text-[#3E484B] dark:text-[#97A8AE]">
                      Grades {school.grades}
                    </span>
                    {school.ratingBadge && (
                      <span className="hidden sm:inline-block text-[10px] font-bold text-[#0D6E7A] dark:text-[#38BAC8] bg-[#E7F4F5] dark:bg-[#112D32] px-2 py-0.5 rounded-md">
                        {school.ratingBadge}
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-[#161A1B] dark:text-[#F2F6F7] group-hover:text-[#0D6E7A] dark:group-hover:text-[#38BAC8] transition-colors truncate">
                    {school.name}
                  </h4>

                  <div className="flex items-center gap-3 mt-2 text-xs text-[#3E484B] dark:text-[#97A8AE]">
                    <span className="flex items-center gap-1 font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#5E6668] dark:text-[#97A8AE]" />
                      {school.distance} away
                    </span>
                    {school.studentsPerTeacher && (
                      <span className="text-[#5E6668] dark:text-[#97A8AE]">
                        • {school.studentsPerTeacher}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center p-2 rounded-xl bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618] min-w-[50px] shadow-xs">
                  <span className="text-base font-extrabold leading-none tabular-nums">
                    {school.score}
                  </span>
                  <span className="text-[9px] font-bold opacity-80 mt-0.5">
                    /{school.maxScore}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Local Highlights Tags */}
      {(activeTab === 'all' || activeTab === 'highlights') && (
        <div className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#946526] dark:text-[#D9A760]" />
                <h3 className="text-lg font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                  Local Lifestyle Highlights
                </h3>
              </div>
              <p className="text-xs text-[#3E484B] dark:text-[#97A8AE] mt-0.5">
                Curated daily conveniences and lifestyle landmarks within walking distance.
              </p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {['ALL', 'GROCERIES', 'DINING', 'PARKS', 'TRANSIT', 'INFRASTRUCTURE'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedHighlightCategory(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                    selectedHighlightCategory === cat
                      ? 'bg-[#0D6E7A] dark:bg-[#38BAC8] text-white dark:text-[#0B1618]'
                      : 'bg-[#F1ECE4] dark:bg-[#1D292E] text-[#3E484B] dark:text-[#97A8AE] hover:text-[#161A1B] dark:hover:text-[#F2F6F7]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {filteredHighlights.map((tag) => (
              <div
                key={tag.id}
                className="flex items-center gap-3 p-3.5 rounded-2xl border border-[#E4DDD2] dark:border-[#2A393F] bg-[#FAF7F2] dark:bg-[#1D292E] hover:border-[#0D6E7A]/40 dark:hover:border-[#38BAC8]/40 hover:shadow-xs transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#151E22] border border-[#E4DDD2] dark:border-[#2A393F] flex items-center justify-center group-hover:scale-105 transition-transform flex-shrink-0">
                  {getHighlightIcon(tag.iconName)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h5 className="text-xs font-bold text-[#161A1B] dark:text-[#F2F6F7]">
                      {tag.name}
                    </h5>
                    <span className="text-[10px] font-bold text-[#5E6668] dark:text-[#97A8AE] uppercase">
                      {tag.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-[#3E484B] dark:text-[#97A8AE] mt-0.5">
                    <span className="font-semibold text-[#161A1B] dark:text-[#F2F6F7]">
                      {tag.distance}
                    </span>
                    <span>•</span>
                    <span>{tag.walkingTime}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer / Transparency Notice */}
      <div className="pt-6 border-t border-[#E4DDD2] dark:border-[#2A393F] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5E6668] dark:text-[#97A8AE]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1F6B52] dark:text-[#3AC494]" />
          <span>Verified Walkability &amp; Precinct Intelligence Metrics</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Score Methodology</span>
          <span>•</span>
          <span>Precinct Radius 4 km</span>
        </div>
      </div>
    </div>
  );
}
