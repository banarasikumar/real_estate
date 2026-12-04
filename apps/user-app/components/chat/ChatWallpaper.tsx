import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const CHAT_EDITORIAL_ART = require('../../assets/chat-editorial-art.png');

/**
 * Memoized, zero-network bespoke architectural editorial watercolor & fine-line backdrop
 * layered with a soft champagne readability veil behind open chat threads.
 */
const ChatWallpaperComponent: React.FC = () => {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, styles.baseFill]} />

      <Image
        source={CHAT_EDITORIAL_ART}
        resizeMode="cover"
        fadeDuration={0}
        style={[StyleSheet.absoluteFill, styles.artImage]}
      />

      <LinearGradient
        colors={[
          'rgba(252, 249, 245, 0.34)',
          'rgba(252, 249, 245, 0.22)',
          'rgba(252, 249, 245, 0.36)',
        ]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

export const ChatWallpaper = React.memo(ChatWallpaperComponent);
ChatWallpaper.displayName = 'ChatWallpaper';

const styles = StyleSheet.create({
  baseFill: {
    backgroundColor: '#f8f4ee',
  },
  artImage: {
    width: '100%',
    height: '100%',
    opacity: 0.78,
  },
});

export default ChatWallpaper;
