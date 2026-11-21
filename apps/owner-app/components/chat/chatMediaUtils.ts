import { Alert, Image } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import {
  ChatAttachmentType,
  CHAT_ATTACHMENT_LIMITS,
  validateChatAttachment,
} from '@repo/api';

export interface StagedChatAttachment {
  localId: string;
  type: ChatAttachmentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  localUri: string;
  thumbnailLocalUri?: string;
  width?: number;
  height?: number;
  durationMs?: number;
  waveform?: number[];
  arrayBuffer: ArrayBuffer;
  thumbnailArrayBuffer?: ArrayBuffer;
}

const DOC_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
];

const EXT_TO_DOC_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const getImageDimensions = (
  uri: string,
  knownWidth?: number,
  knownHeight?: number
): Promise<{ width: number; height: number }> => {
  if (knownWidth && knownHeight && knownWidth > 0 && knownHeight > 0) {
    return Promise.resolve({ width: knownWidth, height: knownHeight });
  }
  return new Promise((resolve) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      () => resolve({ width: 1600, height: 1200 })
    );
  });
};

export const compressChatImage = async (
  uri: string,
  origWidth?: number,
  origHeight?: number,
  fileName?: string
): Promise<StagedChatAttachment> => {
  const dims = await getImageDimensions(uri, origWidth, origHeight);
  const longest = Math.max(dims.width, dims.height);

  const mainActions =
    longest > 1600
      ? [
          dims.width >= dims.height
            ? { resize: { width: 1600 } }
            : { resize: { height: 1600 } },
        ]
      : [];

  const thumbActions =
    longest > 360
      ? [
          dims.width >= dims.height
            ? { resize: { width: 360 } }
            : { resize: { height: 360 } },
        ]
      : [];

  const mainResult = await manipulateAsync(uri, mainActions, {
    compress: 0.8,
    format: SaveFormat.JPEG,
  });

  const thumbResult = await manipulateAsync(uri, thumbActions, {
    compress: 0.7,
    format: SaveFormat.JPEG,
  });

  const [mainBuffer, thumbBuffer] = await Promise.all([
    new File(mainResult.uri).arrayBuffer(),
    new File(thumbResult.uri).arrayBuffer(),
  ]);

  const validation = validateChatAttachment('IMAGE', 'image/jpeg', mainBuffer.byteLength);
  if (!validation.valid) {
    throw new Error(validation.error || 'Image exceeds size limit.');
  }

  const baseName = (fileName || `photo_${Date.now()}`).replace(/\.[^.]+$/, '');

  return {
    localId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: 'IMAGE',
    fileName: `${baseName}.jpg`,
    mimeType: 'image/jpeg',
    sizeBytes: mainBuffer.byteLength,
    localUri: mainResult.uri,
    thumbnailLocalUri: thumbResult.uri,
    width: mainResult.width,
    height: mainResult.height,
    arrayBuffer: mainBuffer,
    thumbnailArrayBuffer: thumbBuffer,
  };
};

export const pickChatImages = async (
  source: 'library' | 'camera',
  remainingSlots: number
): Promise<StagedChatAttachment[]> => {
  if (remainingSlots <= 0) {
    Alert.alert(
      'Attachment Limit',
      `You can attach up to ${CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} items per message.`
    );
    return [];
  }

  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Camera Access Needed',
        'Please allow camera access in Settings to take and send photos.'
      );
      return [];
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    if (res.canceled || !res.assets || res.assets.length === 0) {
      return [];
    }

    const asset = res.assets[0];
    const staged = await compressChatImage(
      asset.uri,
      asset.width,
      asset.height,
      asset.fileName || undefined
    );
    return [staged];
  }

  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(
      'Photo Access Needed',
      'Please allow photo library access in Settings to share photos.'
    );
    return [];
  }

  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: remainingSlots > 1,
    selectionLimit: remainingSlots,
    quality: 1,
  });

  if (res.canceled || !res.assets || res.assets.length === 0) {
    return [];
  }

  const results: StagedChatAttachment[] = [];
  for (const asset of res.assets.slice(0, remainingSlots)) {
    const staged = await compressChatImage(
      asset.uri,
      asset.width,
      asset.height,
      asset.fileName || undefined
    );
    results.push(staged);
  }
  return results;
};

