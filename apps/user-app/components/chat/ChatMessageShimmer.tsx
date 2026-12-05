import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { ChatThemeConfig } from './chatThemes';

interface ChatMessageShimmerProps {
  theme: ChatThemeConfig;
}

const SHIMMER_ROWS: ReadonlyArray<{ isUser: boolean; widthPct: `${number}%`; height: number }> = [
  { isUser: false, widthPct: '64%', height: 42 },
  { isUser: true, widthPct: '50%', height: 38 },
  { isUser: false, widthPct: '74%', height: 54 },
  { isUser: true, widthPct: '58%', height: 40 },
];

/**
 * Subtle, conditional bubble placeholders shown ONLY when an uncached cold thread
 * takes longer than the ~220ms slide-in transition.
 */
export const ChatMessageShimmer: React.FC<ChatMessageShimmerProps> = React.memo(
  function ChatMessageShimmer({ theme }) {
    const opacity = useSharedValue(0);

    useEffect(() => {
      opacity.value = withTiming(1, {
        duration: 160,
        easing: Easing.out(Easing.cubic),
      });
      return () => {
        cancelAnimation(opacity);
      };
    }, [opacity]);

    const fadeStyle = useAnimatedStyle(() => ({
      opacity: opacity.value,
    }));

    const incomingBg = theme.isDark
      ? 'rgba(30, 41, 59, 0.78)'
      : 'rgba(255, 255, 255, 0.84)';
    const outgoingBg = theme.isDark
      ? 'rgba(225, 29, 72, 0.24)'
      : 'rgba(225, 29, 72, 0.14)';

    return (
      <Animated.View style={[styles.shimmerStack, fadeStyle]}>
        {SHIMMER_ROWS.map((row, idx) => (
          <View
            key={idx}
            style={[
              styles.shimmerRow,
              row.isUser ? styles.bubbleRowRight : styles.bubbleRowLeft,
            ]}
          >
            <View
              style={[
                styles.shimmerBubble,
                {
                  width: row.widthPct,
                  height: row.height,
                  backgroundColor: row.isUser ? outgoingBg : incomingBg,
                  borderColor: row.isUser ? 'transparent' : theme.incomingBorder,
                },
              ]}
            />
          </View>
        ))}
      </Animated.View>
    );
  }
);

export default ChatMessageShimmer;

const styles = StyleSheet.create({
  shimmerStack: {
    gap: 10,
    paddingBottom: 8,
  },
  shimmerRow: {
    flexDirection: 'row',
  },
  bubbleRowRight: {
    justifyContent: 'flex-end',
  },
  bubbleRowLeft: {
    justifyContent: 'flex-start',
  },
  shimmerBubble: {
    borderRadius: 20,
    borderWidth: 1,
  },
});
