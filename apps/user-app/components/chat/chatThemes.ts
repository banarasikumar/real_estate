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
    name: 'Velvet Vanilla',
    isDefault: true,
    isDark: false,
    canvasBg: '#FDFBF7',
    gradientColors: ['#FDFBF7', '#F5EFEA', '#FDFBF7'],
    outgoingBubbleBg: '#D61F4C',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(27, 22, 24, 0.08)',
    incomingText: '#1B1618',
    headerSolid: '#FFFFFF',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(253, 251, 247, 0.80)' : 'rgba(253, 251, 247, 0.94)',
    mistSolid: 'rgba(253, 251, 247, 0.94)',
    mistClear: 'rgba(253, 251, 247, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(27, 22, 24, 0.12)',
    pillText: '#6D6266',
    metaText: '#83777C',
    swatchBg: '#F5EFEA',
    swatchAccent: '#D61F4C',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Velvet Obsidian',
    isDefault: false,
    isDark: true,
    canvasBg: '#120F11',
    gradientColors: ['#120F11', '#1C171A', '#120F11'],
    outgoingBubbleBg: '#C41A46',
    outgoingBorder: 'rgba(244, 63, 104, 0.30)',
    incomingBubbleBg: '#261F23',
    incomingBorder: 'rgba(255, 255, 255, 0.09)',
    incomingText: '#FDF9FA',
    headerSolid: '#1C171A',
    headerVeil: Platform.OS === 'ios' ? 'rgba(18, 15, 17, 0.80)' : 'rgba(18, 15, 17, 0.94)',
    mistSolid: 'rgba(18, 15, 17, 0.94)',
    mistClear: 'rgba(18, 15, 17, 0)',
    pillBg: 'rgba(38, 31, 35, 0.92)',
    pillBorder: 'rgba(255, 255, 255, 0.12)',
    pillText: '#B8A7AE',
    metaText: '#B8A7AE',
    swatchBg: '#1C171A',
    swatchAccent: '#F43F68',
  },
  terracotta: {
    id: 'terracotta',
    name: 'Champagne',
    isDefault: false,
    isDark: false,
    canvasBg: '#FBF4E8',
    gradientColors: ['#FBF4E8', '#F2E5CF', '#FBF4E8'],
    outgoingBubbleBg: '#B5813C',
    outgoingBorder: 'rgba(255, 255, 255, 0.22)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(27, 22, 24, 0.08)',
    incomingText: '#1B1618',
    headerSolid: '#FFFDF8',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(251, 244, 232, 0.80)' : 'rgba(251, 244, 232, 0.94)',
    mistSolid: 'rgba(251, 244, 232, 0.94)',
    mistClear: 'rgba(251, 244, 232, 0)',
    pillBg: 'rgba(255, 253, 248, 0.94)',
    pillBorder: 'rgba(181, 129, 60, 0.18)',
    pillText: '#6D6266',
    metaText: '#83777C',
    swatchBg: '#F2E5CF',
    swatchAccent: '#B5813C',
  },
  sage: {
    id: 'sage',
    name: 'Pine Velvet',
    isDefault: false,
    isDark: false,
    canvasBg: '#EDF7F3',
    gradientColors: ['#EDF7F3', '#E3F1EB', '#EDF7F3'],
    outgoingBubbleBg: '#1B1618',
    outgoingBorder: 'rgba(255, 255, 255, 0.18)',
    incomingBubbleBg: '#FFFFFF',
    incomingBorder: 'rgba(27, 22, 24, 0.08)',
    incomingText: '#1B1618',
    headerSolid: '#F6FBF9',
    headerVeil:
      Platform.OS === 'ios' ? 'rgba(246, 251, 249, 0.80)' : 'rgba(246, 251, 249, 0.94)',
    mistSolid: 'rgba(237, 247, 243, 0.94)',
    mistClear: 'rgba(237, 247, 243, 0)',
    pillBg: 'rgba(255, 255, 255, 0.94)',
    pillBorder: 'rgba(26, 107, 84, 0.16)',
    pillText: '#6D6266',
    metaText: '#6D6266',
    swatchBg: '#E3F1EB',
    swatchAccent: '#1A6B54',
  },
};

export const CHAT_THEME_LIST: ChatThemeConfig[] = [
  CHAT_THEMES.atelier,
  CHAT_THEMES.obsidian,
  CHAT_THEMES.terracotta,
  CHAT_THEMES.sage,
];
