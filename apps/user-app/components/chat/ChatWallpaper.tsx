import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Pattern, Path, Circle, Rect, G } from 'react-native-svg';
import {
  CHAT_THEMES,
  CHAT_THEME_LIST,
  type ChatThemeConfig,
  type ChatThemeId,
} from './chatThemes';

export { CHAT_THEMES, CHAT_THEME_LIST, type ChatThemeConfig, type ChatThemeId };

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
