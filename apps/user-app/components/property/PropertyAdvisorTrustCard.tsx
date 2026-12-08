import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { EnrichedPropertyDetails } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface PropertyAdvisorTrustCardProps {
  agent: EnrichedPropertyDetails['agent'];
  onMessageInApp: () => void;
  onCall: () => void;
  onWhatsApp: () => void;
  loadingChat?: boolean;
}

export const PropertyAdvisorTrustCard = React.memo<PropertyAdvisorTrustCardProps>(
  ({ agent, onMessageInApp, onCall, onWhatsApp, loadingChat = false }) => {
    const { colors } = useAppTheme();

    return (
      <View style={styles.container}>
        <Text style={[styles.heading, { color: colors.inkPrimary }]}>
          Meet your property advisor
        </Text>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderHairline,
            },
          ]}
        >
          {/* Advisor Identity */}
          <View style={styles.headerRow}>
            <View style={styles.avatarWrap}>
              <Image
                source={{ uri: agent.avatarUrl }}
                style={[styles.avatar, { backgroundColor: colors.borderHairline }]}
              />
              <View
                style={[
                  styles.verifiedDot,
                  {
                    backgroundColor: colors.brandPrimary,
                    borderColor: colors.surface,
                  },
                ]}
              >
                <Ionicons name="checkmark" size={10} color={colors.brandForeground} />
              </View>
            </View>

            <View style={styles.info}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: colors.inkPrimary }]} numberOfLines={1}>
                  {agent.name}
                </Text>
                {agent.isSuperAgent && (
                  <View
                    style={[
                      styles.premierBadge,
                      {
                        backgroundColor: colors.luxurySoft,
                        borderColor: colors.luxuryBorder,
                      },
                    ]}
                  >
                    <Ionicons name="ribbon" size={11} color={colors.luxuryAccent} />
                    <Text style={[styles.premierText, { color: colors.luxuryAccent }]}>
                      Premier
                    </Text>
                  </View>
                )}
              </View>

              <Text style={[styles.agency, { color: colors.inkSecondary }]} numberOfLines={1}>
                {agent.agency}
              </Text>
              <Text style={[styles.license, { color: colors.inkMuted }]} numberOfLines={1}>
                {agent.license} · {agent.officeHours}
              </Text>
            </View>
          </View>

          {/* Airbnb-style 3-Metric Trust Strip */}
          <View
            style={[
              styles.metricsStrip,
              {
                backgroundColor: colors.surface,
                borderColor: colors.borderHairline,
              },
            ]}
          >
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: colors.inkPrimary }]}>
                {agent.responseRate}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Response</Text>
            </View>
            <View style={[styles.metricDiv, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.metricCell}>
              <Text style={[styles.metricValue, { color: colors.inkPrimary }]}>
                {agent.responseTime}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>Avg reply</Text>
            </View>
            <View style={[styles.metricDiv, { backgroundColor: colors.borderHairline }]} />
            <View style={styles.metricCell}>
              <View style={styles.ratingValueRow}>
                <Ionicons name="star" size={13} color={colors.luxuryAccent} />
                <Text style={[styles.metricValue, { color: colors.inkPrimary }]}>
                  {agent.rating}
                </Text>
              </View>
              <Text style={[styles.metricLabel, { color: colors.inkMuted }]}>
                {agent.reviewCount} reviews
              </Text>
            </View>
          </View>

          {/* 1-Tap In-App Chat + Call / WhatsApp */}
          <TouchableOpacity
            activeOpacity={0.85}
            disabled={loadingChat}
            onPress={() => {
              triggerSelectionHaptic();
              onMessageInApp();
            }}
            style={[
              styles.messageInAppBtn,
              { backgroundColor: colors.brandPrimary },
            ]}
          >
            {loadingChat ? (
              <ActivityIndicator size="small" color={colors.brandForeground} />
            ) : (
              <>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={17}
                  color={colors.brandForeground}
                />
                <Text style={[styles.messageInAppText, { color: colors.brandForeground }]}>
                  Message {agent.name.split(' ')[0]} in App
                </Text>
              </>
            )}
          </TouchableOpacity>

          <View style={styles.secondaryActionsRow}>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                triggerSelectionHaptic();
                onCall();
              }}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <Ionicons name="call-outline" size={16} color={colors.inkPrimary} />
              <Text style={[styles.secondaryBtnText, { color: colors.inkPrimary }]}>
                Call Advisor
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                triggerSelectionHaptic();
                onWhatsApp();
              }}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.borderHairline,
                },
              ]}
            >
              <Ionicons name="logo-whatsapp" size={16} color={colors.brandPrimary} />
              <Text style={[styles.secondaryBtnText, { color: colors.inkPrimary }]}>
                WhatsApp
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }
);

PropertyAdvisorTrustCard.displayName = 'PropertyAdvisorTrustCard';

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
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 13,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
  },
  verifiedDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 19,
    height: 19,
    borderRadius: 9.5,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    flexShrink: 1,
  },
  premierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  premierText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  agency: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  license: {
    fontSize: 11,
    marginTop: 2,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 10,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricDiv: {
    width: 1,
    height: 24,
  },
  ratingValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metricValue: {
    fontSize: 14.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  messageInAppBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
  },
  messageInAppText: {
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
