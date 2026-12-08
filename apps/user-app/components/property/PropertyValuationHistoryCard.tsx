import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { PropertyValuationData } from '../../types/propertyDetails';
import {
  formatPerSqftInCurrency,
  formatPriceInCurrency,
  type DisplayCurrency,
} from '../../utils/currency';

export interface PropertyValuationHistoryCardProps {
  valuation: PropertyValuationData;
  isRent: boolean;
  currency: DisplayCurrency;
  areaSqft: number;
}

export const PropertyValuationHistoryCard = React.memo<PropertyValuationHistoryCardProps>(
  ({ valuation, isRent, currency, areaSqft }) => {
    const { colors } = useAppTheme();
    const { width: winWidth } = useWindowDimensions();
    const [chartWidth, setChartWidth] = useState(Math.max(240, winWidth - 72));
    const chartHeight = 76;

    const { linePath, areaPath, lastPoint } = useMemo(() => {
      const pts = valuation.sparklinePoints;
      if (!pts || pts.length < 2) {
        return { linePath: '', areaPath: '', lastPoint: null };
      }
      const values = pts.map((p) => p.psf);
      const minV = Math.min(...values) * 0.94;
      const maxV = Math.max(...values) * 1.04;
      const span = Math.max(1, maxV - minV);
      const padX = 8;
      const padY = 10;
      const innerW = Math.max(80, chartWidth - padX * 2);
      const innerH = chartHeight - padY * 2;

      const coords = pts.map((pt, i) => ({
        x: padX + (i / (pts.length - 1)) * innerW,
        y: padY + (1 - (pt.psf - minV) / span) * innerH,
      }));

      const line = coords
        .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
        .join(' ');
      const area = `${line} L${coords[coords.length - 1].x.toFixed(1)},${chartHeight} L${coords[0].x.toFixed(1)},${chartHeight} Z`;

      return { linePath: line, areaPath: area, lastPoint: coords[coords.length - 1] };
    }, [valuation.sparklinePoints, chartWidth]);

    const isBelowAvg = valuation.deltaPercent <= 0;
    const absDelta = Math.abs(valuation.deltaPercent);

    return (
      <View style={styles.container}>
        <Text style={[styles.heading, { color: colors.inkPrimary }]}>
          {isRent ? 'Rental value & market trend' : 'Valuation & price history'}
        </Text>

        {/* Fair Value Summary Box */}
        <View
          style={[
            styles.valueBox,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          <View style={styles.valueTopRow}>
            <View>
              <Text style={[styles.valueOverline, { color: colors.inkSecondary }]}>
                ESTIMATED MARKET VALUE
              </Text>
              <Text style={[styles.estimatedValue, { color: colors.inkPrimary }]}>
                {formatPriceInCurrency(
                  valuation.estimatedValue,
                  currency,
                  isRent ? 'RENT' : 'SALE',
                  true
                )}
              </Text>
            </View>
            <View
              style={[
                styles.deltaPill,
                {
                  backgroundColor: isBelowAvg ? colors.brandSoft : colors.luxurySoft,
                  borderColor: isBelowAvg ? colors.brandBorder : colors.luxuryBorder,
                },
              ]}
            >
              <Ionicons
                name={isBelowAvg ? 'trending-down' : 'trending-up'}
                size={13}
                color={isBelowAvg ? colors.brandPrimary : colors.luxuryAccent}
              />
              <Text
                style={[
                  styles.deltaText,
                  { color: isBelowAvg ? colors.brandPrimary : colors.luxuryAccent },
                ]}
              >
                {absDelta}% {isBelowAvg ? 'below' : 'above'} locality avg
              </Text>
            </View>
          </View>

          <View style={[styles.psfCompareRow, { borderTopColor: colors.borderHairline }]}>
            <View style={styles.psfStat}>
              <Text style={[styles.psfLabel, { color: colors.inkMuted }]}>This home</Text>
              <Text style={[styles.psfValue, { color: colors.inkPrimary }]}>
                {formatPerSqftInCurrency(
                  valuation.propertyPsf * areaSqft,
                  areaSqft,
                  currency,
                  isRent ? 'RENT' : 'SALE'
                )}
              </Text>
            </View>
            <View style={[styles.psfDivider, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.psfStat}>
              <Text style={[styles.psfLabel, { color: colors.inkMuted }]}>Locality avg</Text>
              <Text style={[styles.psfValue, { color: colors.inkPrimary }]}>
                {formatPerSqftInCurrency(
                  valuation.localityAvgPsf * areaSqft,
                  areaSqft,
                  currency,
                  isRent ? 'RENT' : 'SALE'
                )}
              </Text>
            </View>
            <View style={[styles.psfDivider, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.psfStat}>
              <Text style={[styles.psfLabel, { color: colors.inkMuted }]}>3Y appreciation</Text>
              <Text style={[styles.psfValue, { color: colors.brandPrimary }]}>
                +{valuation.trend3YPercent}%
              </Text>
            </View>
          </View>

          {/* 3-Year Locality Trend Sparkline */}
          <View
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 120 && Math.abs(w - chartWidth) > 2) setChartWidth(w);
            }}
            style={styles.sparkWrap}
          >
            <Svg width={chartWidth} height={chartHeight}>
              <Defs>
                <SvgGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={colors.brandPrimary} stopOpacity={0.22} />
                  <Stop offset="100%" stopColor={colors.brandPrimary} stopOpacity={0.01} />
                </SvgGradient>
              </Defs>
              {areaPath ? <Path d={areaPath} fill="url(#trendGrad)" /> : null}
              {linePath ? (
                <Path
                  d={linePath}
                  fill="none"
                  stroke={colors.brandPrimary}
                  strokeWidth={2.25}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ) : null}
              {lastPoint && (
                <Circle
                  cx={lastPoint.x}
                  cy={lastPoint.y}
                  r={4.2}
                  fill={colors.brandPrimary}
                  stroke={colors.surface}
                  strokeWidth={1.8}
                />
              )}
            </Svg>

            <View style={styles.sparkLabelsRow}>
              {valuation.sparklinePoints.map((pt) => (
                <Text key={pt.label} style={[styles.sparkAxisLabel, { color: colors.inkMuted }]}>
                  {pt.label}
                </Text>
              ))}
            </View>
          </View>
        </View>

        {/* Price History Timeline */}
        <Text style={[styles.timelineTitle, { color: colors.inkPrimary }]}>
          Price &amp; listing timeline
        </Text>
        <View style={[styles.timelineCard, { borderColor: colors.borderHairline }]}>
          {valuation.priceHistory.map((item, idx) => (
            <View
              key={`${item.date}-${idx}`}
              style={[
                styles.timelineRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
              ]}
            >
              <View style={styles.timelineLeft}>
                <View
                  style={[
                    styles.timelineDot,
                    {
                      backgroundColor: idx === 0 ? colors.brandPrimary : colors.inkMuted,
                    },
                  ]}
                />
                <View>
                  <Text style={[styles.timelineEvent, { color: colors.inkPrimary }]}>
                    {item.event}
                  </Text>
                  <Text style={[styles.timelineDate, { color: colors.inkSecondary }]}>
                    {item.date}
                  </Text>
                </View>
              </View>

              <View style={styles.timelineRight}>
                <Text style={[styles.timelinePrice, { color: colors.inkPrimary }]}>
                  {formatPriceInCurrency(item.price, currency, isRent ? 'RENT' : 'SALE', true)}
                </Text>
                {item.delta ? (
                  <Text
                    style={[
                      styles.timelineDelta,
                      {
                        color: item.delta.startsWith('-')
                          ? colors.brandPrimary
                          : colors.inkSecondary,
                      },
                    ]}
                  >
                    {item.delta}
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }
);

PropertyValuationHistoryCard.displayName = 'PropertyValuationHistoryCard';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
    marginBottom: 14,
  },
  valueBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
  },
  valueTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  valueOverline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  estimatedValue: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  deltaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  deltaText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  psfCompareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 12,
    marginBottom: 10,
  },
  psfStat: {
    flex: 1,
  },
  psfDivider: {
    width: 1,
    height: 26,
    marginHorizontal: 8,
  },
  psfLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  psfValue: {
    fontSize: 12.5,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  sparkWrap: {
    marginTop: 4,
  },
  sparkLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sparkAxisLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  timelineTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 10,
  },
  timelineCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  timelineLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineEvent: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  timelineDate: {
    fontSize: 11.5,
    marginTop: 1,
  },
  timelineRight: {
    alignItems: 'flex-end',
  },
  timelinePrice: {
    fontSize: 13.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timelineDelta: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
});
