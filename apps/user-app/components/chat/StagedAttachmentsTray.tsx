import React from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { formatFileSize } from '@repo/api';
import type { StagedChatAttachment } from './chatMediaUtils';

interface StagedAttachmentsTrayProps {
  items: StagedChatAttachment[];
  onRemove: (localId: string) => void;
  accentColor?: string;
}

export const StagedAttachmentsTray: React.FC<StagedAttachmentsTrayProps> = ({
  items,
  onRemove,
  accentColor = '#0D5C4B',
}) => {
  if (!items || items.length === 0) return null;

  return (
    <View style={styles.container}>
      {Platform.OS === 'ios' && (
        <BlurView
          intensity={80}
          tint="systemChromeMaterialLight"
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.glassVeil]} />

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
                  fadeDuration={0}
                  style={styles.photoThumb}
                />
                <TouchableOpacity
                  style={styles.removeBadge}
                  onPress={() => onRemove(item.localId)}
                  hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.fileName}`}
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
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.fileName}`}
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
    marginHorizontal: 14,
    marginBottom: 8,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  glassVeil: {
    backgroundColor:
      Platform.OS === 'ios' ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.96)',
  },
  scrollContent: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 10,
    alignItems: 'center',
  },
  photoCard: {
    position: 'relative',
    width: 60,
    height: 60,
    borderRadius: 14,
    overflow: 'visible',
  },
  photoThumb: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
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
    borderRadius: 14,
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
