import { Platform } from 'react-native';

export type ChatThemeId = 'atelier' | 'obsidian' | 'terracotta' | 'sage';

export interface ChatThemeConfig {
  id: ChatThemeId;
  name: string;
  isDefault?: boolean;
  isDark: boolean;
  canvasBg: string;
  gradientColors: readonly [string, string, string];
  doodleStroke: string;
  doodleOpacity: number;
  outgoingBubbleBg: string;
  outgoingBorder: string;
  incomingBubbleBg: string;
  incomingBorder: string;
  incomingText: string;
  headerSolid: string;
  headerVeil: string;
  mistSolid: string;
  mistClear: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  metaText: string;
  swatchBg: string;
  swatchAccent: string;
}

export const CHAT_THEMES: Record<ChatThemeId, ChatThemeConfig> = {
  atelier: {
    id: 'atelier',
    name: 'Atelier',
    isDefault: true,
    isDark: false,
    canvasBg: '#faf7f2',
    gradientColors: ['#faf7f2', '#f5efe6', '#faf6ef'],
    doodleStroke: '#8b7a68',
    doodleOpacity: 0.11,
    outgoingBubbleBg: '#e11d48',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#ffffff',
    incomingBorder: 'rgba(15, 23, 42, 0.06)',
    incomingText: '#0f172a',
    headerSolid: '#ffffff',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(255, 253, 250, 0.78)' : 'rgba(255, 253, 250, 0.94)',
    mistSolid: 'rgba(250, 247, 242, 0.94)',
    mistClear: 'rgba(250, 247, 242, 0)',
    pillBg: 'rgba(255, 253, 250, 0.94)',
    pillBorder: 'rgba(120, 100, 80, 0.14)',
    pillText: '#64748b',
    metaText: '#64748b',
    swatchBg: '#f5efe6',
    swatchAccent: '#e11d48',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Midnight',
    isDefault: false,
    isDark: true,
    canvasBg: '#0f172a',
    gradientColors: ['#0f172a', '#131d31', '#0d1526'],
    doodleStroke: '#e5c185',
    doodleOpacity: 0.12,
    outgoingBubbleBg: '#e11d48',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#1e293b',
    incomingBorder: 'rgba(255, 255, 255, 0.10)',
    incomingText: '#f8fafc',
    headerSolid: '#0f172a',
    headerVeil: Platform.OS === 'ios' ? 'rgba(15, 23, 42, 0.80)' : 'rgba(15, 23, 42, 0.94)',
    mistSolid: 'rgba(15, 23, 42, 0.94)',
    mistClear: 'rgba(15, 23, 42, 0)',
    pillBg: 'rgba(30, 41, 59, 0.92)',
    pillBorder: 'rgba(255, 255, 255, 0.12)',
    pillText: '#cbd5e1',
    metaText: '#94a3b8',
    swatchBg: '#0f172a',
    swatchAccent: '#e5c185',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Terracotta',
    isDefault: false,
    isDark: false,
    canvasBg: '#faf3ec',
    gradientColors: ['#faf3ec', '#f3e7dc', '#f9f1e9'],
    doodleStroke: '#a66e54',
    doodleOpacity: 0.11,
    outgoingBubbleBg: '#be123c',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#ffffff',
    incomingBorder: 'rgba(15, 23, 42, 0.06)',
    incomingText: '#0f172a',
    headerSolid: '#fffcf9',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(255, 251, 247, 0.78)' : 'rgba(255, 251, 247, 0.94)',
    mistSolid: 'rgba(250, 243, 236, 0.94)',
    mistClear: 'rgba(250, 243, 236, 0)',
    pillBg: 'rgba(255, 251, 247, 0.94)',
    pillBorder: 'rgba(166, 110, 84, 0.16)',
    pillText: '#64748b',
    metaText: '#64748b',
    swatchBg: '#f3e7dc',
    swatchAccent: '#be123c',
  },
  sage: {
    id: 'sage',
    name: 'Coastal Sage',
    isDefault: false,
    isDark: false,
    canvasBg: '#f2f6f3',
    gradientColors: ['#f2f6f3', '#e9f0eb', '#f1f6f2'],
    doodleStroke: '#5b7a69',
    doodleOpacity: 0.12,
    outgoingBubbleBg: '#0f172a',
    outgoingBorder: 'rgba(255, 255, 255, 0.18)',
    incomingBubbleBg: '#ffffff',
    incomingBorder: 'rgba(15, 23, 42, 0.06)',
    incomingText: '#0f172a',
    headerSolid: '#f8fbf9',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(248, 251, 249, 0.78)' : 'rgba(248, 251, 249, 0.94)',
    mistSolid: 'rgba(242, 246, 243, 0.94)',
    mistClear: 'rgba(242, 246, 243, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(91, 122, 105, 0.16)',
    pillText: '#475569',
    metaText: '#475569',
    swatchBg: '#e9f0eb',
    swatchAccent: '#0f172a',
  },
};

export const CHAT_THEME_LIST: ChatThemeConfig[] = [
  CHAT_THEMES.atelier,
  CHAT_THEMES.obsidian,
  CHAT_THEMES.terracotta,
  CHAT_THEMES.sage,
];
