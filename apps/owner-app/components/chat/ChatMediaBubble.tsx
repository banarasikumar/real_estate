import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ChatAttachment, formatFileSize } from '@repo/api';
import { OWNER_COLORS } from '../../theme/tokens';

let cachedVoiceNoteBubble: React.ComponentType<{
  attachment: ChatAttachment;
  signedUrl?: string;
  isOutgoing: boolean;
  accentColor?: string;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
}> | null = null;

function getVoiceNoteBubbleComponent() {
  if (!cachedVoiceNoteBubble) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedVoiceNoteBubble = require('./VoiceNoteBubble').default;
  }
  return cachedVoiceNoteBubble!;
}

function loadChatMediaUtils() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./chatMediaUtils') as typeof import('./chatMediaUtils');
}

export interface LightboxImage {
  url: string;
  fileName: string;
  caption?: string;
}

interface ChatMediaBubbleProps {
  attachments: ChatAttachment[];
  signedUrls: Record<string, string>;
  isOutgoing: boolean;
  caption?: string;
  accentColor?: string;
  activeAudioId: string | null;
  onActivateAudio: (id: string | null) => void;
  onOpenLightbox: (images: LightboxImage[], initialIndex: number) => void;
}

const getDocBadge = (fileName: string, mimeType: string) => {
  const lower = `${fileName} ${mimeType}`.toLowerCase();
  if (lower.includes('pdf')) {
    return { label: 'PDF', bg: OWNER_COLORS.luxurySoft, text: OWNER_COLORS.luxuryAccent };
  }
  if (lower.includes('xls') || lower.includes('sheet') || lower.includes('excel')) {
    return { label: 'XLS', bg: OWNER_COLORS.brandSoft, text: OWNER_COLORS.brandPrimary };
  }
  return { label: 'DOC', bg: OWNER_COLORS.surfaceSubtle, text: OWNER_COLORS.inkPrimary };
};

