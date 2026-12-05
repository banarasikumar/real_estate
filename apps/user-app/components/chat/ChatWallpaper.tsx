import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Pattern, Path, Circle, Rect, G } from 'react-native-svg';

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

interface ChatWallpaperProps {
  themeId?: ChatThemeId;
}

/**
 * Hardware-rasterized architectural & luxury real-estate vector doodle backdrop
 * (120fps zero-redraw GPU layer, 4 curated themes).
 */
const ChatWallpaperComponent: React.FC<ChatWallpaperProps> = ({ themeId = 'atelier' }) => {
  const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
  const patternId = `doodle-${theme.id}`;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      renderToHardwareTextureAndroid={true}
      shouldRasterizeIOS={true}
    >
      <LinearGradient
        colors={theme.gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id={patternId}
            patternUnits="userSpaceOnUse"
            width="200"
            height="200"
          >
            {/* 1. Double-Arched Courtyard Veranda & Colonnade */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M16 48 V33 C16 26.5 21 22 27 22 C33 22 38 26.5 38 33 V48" />
              <Path d="M38 48 V33 C38 26.5 43 22 49 22 C55 22 60 26.5 60 33 V48" />
              <Path d="M12 48 H64 M14 20 H62" />
            </G>

            {/* 2. Modernist Cantilevered Villa Roofline */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M118 28 L158 18 L184 28" />
              <Path d="M126 27 V48 H176 V27" />
              <Rect x="134" y="33" width="12" height="9" rx="1.5" />
              <Path d="M156 48 V35 H166 V48" />
            </G>

            {/* 3. Architectural Compass / North-Star Rose */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.1}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Circle cx="96" cy="92" r="13" />
              <Circle cx="96" cy="92" r="2.5" />
              <Path d="M96 73 V83 M96 101 V111 M77 92 H87 M105 92 H115" />
              <Path d="M96 81 L100 92 L96 103 L92 92 Z" />
            </G>

            {/* 4. Spiral Staircase Curve */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Circle cx="34" cy="108" r="13" />
              <Path d="M34 95 C41 95 47 101 47 108 M34 108 L45 102 M34 108 L47 108 M34 108 L43 117 M34 108 L34 121 M34 108 L23 114" />
            </G>

            {/* 5. Vintage Luxury Estate Key */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Circle cx="152" cy="86" r="6" />
              <Path d="M158 86 H182 M173 86 V92 M178 86 V90" />
            </G>

            {/* 6. Floor-Plan Room with Quarter-Circle Door Swing */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M138 142 V168 H168 V142 H154" />
              <Path d="M138 142 H144" />
              <Path d="M144 142 C144 135 148 131 154 131 V142" />
            </G>

            {/* 7. Skyline Spire Silhouette & Olive / Palm Frond */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              {/* Olive sprig left bottom */}
              <Path d="M22 174 C28 158 38 146 52 138" />
              <Path d="M30 160 C23 154 19 152 14 153" />
              <Path d="M36 151 C31 144 29 139 27 134" />
              <Path d="M38 156 C46 154 52 155 57 159" />
              <Path d="M45 146 C51 144 57 144 61 146" />

              {/* Minimal skyline spire bottom center */}
              <Path d="M88 176 V154 L96 144 L104 154 V176" />
              <Path d="M96 138 V144 M92 162 H100 M92 169 H100" />
            </G>

            {/* 8. Subtle 4-Point Sparkles */}
            <G
              stroke={theme.doodleStroke}
              strokeOpacity={theme.doodleOpacity}
              strokeWidth={1.1}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M90 28 L91.5 32 L95.5 33.5 L91.5 35 L90 39 L88.5 35 L84.5 33.5 L88.5 32 Z" />
              <Path d="M180 54 L181 57 L184 58 L181 59 L180 62 L179 59 L176 58 L179 57 Z" />
              <Path d="M72 132 L73 135 L76 136 L73 137 L72 140 L71 137 L68 136 L71 135 Z" />
            </G>
          </Pattern>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${patternId})`} />
      </Svg>
    </View>
  );
};

export const ChatWallpaper = React.memo(ChatWallpaperComponent);
ChatWallpaper.displayName = 'ChatWallpaper';

export default ChatWallpaper;
