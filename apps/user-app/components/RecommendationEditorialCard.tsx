import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADII, type ShadowTokens, type ThemePalette } from '../theme/tokens';
import { useAppTheme } from '../theme/ThemeProvider';
import {
  formatINRCompact,
  formatINRFull,
  formatINRPerSqft,
} from '../utils/currency';
import { TactilePressable } from './ui/TactilePressable';
import { SpringHeartButton } from './ui/SpringHeartButton';
import {
  SwipeableCardPhotoCarousel,
  extractCardPhotos,
} from './ui/SwipeableCardPhotoCarousel';

export type EditorialCardVariant = 'hero' | 'rail' | 'feed';

export interface RecommendationEditorialCardProps {
  item: any;
  matchScore?: number;
  matchReason?: string;
  /** Backwards-compatible flag; `variant` takes precedence when provided. */
  isTopPick?: boolean;
  variant?: EditorialCardVariant;
  onPress?: () => void;
  onSaveToggle?: () => void;
  onSaveLongPress?: () => void;
  isSaved?: boolean;
  style?: StyleProp<ViewStyle>;
  velocityBadge?: string;
}

const RAIL_CARD_WIDTH = 292;
const RAIL_IMAGE_HEIGHT = 184;
const HERO_CARD_HEIGHT = 420;
const FEED_IMAGE_HEIGHT = 224;

/**
 * Strips leading/inline emojis and stray decorative glyphs from recommendation strings
 * so card typography remains clean and editorial.
 */
