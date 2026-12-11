import { Platform } from 'react-native';

export type ChatThemeId = 'atelier' | 'obsidian' | 'terracotta' | 'sage';

export interface ChatThemeConfig {
  id: ChatThemeId;
  name: string;
  isDefault?: boolean;
  isDark: boolean;
  canvasBg: string;
  gradientColors: readonly [string, string, string];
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
    name: 'Adriatic Travertine',
    isDefault: true,
    isDark: false,
    canvasBg: '#FAF7F2',
    gradientColors: ['#FAF7F2', '#F1ECE4', '#FAF7F2'],
    outgoingBubbleBg: '#0D6E7A',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(22, 26, 27, 0.08)',
    incomingText: '#161A1B',
    headerSolid: '#FFFFFF',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(250, 247, 242, 0.80)' : 'rgba(250, 247, 242, 0.94)',
    mistSolid: 'rgba(250, 247, 242, 0.94)',
    mistClear: 'rgba(250, 247, 242, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(22, 26, 27, 0.12)',
    pillText: '#3E484B',
    metaText: '#5E6668',
    swatchBg: '#F1ECE4',
    swatchAccent: '#0D6E7A',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Basalt Lagoon',
    isDefault: false,
    isDark: true,
    canvasBg: '#0E1417',
    gradientColors: ['#0E1417', '#151E22', '#0E1417'],
    outgoingBubbleBg: '#0D6E7A',
    outgoingBorder: 'rgba(56, 186, 200, 0.34)',
    incomingBubbleBg: '#1D292E',
    incomingBorder: 'rgba(255, 255, 255, 0.09)',
    incomingText: '#F2F6F7',
    headerSolid: '#151E22',
    headerVeil: Platform.OS === 'ios' ? 'rgba(14, 20, 23, 0.80)' : 'rgba(14, 20, 23, 0.94)',
    mistSolid: 'rgba(14, 20, 23, 0.94)',
    mistClear: 'rgba(14, 20, 23, 0)',
    pillBg: 'rgba(29, 41, 46, 0.92)',
    pillBorder: 'rgba(255, 255, 255, 0.12)',
    pillText: '#97A8AE',
    metaText: '#97A8AE',
    swatchBg: '#151E22',
    swatchAccent: '#38BAC8',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Champagne Brass',
    isDefault: false,
    isDark: false,
    canvasBg: '#FAF2E6',
    gradientColors: ['#FAF2E6', '#F1E3CB', '#FAF2E6'],
    outgoingBubbleBg: '#946526',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(22, 26, 27, 0.08)',
    incomingText: '#161A1B',
    headerSolid: '#FFFCF6',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(250, 242, 230, 0.80)' : 'rgba(250, 242, 230, 0.94)',
    mistSolid: 'rgba(250, 242, 230, 0.94)',
    mistClear: 'rgba(250, 242, 230, 0)',
    pillBg: 'rgba(255, 253, 248, 0.94)',
    pillBorder: 'rgba(148, 101, 38, 0.18)',
    pillText: '#3E484B',
    metaText: '#5E6668',
    swatchBg: '#F1E3CB',
    swatchAccent: '#946526',
  },
  sage: {
    id: 'sage',
    name: 'Botanical Pine',
    isDefault: false,
    isDark: false,
    canvasBg: '#EBF5F0',
    gradientColors: ['#EBF5F0', '#DDF0E6', '#EBF5F0'],
    outgoingBubbleBg: '#1F6B52',
    outgoingBorder: 'rgba(255, 255, 255, 0.18)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(22, 26, 27, 0.08)',
    incomingText: '#161A1B',
    headerSolid: '#F5FBF8',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(245, 251, 248, 0.80)' : 'rgba(245, 251, 248, 0.94)',
    mistSolid: 'rgba(235, 245, 240, 0.94)',
    mistClear: 'rgba(235, 245, 240, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(31, 107, 82, 0.16)',
    pillText: '#3E484B',
    metaText: '#3E484B',
    swatchBg: '#DDF0E6',
    swatchAccent: '#1F6B52',
  },
};

export const CHAT_THEME_LIST: ChatThemeConfig[] = [
  CHAT_THEMES.atelier,
  CHAT_THEMES.obsidian,
  CHAT_THEMES.terracotta,
  CHAT_THEMES.sage,
];