export const ChatMediaBubble: React.FC<ChatMediaBubbleProps> = ({
  attachments,
  signedUrls,
  isOutgoing,
  caption,
  accentColor = OWNER_COLORS.brandPrimary,
  activeAudioId,
  onActivateAudio,
  onOpenLightbox,
}) => {
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);

  const images = attachments.filter((a) => a.type === 'IMAGE');
  const audios = attachments.filter((a) => a.type === 'AUDIO');
  const docs = attachments.filter((a) => a.type === 'DOCUMENT');

  const lightboxImages: LightboxImage[] = images
    .map((img) => ({
      url:
        signedUrls[img.storage_path] ||
        (img.thumbnail_path ? signedUrls[img.thumbnail_path] : undefined) ||
        img.local_preview_uri ||
        '',
      fileName: img.file_name,
      caption,
    }))
    .filter((item) => Boolean(item.url));

  const visibleImages = images.slice(0, 4);
  const overflowCount = Math.max(0, images.length - 4);

  const handleOpenDoc = async (doc: ChatAttachment) => {
    const url = signedUrls[doc.storage_path] || doc.local_preview_uri;
    if (!url) {
      Alert.alert('Please Wait', 'Document link is still loading.');
      return;
    }
    setOpeningDocId(doc.id);
    try {
      await loadChatMediaUtils().openChatDocument(url, doc.file_name, doc.mime_type);
    } catch (err) {
      console.error('Error opening document:', err);
      Alert.alert('Open Failed', 'Unable to download or preview this document.');
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <View style={styles.container}>
      {/* Photo Grid */}
      {images.length > 0 && (
        <View style={[styles.imageGrid, images.length === 1 && styles.singleImageWrap]}>
          {visibleImages.map((img, idx) => {
            const thumbUrl =
              (img.thumbnail_path ? signedUrls[img.thumbnail_path] : undefined) ||
              signedUrls[img.storage_path] ||
              img.local_preview_uri;
            const isFullWidthThree = images.length === 3 && idx === 0;
            const showOverflow = idx === 3 && overflowCount > 0;

            return (
              <TouchableOpacity
                key={img.id || `img-${idx}`}
                activeOpacity={0.9}
                onPress={() => {
                  if (lightboxImages.length > 0) {
                    onOpenLightbox(lightboxImages, Math.min(idx, lightboxImages.length - 1));
                  }
                }}
                style={[
                  images.length === 1
                    ? styles.singleImageTile
                    : isFullWidthThree
                    ? styles.wideGridTile
                    : styles.gridTile,
                ]}
              >
                {thumbUrl ? (
                  <Image
                    source={{ uri: thumbUrl }}
                    fadeDuration={0}
                    style={styles.imageFill}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <ActivityIndicator size="small" color={isOutgoing ? '#ffffff' : accentColor} />
                  </View>
                )}

                {showOverflow && (
                  <View style={styles.overflowOverlay}>
                    <Text style={styles.overflowText}>+{overflowCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Voice Notes (lazy-required) */}
      {audios.map((audio) => {
        const VoiceNoteComponent = getVoiceNoteBubbleComponent();
        return (
          <VoiceNoteComponent
            key={audio.id}
            attachment={audio}
            signedUrl={signedUrls[audio.storage_path]}
            isOutgoing={isOutgoing}
            accentColor={accentColor}
            activeAudioId={activeAudioId}
            onActivateAudio={onActivateAudio}
          />
        );
      })}

      {/* Document Cards */}
      {docs.map((doc) => {
        const badge = getDocBadge(doc.file_name, doc.mime_type);
        const isOpening = openingDocId === doc.id;

        return (
          <TouchableOpacity
            key={doc.id}
            activeOpacity={0.8}
            onPress={() => handleOpenDoc(doc)}
            style={[
              styles.docCard,
              isOutgoing ? styles.docCardOutgoing : styles.docCardIncoming,
            ]}
          >
            <View style={[styles.docBadge, { backgroundColor: badge.bg }]}>
              <Text style={[styles.docBadgeText, { color: badge.text }]}>{badge.label}</Text>
            </View>

            <View style={styles.docInfo}>
              <Text
                style={[styles.docName, isOutgoing ? styles.docNameOutgoing : styles.docNameIncoming]}
                numberOfLines={1}
              >
                {doc.file_name}
              </Text>
              <Text
                style={[styles.docMeta, isOutgoing ? styles.docMetaOutgoing : styles.docMetaIncoming]}
              >
                {formatFileSize(doc.size_bytes)} • Tap to open
              </Text>
            </View>

            {isOpening ? (
              <ActivityIndicator
                size="small"
                color={isOutgoing ? '#ffffff' : accentColor}
              />
            ) : (
              <Ionicons
                name="download-outline"
                size={18}
                color={isOutgoing ? 'rgba(255,255,255,0.9)' : '#64748b'}
              />
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

export default ChatMediaBubble;

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    width: 224,
    borderRadius: 12,
    overflow: 'hidden',
  },
  singleImageWrap: {
    width: 224,
  },
  singleImageTile: {
    width: 224,
    height: 176,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: 'rgba(148, 163, 184, 0.25)',
  },
  wideGridTile: {
    width: 224,
    height: 112,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(148, 163, 184, 0.25)',
  },
  gridTile: {
    width: 110,
    height: 104,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: 'rgba(148, 163, 184, 0.25)',
  },
  imageFill: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overflowText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 9,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
    minWidth: 215,
    maxWidth: 255,
  },
  docCardOutgoing: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  docCardIncoming: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  docBadge: {
    width: 36,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  docInfo: {
    flex: 1,
    minWidth: 0,
  },
  docName: {
    fontSize: 13,
    fontWeight: '600',
  },
  docNameOutgoing: {
    color: '#ffffff',
  },
  docNameIncoming: {
    color: '#0f172a',
  },
  docMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  docMetaOutgoing: {
    color: 'rgba(255, 255, 255, 0.78)',
  },
  docMetaIncoming: {
    color: '#64748b',
  },
});