export function sanitizeEditorialText(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s*[•·]\s*/g, ' · ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Smart price formatter adhering to Indian luxury notation (₹ Cr / ₹ L / ₹k).
 */
export function formatEditorialPrice(item: any): string {
  const price = item?.price ?? item?.salePrice ?? item?.rentPrice ?? 0;
  return formatINRCompact(price, item?.list_type);
}

const RecommendationEditorialCardComponent: React.FC<RecommendationEditorialCardProps> = ({
  item,
  matchScore,
  matchReason,
  isTopPick = false,
  variant,
  onPress,
  onSaveToggle,
  onSaveLongPress,
  isSaved = false,
  style,
  velocityBadge,
}) => {
  const { colors, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, shadows, isDark), [colors, shadows, isDark]);
  const { width: windowWidth } = useWindowDimensions();
  const cardVariant: EditorialCardVariant = variant ?? (isTopPick ? 'hero' : 'rail');

  const photos = useMemo(() => extractCardPhotos(item, 5), [item]);
  const primaryPhoto = photos[0];

  const score = matchScore ?? item?.matchScore ?? 98;
  const rawReason =
    matchReason ??
    item?.matchReason ??
    item?.aiRecommendationReason ??
    'Matches your preferred architectural style & price band';
  const cleanReason = useMemo(() => sanitizeEditorialText(rawReason), [rawReason]);

  const rawVelocity = velocityBadge ?? item?.velocityBadge;
  const cleanVelocity = useMemo(() => sanitizeEditorialText(rawVelocity), [rawVelocity]);

  const formattedCompactPrice = useMemo(() => formatEditorialPrice(item), [item]);
  const formattedFullPrice = useMemo(
    () => formatINRFull(item?.price ?? item?.salePrice ?? item?.rentPrice, item?.list_type),
    [item]
  );
  const pricePerSqft = useMemo(
    () => formatINRPerSqft(item?.price, item?.area_sqft, item?.list_type),
    [item?.price, item?.area_sqft, item?.list_type]
  );

  const city = item?.city || item?.address?.split(',')[1]?.trim() || 'India';
  const isRent = item?.list_type === 'RENT';
  const isVerified = item?.isVerified !== false && item?.is_verified !== false;

  const specsLine = useMemo(() => {
    const parts: string[] = [];
    if (item?.bedrooms !== undefined && item?.bedrooms !== null) {
      parts.push(`${item.bedrooms} bd`);
    }
    if (item?.bathrooms !== undefined && item?.bathrooms !== null) {
      parts.push(`${item.bathrooms} ba`);
    }
    if (item?.area_sqft) {
      parts.push(`${Number(item.area_sqft).toLocaleString('en-IN')} sqft`);
    }
    if (item?.prop_type && cardVariant === 'hero') {
      const label = String(item.prop_type);
      parts.push(label.charAt(0) + label.slice(1).toLowerCase());
    }
    return parts.join(' · ');
  }, [item?.bedrooms, item?.bathrooms, item?.area_sqft, item?.prop_type, cardVariant]);

  const fullWidthCardWidth = Math.min(Math.max(windowWidth - 32, 280), 600);

  // ---------------------------------------------------------------------------
  // 1. HERO VARIANT — Full-bleed flagship spotlight with multi-photo swipe
  // ---------------------------------------------------------------------------
  if (cardVariant === 'hero') {
    return (
      <View style={[styles.heroOuter, { width: fullWidthCardWidth }, style]}>
        <SwipeableCardPhotoCarousel
          photos={photos}
          width={fullWidthCardWidth}
          height={HERO_CARD_HEIGHT}
          borderRadius={RADII.hero}
          onPressPhoto={onPress}
          showScrim={true}
          topLeftOverlay={
            <View style={styles.heroMatchPill}>
              <Ionicons
                name="sparkles"
                size={12}
                color="#D9A760"
                style={styles.pillIcon}
              />
              <Text style={styles.heroMatchText}>{score}% Match</Text>
            </View>
          }
          topRightOverlay={
            <View style={styles.topRightRow}>
              <View style={styles.heroCityPill}>
                <Ionicons
                  name="location-sharp"
                  size={11}
                  color="#f8fafc"
                  style={styles.pillIcon}
                />
                <Text style={styles.heroCityText} numberOfLines={1}>
                  {city}
                </Text>
              </View>
              {isVerified && (
                <View style={styles.heroVerifiedPill}>
                  <Ionicons name="shield-checkmark" size={12} color="#3AC494" />
                </View>
              )}
              {onSaveToggle && (
                <SpringHeartButton
                  isSaved={isSaved}
                  onToggle={onSaveToggle}
                  onLongPress={onSaveLongPress}
                  variant="glass"
                  size={36}
                />
              )}
            </View>
          }
          bottomOverlay={
            <TactilePressable
              swipeSafe
              scaleTo={0.985}
              opacityTo={0.95}
              onPress={onPress}
              accessibilityLabel={`${item?.title || 'Spotlight Residence'}, ${formattedCompactPrice}`}
              style={styles.heroBottomInner}
            >
              <View style={styles.heroPriceRow}>
                <Text style={styles.heroPriceText}>{formattedCompactPrice}</Text>
                {pricePerSqft ? (
                  <View style={styles.heroSqftRatePill}>
                    <Text style={styles.heroSqftRateText}>{pricePerSqft}</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.heroTitleText} numberOfLines={2}>
                {item?.title || 'Prime Architectural Residence'}
              </Text>

              {item?.address ? (
                <View style={styles.heroAddressRow}>
                  <Ionicons
                    name="location"
                    size={12}
                    color="#cbd5e1"
                    style={styles.addressIcon}
                  />
                  <Text style={styles.heroAddressText} numberOfLines={1}>
                    {item.address}
                  </Text>
                </View>
              ) : null}

              {specsLine ? (
                <Text style={styles.heroSpecsText} numberOfLines={1}>
                  {specsLine}
                </Text>
              ) : null}

              {cleanReason ? (
                <View style={styles.heroInsightBar}>
                  <Ionicons
                    name="sparkles-outline"
                    size={13}
                    color="#D9A760"
                    style={styles.insightIcon}
                  />
                  <Text style={styles.heroInsightText} numberOfLines={1}>
                    {cleanReason}
                  </Text>
                </View>
              ) : null}
            </TactilePressable>
          }
        />
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. FEED VARIANT — Vertical full-width Airbnb multi-photo editorial card
  // ---------------------------------------------------------------------------
  if (cardVariant === 'feed') {
    return (
      <View style={[styles.feedCard, { width: fullWidthCardWidth }, style]}>
        <SwipeableCardPhotoCarousel
          photos={photos}
          width={fullWidthCardWidth - 2}
          height={FEED_IMAGE_HEIGHT}
          borderRadius={0}
          onPressPhoto={onPress}
          showScrim={false}
          dotsBottomOffset={10}
          topLeftOverlay={
            <View style={styles.glassMatchBadge}>
              <Ionicons
                name={cleanVelocity ? 'flame' : 'sparkles'}
                size={11}
                color={cleanVelocity ? '#E86A54' : '#D9A760'}
                style={styles.pillIcon}
              />
              <Text style={styles.glassMatchText} numberOfLines={1}>
                {cleanVelocity || `${score}% Match`}
              </Text>
            </View>
          }
          topRightOverlay={
            onSaveToggle ? (
              <SpringHeartButton
                isSaved={isSaved}
                onToggle={onSaveToggle}
                onLongPress={onSaveLongPress}
                variant="glass"
                size={36}
              />
            ) : undefined
          }
        />

        <TactilePressable
          swipeSafe
          scaleTo={0.985}
          opacityTo={0.94}
          onPress={onPress}
          accessibilityLabel={`${item?.title || 'Residence'}, ${formattedFullPrice}`}
          style={styles.feedBody}
        >
          <View style={styles.lightPriceRow}>
            <Text style={styles.feedPriceText}>{formattedFullPrice}</Text>
            <View style={styles.rightTagCluster}>
              {pricePerSqft ? (
                <Text style={styles.feedRateText}>{pricePerSqft}</Text>
              ) : null}
              <View style={styles.listTag}>
                <Text style={styles.listTagText}>
                  {isRent ? 'RENT' : 'SALE'}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.feedTitleText} numberOfLines={1}>
            {item?.title || 'Luxury Residence'}
          </Text>

          {item?.address ? (
            <View style={styles.lightAddressRow}>
              <Ionicons
                name="location-sharp"
                size={13}
                color={colors.inkMuted}
                style={styles.addressIcon}
              />
              <Text style={styles.lightAddressText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          ) : null}

          <View style={styles.feedSpecsRow}>
            {specsLine ? (
              <Text style={styles.lightSpecsText}>{specsLine}</Text>
            ) : null}
            {item?.prop_type ? (
              <View style={styles.propTypeChip}>
                <Text style={styles.propTypeText}>{item.prop_type}</Text>
              </View>
            ) : null}
          </View>

          {cleanReason ? (
            <View style={styles.lightInsightRow}>
              <Ionicons
                name="sparkles-outline"
                size={13}
                color={colors.brandPrimary}
                style={styles.insightIcon}
              />
              <Text style={styles.lightInsightText} numberOfLines={1}>
                {cleanReason}
              </Text>
            </View>
          ) : null}
        </TactilePressable>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. RAIL VARIANT — Airbnb-inspired clean light horizontal rail card
  //    Single crisp photo (no inner horizontal pager) to avoid rail scroll conflict.
  // ---------------------------------------------------------------------------
  const isVelocityTrending = Boolean(cleanVelocity);

  return (
    <View style={[styles.railCard, style]}>
      <TactilePressable
        swipeSafe
        scaleTo={0.98}
        opacityTo={0.94}
        onPress={onPress}
        accessibilityLabel={`${item?.title || 'Curated Residence'}, ${formattedCompactPrice}`}
      >
        <View style={styles.railMediaWrap}>
          <Image
            source={{ uri: primaryPhoto }}
            fadeDuration={0}
            style={styles.railImage}
            resizeMode="cover"
          />

          {/* Bottom Photo Count Indicator */}
          <View pointerEvents="none" style={styles.photoCountBadge}>
            <Ionicons
              name="images-outline"
              size={11}
              color="#ffffff"
              style={{ marginRight: 4 }}
            />
            <Text style={styles.photoCountText}>{photos.length}</Text>
          </View>
        </View>

        {/* Clean White Body */}
        <View style={styles.railBody}>
          <View style={styles.lightPriceRow}>
            <Text style={styles.railPriceText}>{formattedCompactPrice}</Text>
            <View style={styles.listTag}>
              <Text style={styles.listTagText}>{isRent ? 'LEASE' : 'SALE'}</Text>
            </View>
          </View>

          <Text style={styles.railTitleText} numberOfLines={1}>
            {item?.title || 'Luxury Residence'}
          </Text>

          {item?.address ? (
            <View style={styles.lightAddressRow}>
              <Ionicons
                name="location-sharp"
                size={12}
                color={colors.inkMuted}
                style={styles.addressIcon}
              />
              <Text style={styles.lightAddressText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          ) : null}

          {specsLine ? (
            <Text style={styles.lightSpecsText} numberOfLines={1}>
              {specsLine}
            </Text>
          ) : null}

          {cleanReason ? (
            <View style={styles.lightInsightRow}>
              <Ionicons
                name="sparkles-outline"
                size={12}
                color={colors.brandPrimary}
                style={styles.insightIcon}
              />
              <Text style={styles.lightInsightText} numberOfLines={1}>
                {cleanReason}
              </Text>
            </View>
          ) : null}
        </View>
      </TactilePressable>

      {/* Top Row Overlays kept outside TactilePressable so Heart tap/long-press never collides */}
      <View pointerEvents="box-none" style={styles.railTopOverlay}>
        <View
          pointerEvents="none"
          style={[
            styles.glassMatchBadge,
            isVelocityTrending && styles.velocityRosePill,
          ]}
        >
          <Ionicons
            name={
              isVelocityTrending
                ? cleanVelocity.toLowerCase().includes('price')
                  ? 'trending-down'
                  : 'flame'
                : 'sparkles'
            }
            size={11}
            color={isVelocityTrending ? '#ffffff' : '#E86A54'}
            style={styles.pillIcon}
          />
          <Text style={styles.glassMatchText} numberOfLines={1}>
            {isVelocityTrending ? cleanVelocity : `${score}% Match`}
          </Text>
        </View>

        {onSaveToggle && (
          <SpringHeartButton
            isSaved={isSaved}
            onToggle={onSaveToggle}
            onLongPress={onSaveLongPress}
            variant="glass"
            size={34}
          />
        )}
      </View>
    </View>
  );
};

export const RecommendationEditorialCard = React.memo(
  RecommendationEditorialCardComponent
);
RecommendationEditorialCard.displayName = 'RecommendationEditorialCard';

const createStyles = (colors: ThemePalette, shadows: ShadowTokens, isDark: boolean) =>
  StyleSheet.create({
    pillIcon: {
      marginRight: 4,
    },
    addressIcon: {
      marginRight: 4,
    },
    insightIcon: {
      marginRight: 6,
    },

    // Hero Variant
    heroOuter: {
      borderRadius: RADII.hero,
      ...shadows.hero,
    },
    heroMatchPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(22, 26, 27, 0.78)',
      paddingVertical: 6,
      paddingHorizontal: 11,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: 'rgba(217, 167, 96, 0.44)',
    },
    heroMatchText: {
      color: '#FAF7F2',
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
    topRightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroCityPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.glassDark,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.glassDarkBorder,
      maxWidth: 110,
    },
    heroCityText: {
      color: '#FAF7F2',
      fontSize: 11.5,
      fontWeight: '600',
    },
    heroVerifiedPill: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.glassDark,
      borderWidth: 1,
      borderColor: 'rgba(58, 196, 148, 0.42)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroBottomInner: {
      paddingHorizontal: 18,
      paddingBottom: 18,
    },
    heroPriceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    heroPriceText: {
      color: '#ffffff',
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.6,
    },
    heroSqftRatePill: {
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      borderWidth: 0.5,
      borderColor: 'rgba(255, 255, 255, 0.26)',
    },
    heroSqftRateText: {
      color: '#F2F6F7',
      fontSize: 11,
      fontWeight: '600',
    },
    heroTitleText: {
      color: '#ffffff',
      fontSize: 19,
      fontWeight: '700',
      lineHeight: 24,
      letterSpacing: -0.25,
      marginBottom: 4,
    },
    heroAddressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },
    heroAddressText: {
      color: '#D6D3CD',
      fontSize: 12.5,
      fontWeight: '500',
      flex: 1,
    },
    heroSpecsText: {
      color: '#E4DDD2',
      fontSize: 12,
      fontWeight: '600',
      marginBottom: 10,
    },
    heroInsightBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.14)',
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 11,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    heroInsightText: {
      color: '#FAF7F2',
      fontSize: 12,
      fontWeight: '500',
      flex: 1,
    },

    // Rail Variant
    railCard: {
      width: RAIL_CARD_WIDTH,
      backgroundColor: colors.surface,
      borderRadius: RADII.card,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    railMediaWrap: {
      width: '100%',
      height: RAIL_IMAGE_HEIGHT,
      position: 'relative',
      backgroundColor: colors.surfaceSubtle,
    },
    railImage: {
      width: '100%',
      height: '100%',
    },
    railTopOverlay: {
      position: 'absolute',
      top: 11,
      left: 11,
      right: 11,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    glassMatchBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(18, 17, 16, 0.74)',
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.22)',
      maxWidth: 196,
    },
    velocityRosePill: {
      backgroundColor: isDark ? 'rgba(202, 69, 46, 0.92)' : 'rgba(148, 101, 38, 0.92)',
      borderColor: 'rgba(217, 167, 96, 0.50)',
    },
    glassMatchText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.15,
    },
    photoCountBadge: {
      position: 'absolute',
      bottom: 10,
      right: 10,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(18, 17, 16, 0.68)',
      paddingHorizontal: 8,
      paddingVertical: 3.5,
      borderRadius: RADII.pill,
    },
    photoCountText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '700',
    },
    railBody: {
      padding: 14,
    },
    lightPriceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    railPriceText: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.4,
    },
    listTag: {
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      borderRadius: 6,
    },
    listTagText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.inkSecondary,
      letterSpacing: 0.4,
    },
    railTitleText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.15,
      marginBottom: 3,
    },
    lightAddressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 6,
    },
    lightAddressText: {
      flex: 1,
      fontSize: 12,
      fontWeight: '500',
      color: colors.inkMuted,
    },
    lightSpecsText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.inkSecondary,
      marginBottom: 10,
    },
    lightInsightRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.canvas,
      borderRadius: 10,
      paddingVertical: 7,
      paddingHorizontal: 9,
      borderWidth: 1,
      borderColor: colors.borderHairline,
    },
    lightInsightText: {
      flex: 1,
      fontSize: 11.5,
      fontWeight: '500',
      color: colors.inkSecondary,
    },

    // Feed Variant (Full-Width Vertical Multi-Photo)
    feedCard: {
      backgroundColor: colors.surface,
      borderRadius: RADII.feedCard,
      borderWidth: 1,
      borderColor: colors.borderHairline,
      overflow: 'hidden',
      ...shadows.card,
    },
    feedBody: {
      padding: 16,
    },
    feedPriceText: {
      fontSize: 21,
      fontWeight: '800',
      color: colors.inkPrimary,
      letterSpacing: -0.45,
    },
    rightTagCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    feedRateText: {
      fontSize: 11.5,
      fontWeight: '600',
      color: colors.inkMuted,
    },
    feedTitleText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.inkPrimary,
      letterSpacing: -0.2,
      marginBottom: 4,
    },
    feedSpecsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
    },
    propTypeChip: {
      backgroundColor: colors.brandSoft,
      borderWidth: 1,
      borderColor: colors.brandBorder,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: 6,
    },
    propTypeText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.brandPrimary,
      letterSpacing: 0.3,
    },
  });

export default RecommendationEditorialCard;
