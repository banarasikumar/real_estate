import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CHAT_ATTACHMENT_LIMITS, formatFileSize } from '@repo/api';
import type { StagedChatAttachment } from './chatMediaUtils';
import { OWNER_COLORS } from '../../theme/tokens';

interface StagedAttachmentsTrayProps {
  items: StagedChatAttachment[];
  onRemove: (localId: string) => void;
  accentColor?: string;
}

export const StagedAttachmentsTray: React.FC<StagedAttachmentsTrayProps> = ({
  items,
  onRemove,
  accentColor = OWNER_COLORS.brandPrimary,
}) => {
  if (!items || items.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.countLabel, { color: accentColor }]}>
          {items.length} / {CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} attached
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {items.map((item) => {
          if (item.type === 'IMAGE') {
            return (
              <View key={item.localId} style={styles.photoCard}>
                <Image
                  source={{ uri: item.thumbnailLocalUri || item.localUri }}
                  style={styles.photoThumb}
                />
                <TouchableOpacity
                  style={styles.removeBadge}
                  onPress={() => onRemove(item.localId)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                >
                  <Ionicons name="close" size={12} color="#ffffff" />
                </TouchableOpacity>
              </View>
            );
          }

          return (
            <View key={item.localId} style={styles.docPill}>
              <Ionicons name="document-text" size={18} color={accentColor} />
              <View style={styles.docPillText}>
                <Text style={styles.docFileName} numberOfLines={1}>
                  {item.fileName}
                </Text>
                <Text style={styles.docFileSize}>{formatFileSize(item.sizeBytes)}</Text>
              </View>
              <TouchableOpacity
                style={styles.docRemoveBtn}
                onPress={() => onRemove(item.localId)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Ionicons name="close-circle" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

export default StagedAttachmentsTray;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#ffffff',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    paddingBottom: 6,
  },
  headerRow: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  countLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
    gap: 10,
    alignItems: 'center',
  },
  photoCard: {
    position: 'relative',
    width: 64,
    height: 64,
    borderRadius: 12,
    overflow: 'visible',
  },
  photoThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  removeBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  docPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
    maxWidth: 210,
  },
  docPillText: {
    flex: 1,
    minWidth: 70,
  },
  docFileName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0f172a',
  },
  docFileSize: {
    fontSize: 10,
    color: '#64748b',
  },
  docRemoveBtn: {
    marginLeft: 2,
  },
});
