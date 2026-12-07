import React, { useMemo } from 'react';
import {
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CHAT_THEMES,
  CHAT_THEME_LIST,
  type ChatThemeConfig,
  type ChatThemeId,
} from './chatThemes';

export { CHAT_THEMES, CHAT_THEME_LIST, type ChatThemeConfig, type ChatThemeId };

const TILE_DP = 180;

const WALLPAPER_TILES: Record<ChatThemeId, ImageSourcePropType> = {
  atelier: require('../../assets/wallpapers/doodle-atelier.webp'),
  obsidian: require('../../assets/wallpapers/doodle-obsidian.webp'),
  terracotta: require('../../assets/wallpapers/doodle-terracotta.webp'),
  sage: require('../../assets/wallpapers/doodle-sage.webp'),
};

interface ChatWallpaperProps {
  themeId?: ChatThemeId;
}

/**
 * Resolution-adaptive architectural doodle wallpaper:
 * - Native 3-stop `LinearGradient` backdrop (zero stretch/aspect distortion).
 * - Multi-DPI (`@1x/@2x/@3x/@4x`) transparent WebP SVG-baked tiles laid out at exact
 *   `180dp × 180dp` logical bounds for the device's `useWindowDimensions()`.
 * - Hardware-cached via `renderToHardwareTextureAndroid` / `shouldRasterizeIOS`.
 */
const ChatWallpaperComponent: React.FC<ChatWallpaperProps> = ({ themeId = 'atelier' }) => {
  const { width, height } = useWindowDimensions();
  const theme = CHAT_THEMES[themeId] || CHAT_THEMES.atelier;
  const tileSource = WALLPAPER_TILES[theme.id] || WALLPAPER_TILES.atelier;

  const tileCoords = useMemo(() => {
    const safeW = Math.max(width || 390, 320);
    const safeH = Math.max(height || 844, 560);
    const cols = Math.ceil(safeW / TILE_DP);
    const rows = Math.ceil(safeH / TILE_DP);
    const coords: { key: string; left: number; top: number }[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        coords.push({
          key: `${r}-${c}`,
          left: c * TILE_DP,
          top: r * TILE_DP,
        });
      }
    }
    return coords;
  }, [width, height]);

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.container, { backgroundColor: theme.canvasBg }]}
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

      {tileCoords.map((tile) => (
        <Image
          key={tile.key}
          source={tileSource}
          fadeDuration={0}
          resizeMode="stretch"
          style={[styles.tileImage, { left: tile.left, top: tile.top }]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  tileImage: {
    position: 'absolute',
    width: TILE_DP,
    height: TILE_DP,
  },
});

export const ChatWallpaper = React.memo(ChatWallpaperComponent);
ChatWallpaper.displayName = 'ChatWallpaper';

export default ChatWallpaper;
