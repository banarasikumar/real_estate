import React from 'react';
import { View, StyleSheet } from 'react-native';
import { ShimmerCanvas, SkeletonBlock } from '../ui/ShimmerCanvas';
import { RADII } from '../../theme/tokens';
import { useAppTheme } from '../../theme/ThemeProvider';

/**
 * Pixel-matched skeleton for the For You flagship screen.
 * Mirrors header + City strip + Lifestyle strip + 420px Hero Spotlight + Horizontal Rail peek.
 */
export const ForYouSkeleton = React.memo(function ForYouSkeleton() {
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={118} height={11} borderRadius={6} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={194} height={30} borderRadius={9} />
        </View>
        <SkeletonBlock width={88} height={28} borderRadius={14} style={{ marginTop: 18 }} />
      </View>

      {/* Market Pill + Lifestyle Filter Strip */}
      <View style={styles.lifestyleRow}>
        <SkeletonBlock width={104} height={32} borderRadius={16} />
        <SkeletonBlock width={54} height={32} borderRadius={16} />
        <SkeletonBlock width={72} height={32} borderRadius={16} />
        <SkeletonBlock width={92} height={32} borderRadius={16} />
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
        <View
          style={[
            styles.railCard,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
          <SkeletonBlock width="100%" height={184} borderRadius={0} />
          <View style={styles.railBody}>
            <SkeletonBlock width="48%" height={20} borderRadius={6} style={{ marginBottom: 8 }} />
            <SkeletonBlock width="84%" height={14} borderRadius={6} style={{ marginBottom: 6 }} />
            <SkeletonBlock width="62%" height={12} borderRadius={6} />
          </View>
        </View>
        <View
          style={[
            styles.railCard,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline, opacity: 0.7 },
          ]}
        >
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
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={148} height={11} borderRadius={6} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={116} height={30} borderRadius={9} />
        </View>
        <SkeletonBlock width={72} height={30} borderRadius={15} style={{ marginTop: 18 }} />
      </View>

      {/* Collections Strip */}
      <View style={styles.pillRow}>
        <SkeletonBlock width={108} height={32} borderRadius={16} />
        <SkeletonBlock width={76} height={32} borderRadius={16} />
        <SkeletonBlock width={114} height={32} borderRadius={16} />
      </View>

      {/* Sub-filter, Sort & Compare Strip */}
      <View style={styles.savedFilterRow}>
        <View style={styles.savedFilterLeft}>
          <SkeletonBlock width={60} height={32} borderRadius={16} />
          <SkeletonBlock width={68} height={32} borderRadius={16} />
        </View>
        <View style={styles.savedFilterLeft}>
          <SkeletonBlock width={76} height={32} borderRadius={16} />
          <SkeletonBlock width={84} height={32} borderRadius={16} />
        </View>
      </View>

      {/* 2 Full-Width Saved Home Card Placeholders */}
      {[0, 1].map((idx) => (
        <View
          key={idx}
          style={[
            styles.savedCard,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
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
 * Pixel-matched skeleton for the Concierge Residence Card Messages inbox.
 */
export const MessagesSkeleton = React.memo(function MessagesSkeleton() {
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={true} style={{ backgroundColor: colors.canvas }}>
      {/* Editorial Header (matches HEADER_EXPANDED_HEIGHT = 86px) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={156} height={11} borderRadius={6} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={142} height={30} borderRadius={9} />
        </View>
        <SkeletonBlock width={36} height={36} borderRadius={18} style={{ marginTop: 18 }} />
      </View>

      {/* Slim Search Pill + Options Button */}
      <View style={styles.messagesSearchRow}>
        <SkeletonBlock width="84%" height={42} borderRadius={20} style={{ flex: 1 }} />
        <SkeletonBlock width={42} height={42} borderRadius={21} />
      </View>

      {/* Compact Filter Pills (All · Unread · Tours) */}
      <View style={styles.messagesFilterRow}>
        <SkeletonBlock width={58} height={32} borderRadius={16} />
        <SkeletonBlock width={82} height={32} borderRadius={16} />
        <SkeletonBlock width={76} height={32} borderRadius={16} />
      </View>

      {/* 4 Elevated Residence Card Placeholders */}
      {[0, 1, 2, 3].map((idx) => (
        <View
          key={idx}
          style={[
            styles.residenceSkeletonCard,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
          <SkeletonBlock
            width={64}
            height={64}
            borderRadius={15}
            style={{ marginRight: 13 }}
          />
          <View style={styles.threadSkeletonBody}>
            <View style={styles.threadSkeletonTop}>
              <SkeletonBlock width="54%" height={15} borderRadius={6} />
              <SkeletonBlock width={44} height={11} borderRadius={5} />
            </View>
            <SkeletonBlock width="68%" height={12} borderRadius={5} style={{ marginBottom: 7 }} />
            <SkeletonBlock width="84%" height={12} borderRadius={6} />
          </View>
        </View>
      ))}
    </ShimmerCanvas>
  );
});

/**
 * Pixel-matched skeleton for the streamlined Account screen.
 */
export const ProfileSkeleton = React.memo(function ProfileSkeleton() {
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={true}>
      {/* Floating Header Placeholder (matches expanded List Property pill) */}
      <View style={styles.headerRow}>
        <View>
          <SkeletonBlock width={140} height={10} borderRadius={5} style={{ marginBottom: 7 }} />
          <SkeletonBlock width={132} height={32} borderRadius={9} />
        </View>
        <SkeletonBlock width={108} height={30} borderRadius={15} style={{ marginTop: 18 }} />
      </View>

      {/* Identity Card */}
      <View
        style={[
          styles.profileCardWrap,
          { backgroundColor: colors.surface, borderColor: colors.borderHairline },
        ]}
      >
        <View style={[styles.profileTopRow, { marginBottom: 0 }]}>
          <SkeletonBlock width={66} height={66} borderRadius={33} style={{ marginRight: 14 }} />
          <View style={{ flex: 1, gap: 7 }}>
            <SkeletonBlock width="56%" height={18} borderRadius={6} />
            <SkeletonBlock width="78%" height={12} borderRadius={5} />
            <SkeletonBlock width={124} height={22} borderRadius={11} />
          </View>
        </View>
      </View>

      {/* Preferences & Alerts Group */}
      <SkeletonBlock width={138} height={11} borderRadius={5} style={{ marginBottom: 8 }} />
      <View
        style={[
          styles.menuGroupSkeleton,
          { backgroundColor: colors.surface, borderColor: colors.borderHairline, marginBottom: 20 },
        ]}
      >
        {[0, 1, 2, 3, 4].map((row) => (
          <View key={row} style={styles.menuRowSkeleton}>
            <SkeletonBlock width={36} height={36} borderRadius={11} style={{ marginRight: 12 }} />
            <SkeletonBlock width={row === 0 ? '60%' : '48%'} height={14} borderRadius={6} />
          </View>
        ))}
      </View>

      {/* Support & Privacy Group */}
      <SkeletonBlock width={126} height={11} borderRadius={5} style={{ marginBottom: 8 }} />
      <View
        style={[
          styles.menuGroupSkeleton,
          { backgroundColor: colors.surface, borderColor: colors.borderHairline },
        ]}
      >
        {[0, 1, 2].map((row) => (
          <View key={row} style={styles.menuRowSkeleton}>
            <SkeletonBlock width={36} height={36} borderRadius={11} style={{ marginRight: 12 }} />
            <SkeletonBlock width="54%" height={14} borderRadius={6} />
          </View>
        ))}
      </View>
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
  messagesSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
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
    overflow: 'hidden',
    borderWidth: 1,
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
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 16,
  },
  savedCardBody: {
    padding: 16,
  },
  messagesFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  residenceSkeletonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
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
  profileCardWrap: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 16,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  menuGroupSkeleton: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 4,
  },
  menuRowSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
});

export default ForYouSkeleton;
