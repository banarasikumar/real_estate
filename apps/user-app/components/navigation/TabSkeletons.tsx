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
          <SkeletonBlock width={150} height={30} borderRadius={9} style={{ marginBottom: 8 }} />
          <SkeletonBlock width={172} height={12} borderRadius={6} />
        </View>
        <SkeletonBlock width={36} height={36} borderRadius={18} style={{ marginTop: 10 }} />
      </View>

      {/* Slim Search Pill */}
      <SkeletonBlock
        width="100%"
        height={42}
        borderRadius={20}
        style={{ marginBottom: 12 }}
      />

      {/* Compact Filter Pills */}
      <View style={styles.messagesFilterRow}>
        <SkeletonBlock width={58} height={32} borderRadius={16} />
        <SkeletonBlock width={82} height={32} borderRadius={16} />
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
 * Pixel-matched skeleton for the Profile screen.
 */
export const ProfileSkeleton = React.memo(function ProfileSkeleton() {
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={false}>
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.surface, borderColor: colors.borderHairline },
        ]}
      >
        <SkeletonBlock width={60} height={60} borderRadius={30} style={{ marginRight: 16 }} />
        <View style={{ flex: 1, gap: 7 }}>
          <SkeletonBlock width="52%" height={18} borderRadius={6} />
          <SkeletonBlock width="76%" height={12} borderRadius={5} />
          <SkeletonBlock width={132} height={22} borderRadius={11} />
        </View>
      </View>

      <SkeletonBlock
        width="100%"
        height={110}
        borderRadius={16}
        style={{ marginBottom: 20 }}
      />

      {[0, 1].map((section) => (
        <View key={section} style={{ marginBottom: 20 }}>
          <SkeletonBlock width={110} height={12} borderRadius={5} style={{ marginBottom: 8 }} />
          <View
            style={[
              styles.menuGroupSkeleton,
              { backgroundColor: colors.surface, borderColor: colors.borderHairline },
            ]}
          >
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.menuRowSkeleton}>
                <SkeletonBlock width={36} height={36} borderRadius={10} style={{ marginRight: 12 }} />
                <SkeletonBlock width={row === 1 ? '62%' : '48%'} height={14} borderRadius={6} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </ShimmerCanvas>
  );
});

/**
 * Pixel-matched skeleton for the Enquiries screen.
 */
export const EnquiriesSkeleton = React.memo(function EnquiriesSkeleton() {
  const { colors } = useAppTheme();

  return (
    <ShimmerCanvas respectTopInset={false}>
      <View style={[styles.pillRow, { marginBottom: 16 }]}>
        <SkeletonBlock width={64} height={32} borderRadius={16} />
        <SkeletonBlock width={94} height={32} borderRadius={16} />
        <SkeletonBlock width={84} height={32} borderRadius={16} />
        <SkeletonBlock width={98} height={32} borderRadius={16} />
      </View>

      {[0, 1, 2].map((idx) => (
        <View
          key={idx}
          style={[
            styles.enquiryCardSkeleton,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
          <View style={styles.enquiryHeadSkeleton}>
            <SkeletonBlock width={56} height={56} borderRadius={10} style={{ marginRight: 12 }} />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBlock width="78%" height={15} borderRadius={6} />
              <SkeletonBlock width="58%" height={11} borderRadius={5} />
              <SkeletonBlock width="34%" height={14} borderRadius={5} />
            </View>
          </View>

          <SkeletonBlock width="100%" height={34} borderRadius={8} style={{ marginBottom: 12 }} />
          <SkeletonBlock width="100%" height={60} borderRadius={10} style={{ marginBottom: 12 }} />

          <View style={styles.enquiryFooterSkeleton}>
            <SkeletonBlock width="46%" height={38} borderRadius={10} />
            <SkeletonBlock width="50%" height={38} borderRadius={10} />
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
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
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
  enquiryCardSkeleton: {
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
  },
  enquiryHeadSkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  enquiryFooterSkeleton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});

export default ForYouSkeleton;
