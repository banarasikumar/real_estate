import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { CategorizedAmenityGroup } from '../../types/propertyDetails';

export interface AmenitiesSheetModalProps {
  visible: boolean;
  onClose: () => void;
  groups: CategorizedAmenityGroup[];
}

export const AmenitiesSheetModal = React.memo<AmenitiesSheetModalProps>(
  ({ visible, onClose, groups }) => {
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
              <Text style={[styles.title, { color: colors.inkPrimary }]}>
                What this residence offers
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.closeBtn, { backgroundColor: colors.surfaceSubtle }]}
              >
                <Ionicons name="close" size={19} color={colors.inkPrimary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
              {groups.map((group, gIdx) => (
                <View
                  key={group.category}
                  style={[
                    styles.groupBlock,
                    gIdx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderHairline },
                  ]}
                >
                  <Text style={[styles.groupTitle, { color: colors.inkPrimary }]}>
                    {group.category}
                  </Text>
                  {group.items.map((item, idx) => (
                    <View key={`${group.category}-${idx}`} style={styles.itemRow}>
                      <Ionicons
                        name={item.icon as any}
                        size={19}
                        color={colors.inkPrimary}
                      />
                      <Text style={[styles.itemLabel, { color: colors.inkPrimary }]}>
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  }
);

AmenitiesSheetModal.displayName = 'AmenitiesSheetModal';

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
    maxHeight: '84%',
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
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 16,
  },
  groupBlock: {
    paddingVertical: 16,
  },
  groupTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },
  itemLabel: {
    fontSize: 13.5,
    fontWeight: '500',
    flex: 1,
  },
});
