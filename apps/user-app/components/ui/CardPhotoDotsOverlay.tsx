import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export interface CardPhotoDotsOverlayProps {
  count: number;
  activeIndex: number;
  bottomOffset?: number;
}

const SCRIM_COLORS = ['rgba(18, 17, 16, 0)', 'rgba(18, 17, 16, 0.36)'] as const;
const SCRIM_LOCATIONS = [0, 1] as const;

/**
 * Zillow-style symmetrical circular photo pagination dots over a feather-soft
 * bottom vignette. Uses zero idle Reanimated allocations for 60/120fps FlatList scroll.
 */
export const CardPhotoDotsOverlay = React.memo<CardPhotoDotsOverlayProps>(
  function CardPhotoDotsOverlay({ count, activeIndex, bottomOffset = 11 }) {
    if (count <= 0) {
      return null;
    }

    return (
      <>
        <LinearGradient
          colors={SCRIM_COLORS}
          locations={SCRIM_LOCATIONS}
          style={styles.bottomGradient}
          pointerEvents="none"
        />

        {count > 1 ? (
          <View
            style={[styles.dotsRow, { bottom: bottomOffset }]}
            pointerEvents="none"
          >
            {Array.from({ length: count }).map((_, idx) => {
              const isActive = idx === activeIndex;
              return (
                <View key={`dot-slot-${idx}`} style={styles.dotSlot}>
                  <View
                    style={[
                      styles.dot,
                      isActive ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                </View>
              );
            })}
          </View>
        ) : null}
      </>
    );
  }
);

CardPhotoDotsOverlay.displayName = 'CardPhotoDotsOverlay';

const styles = StyleSheet.create({
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 48,
  },
  dotsRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dotSlot: {
    width: 8,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.28,
    shadowRadius: 2,
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
    transform: [{ scale: 1.28 }],
  },
  dotInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.56)',
  },
});

export default CardPhotoDotsOverlay;
