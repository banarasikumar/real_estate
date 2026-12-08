import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OWNER_COLORS } from '../../theme/tokens';

export interface ChatAttachmentSheetProps {
  visible: boolean;
  onClose: () => void;
  onPickCamera: () => void;
  onPickLibrary: () => void;
  onPickDocument: () => void;
  onSharePropertyPhoto?: () => void;
  propertyPhotoUrl?: string | null;
  accentColor?: string;
}

export const ChatAttachmentSheet: React.FC<ChatAttachmentSheetProps> = ({
  visible,
  onClose,
  onPickCamera,
  onPickLibrary,
  onPickDocument,
  onSharePropertyPhoto,
  propertyPhotoUrl,
  accentColor = OWNER_COLORS.brandPrimary,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheetContainer} onPress={(e) => e.stopPropagation()}>
          <View style={styles.card}>
            <View style={styles.handle} />
            <Text style={styles.sheetTitle}>Share Attachment</Text>
            <Text style={styles.sheetSubtitle}>
              Photos (max 10 MB) or PDF / Office docs (max 15 MB)
            </Text>

            <View style={styles.optionsList}>
              <TouchableOpacity
                style={styles.optionRow}
                activeOpacity={0.7}
                onPress={() => {
                  onClose();
                  onPickCamera();
                }}
              >
                <View style={[styles.iconBadge, { backgroundColor: OWNER_COLORS.brandSoft }]}>
                  <Ionicons name="camera-outline" size={20} color={OWNER_COLORS.brandPrimary} />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Take Photo</Text>
                  <Text style={styles.optionDesc}>Capture with camera</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.optionRow}
                activeOpacity={0.7}
                onPress={() => {
                  onClose();
                  onPickLibrary();
                }}
              >
                <View style={[styles.iconBadge, { backgroundColor: OWNER_COLORS.brandSoft }]}>
                  <Ionicons name="images-outline" size={20} color={OWNER_COLORS.brandPrimary} />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Photo Library</Text>
                  <Text style={styles.optionDesc}>Choose up to 5 compressed photos</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
              </TouchableOpacity>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.optionRow}
                activeOpacity={0.7}
                onPress={() => {
                  onClose();
                  onPickDocument();
                }}
              >
                <View style={[styles.iconBadge, { backgroundColor: OWNER_COLORS.luxurySoft }]}>
                  <Ionicons name="document-text-outline" size={20} color={OWNER_COLORS.luxuryAccent} />
                </View>
                <View style={styles.optionTextWrap}>
                  <Text style={styles.optionTitle}>Document / Floor Plan</Text>
                  <Text style={styles.optionDesc}>PDF, Word (.doc/.docx), Excel (.xls/.xlsx)</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
              </TouchableOpacity>

              {Boolean(propertyPhotoUrl && onSharePropertyPhoto) && (
                <>
                  <View style={styles.divider} />
                  <TouchableOpacity
                    style={styles.optionRow}
                    activeOpacity={0.7}
                    onPress={() => {
                      onClose();
                      onSharePropertyPhoto?.();
                    }}
                  >
                    <View style={[styles.iconBadge, { backgroundColor: OWNER_COLORS.surfaceSubtle }]}>
                      <Ionicons name="home-outline" size={20} color={OWNER_COLORS.inkPrimary} />
                    </View>
                    <View style={styles.optionTextWrap}>
                      <Text style={styles.optionTitle}>Share Listing Photo</Text>
                      <Text style={styles.optionDesc}>1-tap attach featured property photo</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={OWNER_COLORS.inkSubtle} />
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>

          <TouchableOpacity
            style={styles.cancelButton}
            activeOpacity={0.8}
            onPress={onClose}
          >
            <Text style={[styles.cancelText, { color: accentColor }]}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

export default ChatAttachmentSheet;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
  },
  sheetContainer: {
    gap: 10,
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: 20,
    paddingTop: 10,
    paddingHorizontal: 16,
    paddingBottom: 8,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 10,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 10,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 2,
    marginBottom: 10,
  },
  optionsList: {
    marginTop: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  optionTextWrap: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0f172a',
  },
  optionDesc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e2e8f0',
    marginLeft: 52,
  },
  cancelButton: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
