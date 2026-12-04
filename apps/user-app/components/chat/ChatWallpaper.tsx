import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, Pattern, Path, Circle, Rect, G } from 'react-native-svg';

const DOODLE_STROKE = '#8c7d6b';
const DOODLE_OPACITY = 0.11;

/**
 * Memoized, zero-network architectural & luxury-estate doodle wallpaper
 * rendered behind open chat threads.
 */
const ChatWallpaperComponent: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={['#f7f3ed', '#f4efe7', '#f7f2eb']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id="estateDoodle"
            patternUnits="userSpaceOnUse"
            width="180"
            height="180"
          >
            {/* 1. Pitched-Roof Modern Villa with Arched Door & Window */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M18 38 L36 22 L54 38" />
              <Path d="M23 34 V56 H49 V34" />
              <Path d="M32 56 V47 C32 44.8 33.8 43 36 43 C38.2 43 40 44.8 40 47 V56" />
              <Rect x="27" y="37" width="5.5" height="5.5" rx="1.2" />
            </G>

            {/* 2. Minimal House Key */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Circle cx="122" cy="30" r="6" />
              <Path d="M128 30 H148 M141 30 V35 M146 30 V34" />
            </G>

            {/* 3. Architectural Compass / North Star Rose */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.15}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Circle cx="92" cy="86" r="11" />
              <Path d="M92 71 V101 M77 86 H107" />
              <Path d="M92 78 L95 86 L92 94 L89 86 Z" />
            </G>

            {/* 4. Floor-Plan Room Square with Quarter-Circle Door Swing */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M134 114 V136 H160 V114 H147" />
              <Path d="M134 114 H139" />
              <Path d="M139 114 C139 108 143 104 147 104 V114" />
            </G>

            {/* 5. Delicate Botanical Palm Sprig */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M26 146 C30 132 40 120 52 114" />
              <Path d="M34 134 C28 128 24 126 18 127" />
              <Path d="M39 127 C34 120 32 115 30 110" />
              <Path d="M40 131 C47 129 53 130 58 134" />
              <Path d="M46 122 C52 120 58 120 62 122" />
            </G>

            {/* 6. Minimal Location Pin & Subtle 4-Point Sparkles */}
            <G
              stroke={DOODLE_STROKE}
              strokeOpacity={DOODLE_OPACITY}
              strokeWidth={1.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              <Path d="M94 146 C94 141.6 97.6 138 102 138 C106.4 138 110 141.6 110 146 C110 152 102 160 102 160 C102 160 94 152 94 146 Z" />
              <Circle cx="102" cy="146" r="2.3" />

              {/* Sparkle Top-Center */}
              <Path d="M84 26 L85.5 30 L89.5 31.5 L85.5 33 L84 37 L82.5 33 L78.5 31.5 L82.5 30 Z" />
              {/* Sparkle Right-Middle */}
              <Path d="M158 68 L159 71 L162 72 L159 73 L158 76 L157 73 L154 72 L157 71 Z" />
              {/* Sparkle Left-Middle */}
              <Path d="M22 86 L23 89 L26 90 L23 91 L22 94 L21 91 L18 90 L21 89 Z" />
            </G>
          </Pattern>
        </Defs>

        <Rect x="0" y="0" width="100%" height="100%" fill="url(#estateDoodle)" />
      </Svg>
    </View>
  );
};

export const ChatWallpaper = React.memo(ChatWallpaperComponent);
ChatWallpaper.displayName = 'ChatWallpaper';

export default ChatWallpaper;