export const pickChatDocuments = async (
  remainingSlots: number
): Promise<StagedChatAttachment[]> => {
  if (remainingSlots <= 0) {
    Alert.alert(
      'Attachment Limit',
      `You can attach up to ${CHAT_ATTACHMENT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} items per message.`
    );
    return [];
  }

  const res = await DocumentPicker.getDocumentAsync({
    type: DOC_MIME_TYPES,
    multiple: remainingSlots > 1,
    copyToCacheDirectory: true,
  });

  if (res.canceled || !res.assets || res.assets.length === 0) {
    return [];
  }

  const staged: StagedChatAttachment[] = [];
  for (const asset of res.assets.slice(0, remainingSlots)) {
    const extMatch = (asset.name || '').match(/\.([A-Za-z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'pdf';
    const mimeType = asset.mimeType || EXT_TO_DOC_MIME[ext] || 'application/pdf';

    const arrayBuffer = await new File(asset.uri).arrayBuffer();
    const validation = validateChatAttachment('DOCUMENT', mimeType, arrayBuffer.byteLength);
    if (!validation.valid) {
      Alert.alert('File Rejected', `${asset.name}: ${validation.error}`);
      continue;
    }

    staged.push({
      localId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: 'DOCUMENT',
      fileName: asset.name || `document.${ext}`,
      mimeType,
      sizeBytes: arrayBuffer.byteLength,
      localUri: asset.uri,
      arrayBuffer,
    });
  }

  return staged;
};

export const createStagedAttachmentFromRemoteImageUrl = async (
  url: string,
  label = 'listing_photo'
): Promise<StagedChatAttachment> => {
  const safeName = label.replace(/[^A-Za-z0-9._-]/g, '_');
  const targetFile = new File(Paths.cache, `share_${Date.now()}_${safeName}.jpg`);
  const downloaded = await File.downloadFileAsync(url, targetFile, { idempotent: true });
  return compressChatImage(downloaded.uri, undefined, undefined, `${safeName}.jpg`);
};

const sanitizeCacheFileName = (name: string): string => {
  const cleaned = (name || 'file').replace(/[^A-Za-z0-9._-]/g, '_');
  return cleaned.length > 0 ? cleaned : 'file';
};

export const openChatDocument = async (
  signedUrl: string,
  fileName: string,
  mimeType: string
): Promise<void> => {
  const safeName = sanitizeCacheFileName(fileName);
  const destination = new File(Paths.cache, `${Date.now()}_${safeName}`);
  const downloaded = await File.downloadFileAsync(signedUrl, destination, { idempotent: true });

  try {
    const previewable = await downloaded.canPreview({ mimeType });
    if (previewable) {
      await downloaded.preview({ title: fileName, mimeType });
      return;
    }
  } catch (err) {
    console.warn('Native File.preview unavailable, falling back to Sharing:', err);
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloaded.uri, {
      mimeType,
      dialogTitle: fileName,
    });
  } else {
    Alert.alert('Unavailable', 'No viewer is available on this device for this document.');
  }
};

export const saveOrShareChatImage = async (
  signedUrl: string,
  fileName: string
): Promise<void> => {
  const safeName = sanitizeCacheFileName(fileName || 'photo.jpg');
  const destination = new File(Paths.cache, `${Date.now()}_${safeName}`);
  const downloaded = await File.downloadFileAsync(signedUrl, destination, { idempotent: true });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(downloaded.uri, {
      mimeType: 'image/jpeg',
      dialogTitle: safeName,
    });
  } else {
    Alert.alert('Unavailable', 'Sharing is not supported on this device.');
  }
};
