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
    name: 'Atelier',
    isDefault: true,
    isDark: false,
    canvasBg: '#FAF9F6',
    gradientColors: ['#FAF9F6', '#F4F2ED', '#FAF9F6'],
    outgoingBubbleBg: '#0D5C4B',
    outgoingBorder: 'rgba(255, 255, 255, 0.20)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(28, 25, 23, 0.08)',
    incomingText: '#1C1917',
    headerSolid: '#FFFFFF',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(250, 249, 246, 0.78)' : 'rgba(250, 249, 246, 0.94)',
    mistSolid: 'rgba(250, 249, 246, 0.94)',
    mistClear: 'rgba(250, 249, 246, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(28, 25, 23, 0.12)',
    pillText: '#57534E',
    metaText: '#78716C',
    swatchBg: '#F4F2ED',
    swatchAccent: '#0D5C4B',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    isDefault: false,
    isDark: true,
    canvasBg: '#121110',
    gradientColors: ['#121110', '#181614', '#121110'],
    outgoingBubbleBg: '#0F6A57',
    outgoingBorder: 'rgba(46, 196, 160, 0.26)',
    incomingBubbleBg: '#22201D',
    incomingBorder: 'rgba(255, 255, 255, 0.09)',
    incomingText: '#F5F4F0',
    headerSolid: '#181614',
    headerVeil: Platform.OS === 'ios' ? 'rgba(18, 17, 16, 0.80)' : 'rgba(18, 17, 16, 0.94)',
    mistSolid: 'rgba(18, 17, 16, 0.94)',
    mistClear: 'rgba(18, 17, 16, 0)',
    pillBg: 'rgba(34, 32, 29, 0.92)',
    pillBorder: 'rgba(255, 255, 255, 0.12)',
    pillText: '#A8A29E',
    metaText: '#A8A29E',
    swatchBg: '#181614',
    swatchAccent: '#2EC4A0',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Champagne',
    isDefault: false,
    isDark: false,
    canvasBg: '#FAF5EC',
    gradientColors: ['#FAF5EC', '#F3E9D8', '#FAF5EC'],
    outgoingBubbleBg: '#855D2B',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(28, 25, 23, 0.08)',
    incomingText: '#1C1917',
    headerSolid: '#FFFDF8',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(250, 245, 236, 0.78)' : 'rgba(250, 245, 236, 0.94)',
    mistSolid: 'rgba(250, 245, 236, 0.94)',
    mistClear: 'rgba(250, 245, 236, 0)',
    pillBg: 'rgba(255, 253, 248, 0.94)',
    pillBorder: 'rgba(133, 93, 43, 0.16)',
    pillText: '#57534E',
    metaText: '#78716C',
    swatchBg: '#F3E9D8',
    swatchAccent: '#855D2B',
  },
  sage: {
    id: 'sage',
    name: 'Coastal Sage',
    isDefault: false,
    isDark: false,
    canvasBg: '#F2F6F3',
    gradientColors: ['#F2F6F3', '#E9F0EB', '#F1F6F2'],
    outgoingBubbleBg: '#1C1917',
    outgoingBorder: 'rgba(255, 255, 255, 0.18)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(28, 25, 23, 0.08)',
    incomingText: '#1C1917',
    headerSolid: '#F8FBF9',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(248, 251, 249, 0.78)' : 'rgba(248, 251, 249, 0.94)',
    mistSolid: 'rgba(242, 246, 243, 0.94)',
    mistClear: 'rgba(242, 246, 243, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(91, 122, 105, 0.16)',
    pillText: '#57534E',
    metaText: '#57534E',
    swatchBg: '#E9F0EB',
    swatchAccent: '#1C1917',
  },
};

export const CHAT_THEME_LIST: ChatThemeConfig[] = [
  CHAT_THEMES.atelier,
  CHAT_THEMES.obsidian,
  CHAT_THEMES.terracotta,
  CHAT_THEMES.sage,
];
