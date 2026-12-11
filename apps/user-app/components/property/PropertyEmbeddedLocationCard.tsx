import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { WebView } from 'react-native-webview';
import Svg, { Path, Circle as SvgCircle } from 'react-native-svg';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { EnrichedPropertyDetails } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyEmbeddedLocationCardProps {
  property: EnrichedPropertyDetails;
  onOpenFullMap: () => void;
  onOpenReraModal: () => void;
}

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';

export const PropertyEmbeddedLocationCard = React.memo<PropertyEmbeddedLocationCardProps>(
  ({ property, onOpenFullMap, onOpenReraModal }) => {
    const { colors, tonalRamp, isDark } = useAppTheme();
    const [destinationQuery, setDestinationQuery] = useState('');
    const [customCommute, setCustomCommute] = useState<{
      dest: string;
      driveMin: number;
      transitMin: number;
    } | null>(null);

    const mapHtml = useMemo(() => {
      if (!MAPBOX_TOKEN) return null;
      const styleUrl = isDark
        ? 'mapbox://styles/mapbox/dark-v11'
        : 'mapbox://styles/mapbox/light-v11';
      const pinBg = colors.brandPrimary;
      const pinFg = colors.brandForeground;
      const safeLng = Number.isFinite(property.longitude) ? property.longitude : 72.8156;
      const safeLat = Number.isFinite(property.latitude) ? property.latitude : 19.0024;
      return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet" />
<script src="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js"></script>
<style>
  html, body, #map { margin:0; padding:0; width:100%; height:100%; overflow:hidden; }
  .mapboxgl-ctrl-logo, .mapboxgl-ctrl-attrib { display:none !important; }
  .pin {
    width: 34px; height: 34px; border-radius: 17px;
    background: ${pinBg}; border: 3px solid #ffffff;
    box-shadow: 0 4px 12px rgba(0,0,0,0.32);
    display: flex; align-items: center; justify-content: center;
    color: ${pinFg}; font-family: sans-serif; font-weight: 800; font-size: 13px;
  }
</style>
</head>
<body>
<div id="map"></div>
<script>
  mapboxgl.accessToken = ${JSON.stringify(MAPBOX_TOKEN)};
  const map = new mapboxgl.Map({
    container: 'map',
    style: '${styleUrl}',
    center: [${safeLng}, ${safeLat}],
    zoom: 14.2,
    interactive: false,
    attributionControl: false
  });
  const el = document.createElement('div');
  el.className = 'pin';
  el.innerText = '★';
  new mapboxgl.Marker(el).setLngLat([${safeLng}, ${safeLat}]).addTo(map);
</script>
</body>
</html>`;
    }, [property.longitude, property.latitude, isDark, colors.brandPrimary, colors.brandForeground]);

    const handleEstimateCustomCommute = () => {
      const trimmed = destinationQuery.trim();
      if (!trimmed) return;
      triggerSelectionHaptic();
      let hash = 0;
      for (let i = 0; i < trimmed.length; i++) {
        hash = (hash * 31 + trimmed.charCodeAt(i)) % 997;
      }
      const driveMin = 10 + (hash % 24);
      const transitMin = driveMin + 6 + (hash % 8);
      setCustomCommute({ dest: trimmed, driveMin, transitMin });
    };

    const getTonalRatingColor = (rating: number) => {
      if (rating >= 9) return { bg: tonalRamp.top, text: isDark ? '#0B1618' : '#FFFFFF' };
      if (rating >= 7) return { bg: tonalRamp.high, text: '#FFFFFF' };
      return { bg: tonalRamp.mid, text: '#FFFFFF' };
    };

    const mobilityItems = [
      {
        label: 'Walk Score',
        score: property.neighborhood.walkScore,
        desc: property.neighborhood.walkDescription,
        icon: 'walk-outline' as const,
      },
      {
        label: 'Transit Score',
        score: property.neighborhood.transitScore,
        desc: property.neighborhood.transitDescription,
        icon: 'subway-outline' as const,
      },
      {
        label: 'Bike Score',
        score: property.neighborhood.bikeScore,
        desc: property.neighborhood.bikeDescription,
        icon: 'bicycle-outline' as const,
      },
    ];

    return (
      <View style={styles.container}>
        {/* 1. Where You'll Be — Embedded Mapbox Preview */}
        <Text style={[styles.heading, { color: colors.inkPrimary }]}>
          Where you&apos;ll be
        </Text>
        <Text style={[styles.subheading, { color: colors.inkSecondary }]}>
          {property.address}
        </Text>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            triggerSelectionHaptic();
            onOpenFullMap();
          }}
          style={[
            styles.mapCard,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          {mapHtml ? (
            <View pointerEvents="none" style={styles.mapWebWrap}>
              <WebView<{}>
                originWhitelist={['*']}
                source={{ html: mapHtml }}
                scrollEnabled={false}
                javaScriptEnabled
                domStorageEnabled
                style={styles.mapWebView}
              />
            </View>
          ) : (
            <View style={styles.offlineMapWrap}>
              <Svg width="100%" height="100%" viewBox="0 0 340 176">
                <Path
                  d="M0 36 H340 M0 88 H340 M0 138 H340 M60 0 V176 M140 0 V176 M240 0 V176"
                  stroke={colors.borderHairline}
                  strokeWidth="1.5"
                />
                <Path
                  d="M15 162 Q155 88 330 22"
                  stroke={colors.inkSubtle}
                  strokeWidth="3"
                  fill="none"
                />
                <SvgCircle cx="170" cy="88" r="24" fill={colors.brandSoft} />
                <SvgCircle cx="170" cy="88" r="10" fill={colors.brandPrimary} />
              </Svg>
            </View>
          )}

          <View
            style={[
              styles.mapFooterBar,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.borderHairline,
              },
            ]}
          >
            <View style={styles.mapFooterLeft}>
              <Ionicons name="map-outline" size={16} color={colors.brandPrimary} />
              <Text style={[styles.mapFooterText, { color: colors.inkPrimary }]}>
                Explore area on interactive map
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.inkMuted} />
          </View>
        </TouchableOpacity>

        {/* 2. Compact Vertical Getting Around Card (Single-Hue Emerald Tonal Ramp) */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>Getting around</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
          {mobilityItems.map((item, idx) => (
            <View
              key={item.label}
              style={[
                styles.mobilityRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
              ]}
            >
              <View style={[styles.mobilityCircle, { backgroundColor: colors.brandSoft }]}>
                <Ionicons name={item.icon} size={17} color={colors.brandPrimary} />
              </View>
              <View style={styles.mobilityInfo}>
                <View style={styles.mobilityTopLine}>
                  <Text style={[styles.mobilityTitle, { color: colors.inkPrimary }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.mobilityScore, { color: colors.brandPrimary }]}>
                    {item.score}
                    <Text style={{ color: colors.inkMuted, fontWeight: '600' }}>/100</Text>
                  </Text>
                </View>
                <View style={[styles.meterTrack, { backgroundColor: tonalRamp.track }]}>
                  <View
                    style={[
                      styles.meterFill,
                      { width: `${item.score}%`, backgroundColor: tonalRamp.high },
                    ]}
                  />
                </View>
                <Text style={[styles.mobilityDesc, { color: colors.inkSecondary }]} numberOfLines={2}>
                  {item.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* 3. Travel Times & Interactive Commute Estimator */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>Travel times</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline, padding: 14 },
          ]}
        >
          <View style={[styles.commuteInputWrap, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline }]}>
            <Ionicons name="car-outline" size={16} color={colors.inkSecondary} />
            <TextInput
              value={destinationQuery}
              onChangeText={setDestinationQuery}
              onSubmitEditing={handleEstimateCustomCommute}
              placeholder="Add your office or daily destination..."
              placeholderTextColor={colors.inkMuted}
              returnKeyType="done"
              style={[styles.commuteInput, { color: colors.inkPrimary }]}
            />
            {destinationQuery.trim().length > 0 && (
              <TouchableOpacity
                onPress={handleEstimateCustomCommute}
                style={[styles.commuteGoBtn, { backgroundColor: colors.brandPrimary }]}
              >
                <Text style={[styles.commuteGoText, { color: colors.brandForeground }]}>Check</Text>
              </TouchableOpacity>
            )}
          </View>

          {customCommute && (
            <View
              style={[
                styles.customCommuteResult,
                { backgroundColor: colors.brandSoft, borderColor: colors.brandBorder },
              ]}
            >
              <Text style={[styles.commuteHubName, { color: colors.inkPrimary }]}>
                {customCommute.dest}
              </Text>
              <Text style={[styles.commuteHubTime, { color: colors.brandPrimary }]}>
                ~{customCommute.driveMin}m drive · {customCommute.transitMin}m transit
              </Text>
            </View>
          )}

          {property.commutePresets.map((hub, idx) => (
            <View
              key={hub.id}
              style={[
                styles.commuteRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.commuteHubName, { color: colors.inkPrimary }]}>{hub.label}</Text>
                <Text style={[styles.commuteHubMeta, { color: colors.inkSecondary }]}>
                  {hub.category} · {hub.distanceKm}
                </Text>
              </View>
              <Text style={[styles.commuteHubTime, { color: colors.inkPrimary }]}>
                {hub.driveMin} min drive
              </Text>
            </View>
          ))}
        </View>

        {/* 4. India Environmental & Livability Strip */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>
          Environment &amp; livability
        </Text>
        <View style={styles.envGrid}>
          {[
            { icon: 'leaf-outline', label: 'Air Quality', val: property.environment.aqiLabel },
            { icon: 'volume-low-outline', label: 'Acoustics', val: property.environment.noiseLabel },
            { icon: 'water-outline', label: 'Drainage', val: property.environment.floodRisk },
            { icon: 'sunny-outline', label: 'Daylight', val: property.environment.sunlightLabel },
            { icon: 'flash-outline', label: 'Utilities', val: property.environment.waterPowerLabel },
          ].map((env) => (
            <View
              key={env.label}
              style={[
                styles.envCard,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderHairline },
              ]}
            >
              <Ionicons name={env.icon as any} size={15} color={colors.inkPrimary} />
              <Text style={[styles.envLabel, { color: colors.inkMuted }]}>{env.label}</Text>
              <Text style={[styles.envValue, { color: colors.inkPrimary }]}>{env.val}</Text>
            </View>
          ))}
        </View>

        {/* 5. Nearby Rated Schools (Tonal Emerald Badges) */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>Nearby schools</Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline },
          ]}
        >
          {property.schools.map((school, idx) => {
            const badgeStyle = getTonalRatingColor(school.rating);
            return (
              <View
                key={school.id}
                style={[
                  styles.schoolRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
                ]}
              >
                <View style={[styles.schoolCircle, { backgroundColor: badgeStyle.bg }]}>
                  <Text style={[styles.schoolNum, { color: badgeStyle.text }]}>{school.rating}</Text>
                  <Text style={[styles.schoolScale, { color: badgeStyle.text }]}>/10</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.schoolName, { color: colors.inkPrimary }]} numberOfLines={1}>
                    {school.name}
                  </Text>
                  <Text style={[styles.schoolMeta, { color: colors.inkSecondary }]}>
                    {school.grades} · {school.distance}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* 6. Society & Developer Insights */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>
          Society &amp; resident insights
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline, padding: 15 },
          ]}
        >
          <View style={styles.societyTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.societyName, { color: colors.inkPrimary }]}>
                {property.societyInsights.projectName}
              </Text>
              <Text style={[styles.societySub, { color: colors.inkSecondary }]}>
                {property.societyInsights.developerName} · {property.societyInsights.totalTowers} Towers · {property.societyInsights.totalAcres}
              </Text>
            </View>
            <View style={[styles.societyScoreBox, { backgroundColor: colors.brandSoft }]}>
              <Ionicons name="star" size={13} color={colors.luxuryAccent} />
              <Text style={[styles.societyScoreText, { color: colors.brandPrimary }]}>
                {property.societyInsights.overallRating}
              </Text>
            </View>
          </View>

          <View style={styles.societyBars}>
            {property.societyInsights.breakdown.map((b) => (
              <View key={b.label} style={styles.societyBarRow}>
                <Text style={[styles.societyBarLabel, { color: colors.inkSecondary }]}>{b.label}</Text>
                <View style={[styles.societyBarTrack, { backgroundColor: tonalRamp.track }]}>
                  <View
                    style={[
                      styles.societyBarFill,
                      { width: `${(b.score / 5) * 100}%`, backgroundColor: tonalRamp.high },
                    ]}
                  />
                </View>
                <Text style={[styles.societyBarVal, { color: colors.inkPrimary }]}>{b.score}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 7. RERA & Legal Protections */}
        <Text style={[styles.subHeading, { color: colors.inkPrimary }]}>
          RERA &amp; buyer protections
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.borderHairline, padding: 15 },
          ]}
        >
          {property.legalProtections.map((item, idx) => (
            <View
              key={item.title}
              style={[
                styles.legalRow,
                idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
              ]}
            >
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={18}
                color={colors.brandPrimary}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.legalTitle, { color: colors.inkPrimary }]}>{item.title}</Text>
                <Text style={[styles.legalDesc, { color: colors.inkSecondary }]}>{item.detail}</Text>
              </View>
            </View>
          ))}

          <TouchableOpacity
            activeOpacity={0.78}
            onPress={() => {
              triggerSelectionHaptic();
              onOpenReraModal();
            }}
            style={styles.reraLinkBtn}
          >
            <Text style={[styles.reraLinkText, { color: colors.brandPrimary }]}>
              Inspect RERA &amp; title verification certificate
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.brandPrimary} />
          </TouchableOpacity>
        </View>
      </View>
    );
  }
);

PropertyEmbeddedLocationCard.displayName = 'PropertyEmbeddedLocationCard';

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 22,
  },
  heading: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  subheading: {
    fontSize: 13,
    marginTop: 2,
    marginBottom: 14,
  },
  subHeading: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginTop: 22,
    marginBottom: 10,
  },
  mapCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mapWebWrap: {
    width: '100%',
    height: 176,
  },
  mapWebView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  offlineMapWrap: {
    width: '100%',
    height: 176,
  },
  mapFooterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  mapFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mapFooterText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  mobilityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    gap: 12,
  },
  mobilityCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  mobilityInfo: {
    flex: 1,
  },
  mobilityTopLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  mobilityTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  mobilityScore: {
    fontSize: 14.5,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  meterTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 5,
  },
  meterFill: {
    height: '100%',
    borderRadius: 3,
  },
  mobilityDesc: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  commuteInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
    marginBottom: 10,
  },
  commuteInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
  },
  commuteGoBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  commuteGoText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  customCommuteResult: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  commuteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 10,
  },
  commuteHubName: {
    fontSize: 13,
    fontWeight: '700',
  },
  commuteHubMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  commuteHubTime: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  envGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  envCard: {
    width: '48.5%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  envLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  envValue: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  schoolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    gap: 12,
  },
  schoolCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  schoolNum: {
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  schoolScale: {
    fontSize: 9,
    fontWeight: '700',
    marginTop: -1,
  },
  schoolName: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  schoolMeta: {
    fontSize: 11.5,
    marginTop: 2,
  },
  societyTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 14,
  },
  societyName: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  societySub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  societyScoreBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  societyScoreText: {
    fontSize: 13,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  societyBars: {
    gap: 8,
  },
  societyBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  societyBarLabel: {
    width: 118,
    fontSize: 11.5,
    fontWeight: '600',
  },
  societyBarTrack: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
  },
  societyBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  societyBarVal: {
    width: 24,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
  },
  legalTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  legalDesc: {
    fontSize: 11.5,
    lineHeight: 16.5,
    marginTop: 2,
  },
  reraLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
  },
  reraLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
