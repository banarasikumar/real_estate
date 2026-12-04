import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ShimmerCanvas, SkeletonBlock } from '../ui/ShimmerCanvas';
import { COLORS, RADII } from '../../theme/tokens';

/**
 * Pixel-matched skeleton for the For You flagship screen.
 * Mirrors header + City strip + Lifestyle strip + 420px Hero Spotlight + Horizontal Rail peek.
 */
export const ForYouSkeleton = React.memo(function ForYouSkeleton() {
  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={118} height={11} borderRadius={6} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={210} height={32} borderRadius={9} />
        </View>
        <SkeletonBlock width={88} height={28} borderRadius={14} style={{ marginTop: 12 }} />
      </View>

      {/* City Filter Strip */}
      <View style={styles.pillRow}>
        <SkeletonBlock width={94} height={36} borderRadius={18} />
        <SkeletonBlock width={90} height={36} borderRadius={18} />
        <SkeletonBlock width={104} height={36} borderRadius={18} />
        <SkeletonBlock width={96} height={36} borderRadius={18} />
      </View>

      {/* Lifestyle Filter Strip */}
      <View style={styles.lifestyleRow}>
        <SkeletonBlock width={54} height={30} borderRadius={15} />
        <SkeletonBlock width={72} height={30} borderRadius={15} />
        <SkeletonBlock width={92} height={30} borderRadius={15} />
        <SkeletonBlock width={98} height={30} borderRadius={15} />
      </View>

      {/* Section 1: Today's Spotlight */}
      <View style={styles.sectionHeaderRow}>
        <View>
          <SkeletonBlock width={112} height={10} borderRadius={5} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={186} height={20} borderRadius={7} />
        </View>
        <SkeletonBlock width={92} height={16} borderRadius={8} />
      </View>

      {/* 420px Hero Card */}
      <SkeletonBlock
        width="100%"
        height={420}
        borderRadius={RADII.hero}
        style={{ marginBottom: 26 }}
      />

      {/* Section 2: Horizontal Rail */}
      <View style={styles.sectionHeaderRow}>
        <View>
          <SkeletonBlock width={174} height={18} borderRadius={7} style={{ marginBottom: 6 }} />
          <SkeletonBlock width={230} height={12} borderRadius={6} />
        </View>
      </View>

      <View style={styles.railRow}>
        <View style={styles.railCard}>
          <SkeletonBlock width="100%" height={184} borderRadius={0} />
          <View style={styles.railBody}>
            <SkeletonBlock width="48%" height={20} borderRadius={6} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="84%" height={14} borderRadius={6} style={{ marginBottom: 6 }} />
            <SkeletonBlock width="62%" height={12} borderRadius={6} />
          </View>
        </View>
        <View style={[styles.railCard, { opacity: 0.7 }]}>
          <SkeletonBlock width="100%" height={184} borderRadius={0} />
          <View style={styles.railBody}>
            <SkeletonBlock width="52%" height={20} borderRadius={6} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="78%" height={14} borderRadius={6} />
          </View>
        </View>
      </View>
    </ShimmerCanvas>
  );
});

/**
 * Pixel-matched skeleton for the Saved Portal screen.
 * Mirrors header + segmented switcher + filter/sort row + 2 full-width luxury home cards.
 */
export const SavedSkeleton = React.memo(function SavedSkeleton() {
  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={124} height={30} borderRadius={9} style={{ marginBottom: 8 }} />
          <SkeletonBlock width={180} height={12} borderRadius={6} />
        </View>
        <SkeletonBlock width={72} height={30} borderRadius={15} style={{ marginTop: 10 }} />
      </View>

      {/* Segmented Switcher */}
      <SkeletonBlock
        width="100%"
        height={44}
        borderRadius={RADII.segmented}
        style={{ marginBottom: 14 }}
      />

      {/* Sub-filter & Sort Strip */}
      <View style={styles.savedFilterRow}>
        <View style={styles.savedFilterLeft}>
          <SkeletonBlock width={64} height={32} borderRadius={16} />
          <SkeletonBlock width={78} height={32} borderRadius={16} />
          <SkeletonBlock width={78} height={32} borderRadius={16} />
        </View>
        <SkeletonBlock width={86} height={32} borderRadius={16} />
      </View>

      {/* 2 Full-Width Saved Home Card Placeholders */}
      {[0, 1].map((idx) => (
        <View key={idx} style={styles.savedCard}>
          <SkeletonBlock width="100%" height={216} borderRadius={0} />
          <View style={styles.savedCardBody}>
            <SkeletonBlock width="42%" height={22} borderRadius={6} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="78%" height={16} borderRadius={6} style={{ marginBottom: 7 }} />
            <SkeletonBlock width="58%" height={12} borderRadius={6} style={{ marginBottom: 10 }} />
            <SkeletonBlock width="66%" height={12} borderRadius={6} />
          </View>
        </View>
      ))}
    </ShimmerCanvas>
  );
});

/**
 * Pixel-matched skeleton for the Messages inbox screen.
 * Mirrors header + rounded search pill + All/Unread segmented bar + 5 dual-avatar thread cards.
 */
export const MessagesSkeleton = React.memo(function MessagesSkeleton() {
  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={150} height={30} borderRadius={9} style={{ marginBottom: 8 }} />
          <SkeletonBlock width={172} height={12} borderRadius={6} />
        </View>
      </View>

      {/* Search Pill */}
      <SkeletonBlock
        width="100%"
        height={46}
        borderRadius={16}
        style={{ marginBottom: 12 }}
      />

      {/* Segmented Control */}
      <SkeletonBlock
        width="100%"
        height={44}
        borderRadius={RADII.segmented}
        style={{ marginBottom: 16 }}
      />

      {/* 5 Dual-Avatar Elevated Thread Cards */}
      {[0, 1, 2, 3, 4].map((idx) => (
        <View key={idx} style={styles.threadSkeletonCard}>
          <SkeletonBlock width={56} height={56} borderRadius={16} style={{ marginRight: 14 }} />
          <View style={styles.threadSkeletonBody}>
            <View style={styles.threadSkeletonTop}>
              <SkeletonBlock width="48%" height={15} borderRadius={6} />
              <SkeletonBlock width={38} height={11} borderRadius={5} />
            </View>
            <SkeletonBlock width="64%" height={11} borderRadius={5} style={{ marginBottom: 7 }} />
            <SkeletonBlock width="86%" height={12} borderRadius={6} />
          </View>
        </View>
      ))}
    </ShimmerCanvas>
  );
});

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    height: 74,
    marginBottom: 0,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  lifestyleRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  railRow: {
    flexDirection: 'row',
    gap: 14,
  },
  railCard: {
    width: 292,
    borderRadius: RADII.card,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  railBody: {
    padding: 14,
  },
  savedFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  savedFilterLeft: {
    flexDirection: 'row',
    gap: 8,
  },
  savedCard: {
    width: '100%',
    borderRadius: RADII.feedCard,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 16,
  },
  savedCardBody: {
    padding: 16,
  },
  threadSkeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  threadSkeletonBody: {
    flex: 1,
  },
  threadSkeletonTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
});

export default ForYouSkeleton;
