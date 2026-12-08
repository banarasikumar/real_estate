import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StyleProp,
  ViewStyle,
  LayoutChangeEvent,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Polygon,
  Circle,
  Line,
} from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { OWNER_COLORS, EMERALD_TONAL_RAMP } from '../../theme/tokens';

export interface MarketCityMetric {
  city: string;
  portfolioPricePerSqft: number;
  marketMedianPricePerSqft: number;
  fairMinPricePerSqft: number;
  fairMaxPricePerSqft: number;
  totalListings?: number;
  note?: string;
}

export interface MarketPriceComparisonCardProps {
  data?: MarketCityMetric[];
  selectedCity?: string;
  onSelectCity?: (city: string) => void;
  title?: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_MARKET_DATA: MarketCityMetric[] = [
  {
    city: 'All Portfolio',
    portfolioPricePerSqft: 18500,
    marketMedianPricePerSqft: 17900,
    fairMinPricePerSqft: 16800,
    fairMaxPricePerSqft: 19200,
    totalListings: 6,
    note: 'Balanced portfolio pricing yields maximum qualified tour conversions across Indian metros.',
  },
  {
    city: 'Mumbai',
    portfolioPricePerSqft: 34500,
    marketMedianPricePerSqft: 33800,
    fairMinPricePerSqft: 31500,
    fairMaxPricePerSqft: 36000,
    totalListings: 3,
    note: 'Bandra & Worli luxury residences are positioned in the optimal fair value tier.',
  },
  {
    city: 'Bangalore',
    portfolioPricePerSqft: 12500,
    marketMedianPricePerSqft: 12100,
    fairMinPricePerSqft: 11200,
    fairMaxPricePerSqft: 13200,
    totalListings: 2,
    note: 'Indiranagar & Koramangala duplexes command steady +3.3% premium above median.',
  },
  {
    city: 'Delhi NCR',
    portfolioPricePerSqft: 16800,
    marketMedianPricePerSqft: 17200,
    fairMinPricePerSqft: 15900,
    fairMaxPricePerSqft: 18400,
    totalListings: 1,
    note: 'Golf Course Road luxury residence priced attractively for rapid closing.',
  },
];

export const MarketPriceComparisonCard: React.FC<MarketPriceComparisonCardProps> = ({
  data = DEFAULT_MARKET_DATA,
  selectedCity: controlledCity,
  onSelectCity,
  title = 'Price Competitiveness',
  subtitle = 'Portfolio vs. active luxury market comps',
  style,
}) => {
  const [internalCity, setInternalCity] = useState<string>(data[0]?.city || 'All Portfolio');
  const [gaugeWidth, setGaugeWidth] = useState<number>(300);

  const activeCityName = controlledCity ?? internalCity;

  const currentMetric = useMemo(() => {
    return (
      data.find((item) => item.city === activeCityName) ||
      data[0] ||
      DEFAULT_MARKET_DATA[0]
    );
  }, [data, activeCityName]);

  const handleCitySelect = (city: string) => {
    if (onSelectCity) {
      onSelectCity(city);
    } else {
      setInternalCity(city);
    }
  };

  const onGaugeLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0 && Math.abs(width - gaugeWidth) > 2) {
      setGaugeWidth(width);
    }
  };

  // Pricing analysis
  const {
    portfolioPricePerSqft,
    marketMedianPricePerSqft,
    fairMinPricePerSqft,
    fairMaxPricePerSqft,
  } = currentMetric;

  const diffPct =
    ((portfolioPricePerSqft - marketMedianPricePerSqft) /
      marketMedianPricePerSqft) *
    100;
  const isOptimal =
    portfolioPricePerSqft >= fairMinPricePerSqft &&
    portfolioPricePerSqft <= fairMaxPricePerSqft;
  const isBelowMarket = portfolioPricePerSqft < fairMinPricePerSqft;
  const isPremiumAbove = portfolioPricePerSqft > fairMaxPricePerSqft;

  // Gauge bounding: show span from -25% below median to +25% above median
  const gaugeMin = Math.round(marketMedianPricePerSqft * 0.78);
  const gaugeMax = Math.round(marketMedianPricePerSqft * 1.22);
  const totalSpan = Math.max(gaugeMax - gaugeMin, 1);

  // Pointer position clamped between 0 and 1
  const rawRatio = (portfolioPricePerSqft - gaugeMin) / totalSpan;
  const clampedRatio = Math.max(0.04, Math.min(0.96, rawRatio));
  const pointerX = Math.round(gaugeWidth * clampedRatio);

  // Zone boundary coordinates
  const zone1EndX = Math.round(
    gaugeWidth * Math.max(0.1, (fairMinPricePerSqft - gaugeMin) / totalSpan)
  );
  const zone2EndX = Math.round(
    gaugeWidth * Math.min(0.9, (fairMaxPricePerSqft - gaugeMin) / totalSpan)
  );

  return (
    <View style={[styles.card, style]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitles}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        {/* Optimal Checkmark Pill */}
        {isOptimal ? (
          <View style={styles.optimalPill}>
            <Ionicons name="checkmark-circle" size={14} color={OWNER_COLORS.brandPrimary} />
            <Text style={styles.optimalPillText}>Optimal Pricing</Text>
          </View>
        ) : isBelowMarket ? (
          <View style={styles.velocityPill}>
            <Ionicons name="flash" size={13} color={EMERALD_TONAL_RAMP.light.mid} />
            <Text style={styles.velocityPillText}>High Velocity</Text>
          </View>
        ) : (
          <View style={styles.premiumPill}>
            <Ionicons name="diamond" size={13} color={OWNER_COLORS.luxuryAccent} />
            <Text style={styles.premiumPillText}>Premium Tier</Text>
          </View>
        )}
      </View>

      {/* City Switcher Pills */}
      {data.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cityScrollContainer}
          style={styles.cityScrollView}
        >
          {data.map((item) => {
            const isSelected = item.city === activeCityName;
            return (
              <TouchableOpacity
                key={item.city}
                activeOpacity={0.8}
                onPress={() => handleCitySelect(item.city)}
                style={[
                  styles.cityPill,
                  isSelected && styles.cityPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.cityPillText,
                    isSelected && styles.cityPillTextActive,
                  ]}
                >
                  {item.city}
                </Text>
                {item.totalListings ? (
                  <View
                    style={[
                      styles.cityCountBadge,
                      isSelected && styles.cityCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.cityCountText,
                        isSelected && styles.cityCountTextActive,
                      ]}
                    >
                      {item.totalListings}
                    </Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* KPI Comparison Cards Row */}
      <View style={styles.metricsGrid}>
        {/* Portfolio Average */}
        <View style={styles.metricBox}>
          <Text style={styles.metricBoxLabel}>Portfolio Avg</Text>
          <Text style={styles.metricBoxValue}>
            ₹{portfolioPricePerSqft.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.metricBoxUnit}>per sq.ft.</Text>
        </View>

        {/* Divider */}
        <View style={styles.metricBoxDivider} />

        {/* Market Median */}
        <View style={styles.metricBox}>
          <Text style={styles.metricBoxLabel}>Market Median</Text>
          <Text style={styles.metricBoxValue}>
            ₹{marketMedianPricePerSqft.toLocaleString('en-IN')}
          </Text>
          <Text style={styles.metricBoxUnit}>per sq.ft.</Text>
        </View>

        {/* Divider */}
        <View style={styles.metricBoxDivider} />

        {/* Variance */}
        <View style={styles.metricBox}>
          <Text style={styles.metricBoxLabel}>Competitiveness</Text>
          <View style={styles.varianceRow}>
            <Text
              style={[
                styles.varianceValue,
                diffPct > 0 ? styles.variancePositive : styles.varianceNegative,
              ]}
            >
              {diffPct >= 0 ? `+${diffPct.toFixed(1)}%` : `${diffPct.toFixed(1)}%`}
            </Text>
          </View>
          <Text style={styles.metricBoxUnit}>vs. comps</Text>
        </View>
      </View>

      {/* Visual Competitiveness Gauge Bar */}
      <View style={styles.gaugeWrapper} onLayout={onGaugeLayout}>
        <View style={styles.gaugeHeaderRow}>
          <Text style={styles.gaugeLabel}>PRICING POSITION GAUGE</Text>
          <Text style={styles.gaugePositionIndicator}>
            {isOptimal
              ? 'Market Fair Value (Optimal)'
              : isBelowMarket
              ? 'Below Market (High Velocity)'
              : 'Premium Above Market'}
          </Text>
        </View>

        {/* SVG Gauge Track with Pointer */}
        <Svg width={gaugeWidth} height={42}>
          <Defs>
            {/* Zone 1: Below Market Warm Stone / Sage */}
            <LinearGradient id="zoneBelow" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor={EMERALD_TONAL_RAMP.light.low} stopOpacity="0.85" />
              <Stop offset="100%" stopColor={EMERALD_TONAL_RAMP.light.mid} stopOpacity="0.95" />
            </LinearGradient>

            {/* Zone 2: Optimal Imperial Emerald */}
            <LinearGradient id="zoneOptimal" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor={OWNER_COLORS.brandPrimary} stopOpacity="1" />
              <Stop offset="100%" stopColor={OWNER_COLORS.brandPressed} stopOpacity="1" />
            </LinearGradient>

            {/* Zone 3: Premium Champagne Bronze */}
            <LinearGradient id="zonePremium" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor={OWNER_COLORS.executiveBronze} stopOpacity="0.95" />
              <Stop offset="100%" stopColor={OWNER_COLORS.luxuryAccent} stopOpacity="0.95" />
            </LinearGradient>
          </Defs>

          {/* Zone 1: Below Market */}
          <Rect
            x={0}
            y={12}
            width={zone1EndX}
            height={12}
            rx={6}
            fill="url(#zoneBelow)"
          />

          {/* Zone 2: Optimal Fair Value */}
          <Rect
            x={zone1EndX + 3}
            y={12}
            width={Math.max(zone2EndX - zone1EndX - 6, 10)}
            height={12}
            rx={6}
            fill="url(#zoneOptimal)"
          />

          {/* Zone 3: Premium Above */}
          <Rect
            x={zone2EndX}
            y={12}
            width={Math.max(gaugeWidth - zone2EndX, 10)}
            height={12}
            rx={6}
            fill="url(#zonePremium)"
          />

          {/* Dynamic Pointer Marker */}
          {/* Vertical marker line */}
          <Line
            x1={pointerX}
            y1={4}
            x2={pointerX}
            y2={32}
            stroke={OWNER_COLORS.inkPrimary}
            strokeWidth={2.5}
          />

          {/* Top Pointer Triangle */}
          <Polygon
            points={`${pointerX - 5},2 ${pointerX + 5},2 ${pointerX},9`}
            fill={OWNER_COLORS.inkPrimary}
          />

          {/* Bottom Pointer Circle */}
          <Circle
            cx={pointerX}
            cy={33}
            r={4}
            fill={OWNER_COLORS.inkPrimary}
            stroke="#ffffff"
            strokeWidth={1.5}
          />
        </Svg>

        {/* 3 Zone Labels */}
        <View style={styles.gaugeLabelsRow}>
          <Text style={[styles.zoneText, styles.zoneBelowText]}>
            Below Market{'\n'}(High Velocity)
          </Text>
          <Text style={[styles.zoneText, styles.zoneOptimalText]}>
            Market Fair Value{'\n'}(Optimal)
          </Text>
          <Text style={[styles.zoneText, styles.zonePremiumText]}>
            Premium Above{'\n'}Market
          </Text>
        </View>
      </View>

      {/* Strategy Footnote / Insight */}
      <View style={styles.footerNote}>
        <Ionicons
          name={isOptimal ? 'shield-checkmark-outline' : 'bulb-outline'}
          size={14}
          color={isOptimal ? OWNER_COLORS.brandPrimary : OWNER_COLORS.luxuryAccent}
          style={styles.footerNoteIcon}
        />
        <Text style={styles.footerNoteText}>
          {currentMetric.note ||
            'Your listings are competitively calibrated to maximize qualified showings.'}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: OWNER_COLORS.surface,
    borderRadius: 20,
    padding: 18,
    marginHorizontal: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    shadowColor: OWNER_COLORS.inkPrimary,
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 14,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  headerTitles: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: OWNER_COLORS.inkMuted,
    marginTop: 2,
  },
  optimalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    gap: 5,
  },
  optimalPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  velocityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    gap: 4,
  },
  velocityPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: EMERALD_TONAL_RAMP.light.mid,
  },
  premiumPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.luxurySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.luxuryBorder,
    gap: 4,
  },
  premiumPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.luxuryAccent,
  },
  cityScrollView: {
    marginBottom: 14,
    marginHorizontal: -2,
  },
  cityScrollContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 6,
  },
  cityPillActive: {
    backgroundColor: OWNER_COLORS.executiveBg,
  },
  cityPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  cityPillTextActive: {
    color: OWNER_COLORS.executiveText,
    fontWeight: '700',
  },
  cityCountBadge: {
    backgroundColor: OWNER_COLORS.borderHairline,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  cityCountBadgeActive: {
    backgroundColor: OWNER_COLORS.executiveSurface,
  },
  cityCountText: {
    fontSize: 10,
    fontWeight: '700',
    color: OWNER_COLORS.inkMuted,
  },
  cityCountTextActive: {
    color: OWNER_COLORS.executiveAccent,
  },
  metricsGrid: {
    flexDirection: 'row',
    backgroundColor: OWNER_COLORS.canvas,
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    alignItems: 'center',
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
  },
  metricBoxLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: OWNER_COLORS.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricBoxValue: {
    fontSize: 16,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
    marginTop: 2,
  },
  metricBoxUnit: {
    fontSize: 9.5,
    fontWeight: '500',
    color: OWNER_COLORS.inkMuted,
    marginTop: 1,
  },
  metricBoxDivider: {
    width: 1,
    height: 32,
    backgroundColor: OWNER_COLORS.borderHairline,
  },
  varianceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  varianceValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  variancePositive: {
    color: OWNER_COLORS.brandPrimary,
  },
  varianceNegative: {
    color: OWNER_COLORS.luxuryAccent,
  },
  gaugeWrapper: {
    marginBottom: 12,
  },
  gaugeHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  gaugeLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: OWNER_COLORS.inkSubtle,
    letterSpacing: 0.7,
  },
  gaugePositionIndicator: {
    fontSize: 11,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  gaugeLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  zoneText: {
    fontSize: 9.5,
    fontWeight: '600',
    lineHeight: 12,
  },
  zoneBelowText: {
    color: EMERALD_TONAL_RAMP.light.mid,
    textAlign: 'left',
  },
  zoneOptimalText: {
    color: OWNER_COLORS.brandPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  zonePremiumText: {
    color: OWNER_COLORS.luxuryAccent,
    textAlign: 'right',
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.canvas,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
  },
  footerNoteIcon: {
    marginTop: 1,
  },
  footerNoteText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '500',
    color: OWNER_COLORS.inkSecondary,
    lineHeight: 15,
  },
});

export default MarketPriceComparisonCard;
