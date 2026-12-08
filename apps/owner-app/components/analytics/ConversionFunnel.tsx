import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StyleProp,
  ViewStyle,
  LayoutChangeEvent,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Circle,
} from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { OWNER_COLORS, EMERALD_TONAL_RAMP } from '../../theme/tokens';

export interface FunnelCounts {
  views: number;
  saves: number;
  inquiries: number;
  tours: number;
}

export interface ConversionFunnelProps {
  data?: Partial<FunnelCounts>;
  periodLabel?: string;
  insightText?: string;
  style?: StyleProp<ViewStyle>;
  onStagePress?: (stageId: string) => void;
}

interface FunnelStageConfig {
  id: keyof FunnelCounts;
  name: string;
  emoji: string;
  ionicon: keyof typeof Ionicons.glyphMap;
  gradientStart: string;
  gradientEnd: string;
  bgColor: string;
  textColor: string;
}

const STAGES: FunnelStageConfig[] = [
  {
    id: 'views',
    name: 'Listing Views',
    emoji: '👁️',
    ionicon: 'eye-outline',
    gradientStart: EMERALD_TONAL_RAMP.light.top,
    gradientEnd: OWNER_COLORS.brandPrimary,
    bgColor: OWNER_COLORS.brandSoft,
    textColor: OWNER_COLORS.brandPressed,
  },
  {
    id: 'saves',
    name: 'Saved Homes',
    emoji: '🤍',
    ionicon: 'heart-outline',
    gradientStart: OWNER_COLORS.brandPrimary,
    gradientEnd: EMERALD_TONAL_RAMP.light.mid,
    bgColor: OWNER_COLORS.brandSoft,
    textColor: OWNER_COLORS.brandPrimary,
  },
  {
    id: 'inquiries',
    name: 'Inquiries & Chats',
    emoji: '💬',
    ionicon: 'chatbubble-ellipses-outline',
    gradientStart: EMERALD_TONAL_RAMP.light.mid,
    gradientEnd: EMERALD_TONAL_RAMP.light.low,
    bgColor: OWNER_COLORS.surfaceSubtle,
    textColor: EMERALD_TONAL_RAMP.light.mid,
  },
  {
    id: 'tours',
    name: 'Tours Scheduled',
    emoji: '📅',
    ionicon: 'calendar-outline',
    gradientStart: OWNER_COLORS.luxuryAccent,
    gradientEnd: OWNER_COLORS.executiveBronze,
    bgColor: OWNER_COLORS.luxurySoft,
    textColor: OWNER_COLORS.luxuryAccent,
  },
];

const DEFAULT_COUNTS: FunnelCounts = {
  views: 14820,
  saves: 1640,
  inquiries: 312,
  tours: 58,
};

