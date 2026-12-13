import React, { useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@repo/api';
import { TactilePressable } from '../components/ui/TactilePressable';
import { useUserProfile, getEffectiveProfileUserId } from '../services/userProfileStore';
import { openOwnerDownloadPage } from '../utils/ownerPortalLinks';
import { triggerSelectionHaptic, triggerSuccessHaptic } from '../utils/haptics';
import {
  RADII,
  type ShadowTokens,
  type ThemePalette,
} from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';

const PARTNER_HIGHLIGHTS = [
  {
    icon: 'videocam-outline' as const,
    title: '4-Tier Media Tours',
    subtitle: 'Photos, 90s walkthroughs, 360° & floor plans',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    title: 'RERA Verification',
    subtitle: 'Verified badge across every published listing',
  },
  {
    icon: 'analytics-outline' as const,
    title: 'Live Leads & Insights',
    subtitle: 'Direct seeker chats, tour requests & analytics',
  },
] as const;

export default function PartnerPortalScreen() {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows), [colors, shadows]);
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { profile } = useUserProfile(getEffectiveProfileUserId(user?.id));

  const heroProgress = useSharedValue(0);
  const listProgress = useSharedValue(0);
  const ctaProgress = useSharedValue(0);

  useEffect(() => {
    const timingCfg = {
      duration: 340,
      easing: Easing.out(Easing.cubic),
    };
    heroProgress.value = withTiming(1, timingCfg);
    listProgress.value = withDelay(75, withTiming(1, timingCfg));
    ctaProgress.value = withDelay(140, withTiming(1, timingCfg));

    return () => {
      cancelAnimation(heroProgress);
      cancelAnimation(listProgress);
      cancelAnimation(ctaProgress);
    };
  }, [heroProgress, listProgress, ctaProgress]);

  const heroAnimatedStyle = useAnimatedStyle(() => ({
    opacity: heroProgress.value,
    transform: [{ translateY: (1 - heroProgress.value) * 16 }],
  }));

  const listAnimatedStyle = useAnimatedStyle(() => ({
    opacity: listProgress.value,
    transform: [{ translateY: (1 - listProgress.value) * 14 }],
  }));

  const ctaAnimatedStyle = useAnimatedStyle(() => ({
    opacity: ctaProgress.value,
    transform: [{ translateY: (1 - ctaProgress.value) * 12 }],
  }));

  const isPartnerRole =
    profile?.role === 'OWNER' ||
    profile?.role === 'ADMIN' ||
    profile?.role === 'SUPER_ADMIN';

  const handleBack = useCallback(() => {
    triggerSelectionHaptic();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/profile' as any);
    }
  }, [router]);

  const handleDownload = useCallback(() => {
    triggerSuccessHaptic();
    void openOwnerDownloadPage();
  }, []);

  const gradientColors = useMemo(
    () =>
      isDark
        ? (['rgba(56, 186, 200, 0.16)', 'rgba(21, 30, 34, 0.35)', colors.canvas] as const)
        : (['rgba(13, 110, 122, 0.10)', 'rgba(241, 236, 228, 0.45)', colors.canvas] as const),
    [isDark, colors.canvas]
  );

  return (
    <View style={styles.root}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <LinearGradient
        pointerEvents="none"
        colors={gradientColors}
        locations={[0, 0.48, 1]}
        style={styles.ambientTopGlow}
      />

      {/* Minimal Floating Top Back Button */}
      <View style={[styles.floatingHeader, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={handleBack}
          activeOpacity={0.78}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back to Account"
        >
          <Ionicons name="chevron-back" size={21} color={colors.inkPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.heroBlock, heroAnimatedStyle]}>
          <View style={styles.emblemHalo}>
            <View style={styles.emblemCore}>
              <Ionicons name="business" size={26} color={colors.brandForeground} />
            </View>
          </View>

          <Text style={styles.kicker}>
            {isPartnerRole ? 'VERIFIED PARTNER ACCESS' : 'OWNER STUDIO'}
          </Text>

          <Text style={styles.headline}>
            List properties.{'\n'}Close faster.
          </Text>

          <Text style={styles.subheadline}>
            Publish residences across India with rich media walkthroughs and connect directly with
            verified buyers.
          </Text>
        </Animated.View>

        <Animated.View style={[styles.highlightsList, listAnimatedStyle]}>
          {PARTNER_HIGHLIGHTS.map((item) => (
            <View key={item.title} style={styles.highlightRow}>
              <View style={styles.highlightIconWrap}>
                <Ionicons name={item.icon} size={18} color={colors.brandPrimary} />
              </View>
              <View style={styles.highlightCopy}>
                <Text style={styles.highlightTitle}>{item.title}</Text>
                <Text style={styles.highlightSub}>{item.subtitle}</Text>
              </View>
            </View>
          ))}
        </Animated.View>
      </ScrollView>

      {/* Single Primary CTA */}
      <Animated.View
        style={[
          styles.bottomDock,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ctaAnimatedStyle,
        ]}
      >
        <TactilePressable
          style={styles.primaryCta}
          onPress={handleDownload}
          accessibilityLabel="Download Owner App"
        >
          <Ionicons
            name="download-outline"
            size={19}
            color={colors.brandForeground}
            style={{ marginRight: 9 }}
          />
          <Text style={styles.primaryCtaText}>Download Owner App</Text>
        </TactilePressable>
      </Animated.View>
    </View>
  );
}

const createStyles = (colors: ThemePalette, shadows: ShadowTokens) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    ambientTopGlow: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 340,
    },
    floatingHeader: {
      paddingHorizontal: 16,
      paddingBottom: 6,
      zIndex: 10,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.card,
    },
    scroll: {
      flex: 1,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: 26,
      paddingTop: 12,
      paddingBottom: 24,
    },
    heroBlock: {
      alignItems: 'center',
      marginBottom: 34,
    },
    emblemHalo: {
      width: 84,
      height: 84,
      borderRadius: 28,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 22,
      ...shadows.card,
    },
    emblemCore: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: colors.brandPrimary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    kicker: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 1.4,
      color: colors.brandPrimary,
      marginBottom: 10,
      textAlign: 'center',
    },
    headline: {
      fontSize: 32,
      lineHeight: 38,
      fontWeight: '800',
      letterSpacing: -0.8,
      color: colors.inkPrimary,
      textAlign: 'center',
      marginBottom: 12,
    },
    subheadline: {
      fontSize: 14.5,
      lineHeight: 21.5,
      color: colors.inkSecondary,
      textAlign: 'center',
      maxWidth: 316,
    },
    highlightsList: {
      gap: 14,
      maxWidth: 360,
      width: '100%',
      alignSelf: 'center',
    },
    highlightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      borderRadius: 18,
      paddingHorizontal: 15,
      paddingVertical: 13.5,
      ...shadows.card,
    },
    highlightIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 13,
    },
    highlightCopy: {
      flex: 1,
    },
    highlightTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.inkPrimary,
      marginBottom: 1.5,
    },
    highlightSub: {
      fontSize: 12,
      lineHeight: 16.5,
      color: colors.inkMuted,
    },
    bottomDock: {
      paddingHorizontal: 22,
      paddingTop: 10,
      backgroundColor: colors.canvas,
    },
    primaryCta: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      height: 54,
      backgroundColor: colors.brandPrimary,
      borderRadius: RADII.pill,
      ...shadows.floating,
    },
    primaryCtaText: {
      fontSize: 15.5,
      fontWeight: '800',
      letterSpacing: -0.1,
      color: colors.brandForeground,
    },
  });
