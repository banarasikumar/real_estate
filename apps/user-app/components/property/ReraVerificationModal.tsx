import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { EnrichedPropertyDetails } from '../../types/propertyDetails';
import { triggerSelectionHaptic } from '../../utils/haptics';

export interface ReraVerificationModalProps {
  visible: boolean;
  onClose: () => void;
  property: EnrichedPropertyDetails;
}

export const ReraVerificationModal = React.memo<ReraVerificationModalProps>(
  ({ visible, onClose, property }) => {
    const { colors } = useAppTheme();
    const insets = useSafeAreaInsets();

    return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={onClose}
      >
        <View style={styles.backdrop}>
          <TouchableOpacity style={styles.dismiss} activeOpacity={1} onPress={onClose} />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View style={styles.handleRow}>
              <View style={[styles.handle, { backgroundColor: colors.borderHairline }]} />
            </View>

            <View style={styles.headerRow}>
              <View style={[styles.shieldBox, { backgroundColor: colors.brandSoft }]}>
                <MaterialCommunityIcons
                  name="shield-check"
                  size={22}
                  color={colors.brandPrimary}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.inkPrimary }]}>
                  RERA &amp; Title Verification
                </Text>
                <Text style={[styles.subtitle, { color: colors.inkSecondary }]}>
                  Statutory transparency dossier
                </Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceSubtle }]}
              >
                <Ionicons name="close" size={19} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              <View
                style={[
                  styles.idCard,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.borderHairline,
                  },
                ]}
              >
                <Text style={[styles.idOverline, { color: colors.inkMuted }]}>
                  REGISTERED RERA ID
                </Text>
                <Text style={[styles.idValue, { color: colors.inkPrimary }]}>
                  {property.reraId}
                </Text>
                <Text style={[styles.idMeta, { color: colors.inkSecondary }]}>
                  Project: {property.societyInsights.projectName} · {property.state || property.city}
                </Text>
              </View>

              {[
                { label: 'Carpet Area (RERA)', value: `${property.carpetAreaSqft.toLocaleString('en-IN')} sq.ft.` },
                { label: 'Occupancy & Completion', value: property.societyInsights.ocStatus },
                { label: 'Ownership Conveyance', value: property.ownershipType },
                { label: 'Advisor RERA License', value: property.agent.license },
              ].map((row, idx) => (
                <View
                  key={row.label}
                  style={[
                    styles.infoRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
                  ]}
                >
                  <Text style={[styles.infoLabel, { color: colors.inkSecondary }]}>{row.label}</Text>
                  <Text style={[styles.infoVal, { color: colors.inkPrimary }]}>{row.value}</Text>
                </View>
              ))}

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  triggerSelectionHaptic();
                  Alert.alert(
                    'RERA Reference Copied',
                    `Registration ID: ${property.reraId}\nAdvisor License: ${property.agent.license}`
                  );
                }}
                style={[styles.primaryBtn, { backgroundColor: colors.brandPrimary }]}
              >
                <Ionicons name="document-text-outline" size={17} color={colors.brandForeground} />
                <Text style={[styles.primaryBtnText, { color: colors.brandForeground }]}>
                  Save Verification Reference
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
);

ReraVerificationModal.displayName = 'ReraVerificationModal';

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  dismiss: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    maxHeight: '78%',
  },
  handleRow: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  shieldBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17.5,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingBottom: 12,
  },
  idCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 14,
  },
  idOverline: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  idValue: {
    fontSize: 16.5,
    fontWeight: '900',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  idMeta: {
    fontSize: 12,
    marginTop: 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  infoLabel: {
    fontSize: 13,
    flex: 1,
  },
  infoVal: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    flexShrink: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    marginTop: 14,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