export const ConversionFunnel: React.FC<ConversionFunnelProps> = ({
  data,
  periodLabel = 'Last 30 Days',
  insightText = 'Properties with 3D virtual tours convert saves to tour requests 2.4x faster.',
  style,
  onStagePress,
}) => {
  const [trackWidth, setTrackWidth] = useState<number>(300);

  const counts: FunnelCounts = {
    views: Math.max(data?.views ?? DEFAULT_COUNTS.views, 1),
    saves: data?.saves ?? DEFAULT_COUNTS.saves,
    inquiries: data?.inquiries ?? DEFAULT_COUNTS.inquiries,
    tours: data?.tours ?? DEFAULT_COUNTS.tours,
  };

  const baselineViews = counts.views;

  const onTrackLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0 && Math.abs(width - trackWidth) > 2) {
      setTrackWidth(width);
    }
  };

  return (
    <View style={[styles.card, style]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTextGroup}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Conversion Funnel</Text>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>Live Pipeline</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Visitor journey from discovery to private viewing
          </Text>
        </View>

        <View style={styles.periodPill}>
          <Ionicons name="time-outline" size={11} color="#64748b" />
          <Text style={styles.periodText}>{periodLabel}</Text>
        </View>
      </View>

      {/* Funnel Stages List */}
      <View style={styles.stagesContainer} onLayout={onTrackLayout}>
        {STAGES.map((stage, index) => {
          const currentCount = counts[stage.id];
          const prevCount = index > 0 ? counts[STAGES[index - 1].id] : baselineViews;

          // % from top of funnel
          const overallPct = (currentCount / baselineViews) * 100;

          // % from previous step
          const stepConversionPct =
            index === 0 ? 100 : (currentCount / Math.max(prevCount, 1)) * 100;

          // Drop-off rate
          const dropOffPct =
            index === 0 ? 0 : Math.max(0, 100 - stepConversionPct);

          // Bar width clamped to min 4% for visual beauty
          const barRatio = Math.max(Math.min(overallPct / 100, 1), 0.04);
          const barPixelWidth = Math.round(trackWidth * barRatio);

          return (
            <TouchableOpacity
              key={stage.id}
              activeOpacity={0.88}
              onPress={() => onStagePress?.(stage.id)}
              style={styles.stageItem}
            >
              {/* Connector line between stages */}
              {index > 0 && (
                <View style={styles.connectorLineContainer}>
                  <View style={styles.connectorLine} />
                  <Ionicons
                    name="chevron-down"
                    size={11}
                    color="#cbd5e1"
                    style={styles.connectorArrow}
                  />
                </View>
              )}

              {/* Stage Top Meta Row */}
              <View style={styles.stageMetaRow}>
                <View style={styles.stageTitleGroup}>
                  <View
                    style={[
                      styles.iconSquircle,
                      { backgroundColor: stage.bgColor },
                    ]}
                  >
                    <Text style={styles.stageEmoji}>{stage.emoji}</Text>
                  </View>
                  <View>
                    <Text style={styles.stageName}>{stage.name}</Text>
                    <Text style={styles.stageSubtext}>
                      {index === 0
                        ? '100% baseline discovery'
                        : `${overallPct.toFixed(1)}% overall conversion`}
                    </Text>
                  </View>
                </View>

                <View style={styles.stageCountGroup}>
                  <Text style={styles.stageCount}>
                    {currentCount.toLocaleString()}
                  </Text>
                  {index > 0 ? (
                    <View style={styles.dropOffPill}>
                      <Text style={styles.dropOffText}>
                        −{dropOffPct.toFixed(0)}% drop-off
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.baselinePill}>
                      <Text style={styles.baselinePillText}>Top of Funnel</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Apple Fitness Style Gradient Progress Bar */}
              <View style={styles.barContainer}>
                <Svg width={trackWidth} height={14}>
                  <Defs>
                    <LinearGradient
                      id={`grad-${stage.id}`}
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="0"
                    >
                      <Stop
                        offset="0%"
                        stopColor={stage.gradientStart}
                        stopOpacity="1"
                      />
                      <Stop
                        offset="100%"
                        stopColor={stage.gradientEnd}
                        stopOpacity="1"
                      />
                    </LinearGradient>
                  </Defs>

                  {/* Track background */}
                  <Rect
                    x={0}
                    y={0}
                    width={trackWidth}
                    height={14}
                    rx={7}
                    fill="#f1f5f9"
                  />

                  {/* Colored progress fill */}
                  <Rect
                    x={0}
                    y={0}
                    width={barPixelWidth}
                    height={14}
                    rx={7}
                    fill={`url(#grad-${stage.id})`}
                  />

                  {/* Highlighting pulse dot at end of bar */}
                  <Circle
                    cx={Math.max(barPixelWidth - 7, 7)}
                    cy={7}
                    r={3}
                    fill="#ffffff"
                    fillOpacity={0.85}
                  />
                </Svg>
              </View>

              {/* Conversion Stats Sub-row */}
              <View style={styles.statsSubRow}>
                <Text style={styles.statMetricText}>
                  {index === 0
                    ? '100% Top Baseline'
                    : `${stepConversionPct.toFixed(1)}% step conversion`}
                </Text>

                <Text style={[styles.statAccentText, { color: stage.textColor }]}>
                  {currentCount.toLocaleString()}{' '}
                  {stage.name.toLowerCase()}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Luxury Insight Card at Bottom */}
      <View style={styles.insightCard}>
        <View style={styles.insightHeader}>
          <View style={styles.insightIconBadge}>
            <Text style={styles.insightIcon}>💡</Text>
          </View>
          <Text style={styles.insightTitle}>LUXURY INSIGHT</Text>
        </View>
        <Text style={styles.insightBody}>{insightText}</Text>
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
    marginBottom: 18,
  },
  headerTextGroup: {
    flex: 1,
    marginRight: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
    letterSpacing: -0.3,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.brandSoft,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: OWNER_COLORS.brandPrimary,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: OWNER_COLORS.brandPrimary,
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: OWNER_COLORS.inkMuted,
    marginTop: 2,
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.borderHairline,
    gap: 4,
  },
  periodText: {
    fontSize: 11,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  stagesContainer: {
    flexDirection: 'column',
  },
  stageItem: {
    marginBottom: 14,
  },
  connectorLineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 18,
    height: 14,
    marginBottom: 4,
  },
  connectorLine: {
    width: 1.5,
    height: '100%',
    backgroundColor: OWNER_COLORS.borderHairline,
  },
  connectorArrow: {
    marginLeft: 4,
  },
  stageMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stageTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconSquircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stageEmoji: {
    fontSize: 18,
  },
  stageName: {
    fontSize: 15,
    fontWeight: '700',
    color: OWNER_COLORS.inkPrimary,
    letterSpacing: -0.2,
  },
  stageSubtext: {
    fontSize: 11,
    fontWeight: '500',
    color: OWNER_COLORS.inkSubtle,
  },
  stageCountGroup: {
    alignItems: 'flex-end',
  },
  stageCount: {
    fontSize: 17,
    fontWeight: '800',
    color: OWNER_COLORS.inkPrimary,
  },
  dropOffPill: {
    backgroundColor: OWNER_COLORS.dangerSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  dropOffText: {
    fontSize: 10,
    fontWeight: '700',
    color: OWNER_COLORS.danger,
  },
  baselinePill: {
    backgroundColor: OWNER_COLORS.surfaceSubtle,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 2,
  },
  baselinePillText: {
    fontSize: 10,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  barContainer: {
    width: '100%',
    marginVertical: 4,
  },
  statsSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 3,
    paddingHorizontal: 2,
  },
  statMetricText: {
    fontSize: 11,
    fontWeight: '600',
    color: OWNER_COLORS.inkMuted,
  },
  statAccentText: {
    fontSize: 11,
    fontWeight: '700',
  },
  insightCard: {
    marginTop: 10,
    backgroundColor: OWNER_COLORS.brandSoft,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.brandBorder,
  },
  insightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  insightIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: OWNER_COLORS.brandBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  insightIcon: {
    fontSize: 12,
  },
  insightTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: OWNER_COLORS.brandPrimary,
    letterSpacing: 0.8,
  },
  insightBody: {
    fontSize: 12.5,
    fontWeight: '500',
    color: OWNER_COLORS.brandPressed,
    lineHeight: 18,
  },
});

export default ConversionFunnel;
