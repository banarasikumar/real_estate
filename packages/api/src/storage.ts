import { supabase } from './client';
import { decode } from 'base64-arraybuffer';
import type { ChatAttachment, ChatAttachmentType } from './database.types';

export const CHAT_ATTACHMENTS_BUCKET = 'chat_attachments';

export const CHAT_ATTACHMENT_LIMITS = {
  IMAGE_MAX_BYTES: 10 * 1024 * 1024, // 10 MB
  AUDIO_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  AUDIO_MAX_DURATION_MS: 180_000, // 3 minutes
  DOCUMENT_MAX_BYTES: 15 * 1024 * 1024, // 15 MB
  MAX_ATTACHMENTS_PER_MESSAGE: 5,
} as const;

export const ALLOWED_CHAT_MIME_TYPES: Record<ChatAttachmentType, readonly string[]> = {
  IMAGE: [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
  ],
  AUDIO: [
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/mpeg',
    'audio/webm',
    'audio/ogg',
  ],
  DOCUMENT: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
};

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mpeg': 'mp3',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

const SIGNED_URL_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

const normalizeMimeType = (mimeType: string): string => {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (base === 'image/jpg') return 'image/jpeg';
  return base;
};

export const formatFileSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
};

export const validateChatAttachment = (
  type: ChatAttachmentType,
  mimeType: string,
  sizeBytes: number,
  durationMs?: number | null
): { valid: boolean; error?: string } => {
  const normalizedMime = normalizeMimeType(mimeType);
  const allowed = ALLOWED_CHAT_MIME_TYPES[type];

  if (!allowed || !allowed.includes(normalizedMime)) {
    return {
      valid: false,
      error: `Unsupported ${type.toLowerCase()} format (${normalizedMime || 'unknown'}).`,
    };
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return {
      valid: false,
      error: 'File appears to be empty.',
    };
  }

  const maxBytes =
    type === 'IMAGE'
      ? CHAT_ATTACHMENT_LIMITS.IMAGE_MAX_BYTES
      : type === 'AUDIO'
      ? CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_BYTES
      : CHAT_ATTACHMENT_LIMITS.DOCUMENT_MAX_BYTES;

  if (sizeBytes > maxBytes) {
    return {
      valid: false,
      error: `File exceeds the ${formatFileSize(maxBytes)} limit for ${type.toLowerCase()}s.`,
    };
  }

  if (
    type === 'AUDIO' &&
    typeof durationMs === 'number' &&
    durationMs > CHAT_ATTACHMENT_LIMITS.AUDIO_MAX_DURATION_MS
  ) {
    return {
      valid: false,
      error: 'Voice notes cannot exceed 3 minutes.',
    };
  }

  return { valid: true };
};

export interface UploadChatAttachmentInput {
  conversationId: string;
  type: ChatAttachmentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  body: ArrayBuffer | Uint8Array | Blob | string;
  thumbnailBody?: ArrayBuffer | Uint8Array | Blob | string;
  thumbnailMimeType?: string;
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
  waveform?: number[] | null;
}

const resolveUploadBody = async (
  body: ArrayBuffer | Uint8Array | Blob | string
): Promise<ArrayBuffer | Uint8Array | Blob> => {
  if (typeof body !== 'string') {
    return body;
  }

  if (body.startsWith('data:')) {
    const matches = body.match(/^data:([A-Za-z0-9.+\-\/]+);base64,(.+)$/);
    if (matches && matches.length === 3) {
      return decode(matches[2]);
    }
    return decode(body);
  }

  if (
    !body.startsWith('http://') &&
    !body.startsWith('https://') &&
    !body.startsWith('file://') &&
    !body.startsWith('content://') &&
    !body.startsWith('blob:')
  ) {
    return decode(body);
  }

  const res = await fetch(body);
  return await res.arrayBuffer();
};

const resolveChatExtension = (normalizedMime: string, fileName: string): string => {
  if (MIME_TO_EXT[normalizedMime]) {
    return MIME_TO_EXT[normalizedMime];
  }
  const match = (fileName || '').match(/\.([A-Za-z0-9]{1,8})$/);
  return match ? match[1].toLowerCase() : 'bin';
};

export const uploadChatAttachment = async (
  input: UploadChatAttachmentInput
): Promise<{ success: boolean; attachment?: ChatAttachment; error?: any }> => {
  try {
    if (!input.conversationId) {
      return { success: false, error: 'Conversation ID is required' };
    }

    const normalizedMime = normalizeMimeType(input.mimeType);
    const validation = validateChatAttachment(
      input.type,
      normalizedMime,
      input.sizeBytes,
      input.durationMs
    );
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const fileId = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const ext = resolveChatExtension(normalizedMime, input.fileName);
    const storagePath = `${input.conversationId}/${fileId}.${ext}`;
    const mainBody = await resolveUploadBody(input.body);

    const { error: uploadError } = await supabase.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .upload(storagePath, mainBody, {
        contentType: normalizedMime,
        upsert: false,
      });

    if (uploadError) {
      console.error('Error uploading chat attachment:', uploadError);
      return { success: false, error: uploadError };
    }

    let thumbnailPath: string | null = null;
    if (input.thumbnailBody) {
      try {
        const thumbMime = normalizeMimeType(input.thumbnailMimeType || 'image/jpeg');
        const thumbExt = MIME_TO_EXT[thumbMime] || 'jpg';
        const candidateThumbPath = `${input.conversationId}/thumbs/${fileId}.${thumbExt}`;
        const thumbPayload = await resolveUploadBody(input.thumbnailBody);

        const { error: thumbError } = await supabase.storage
          .from(CHAT_ATTACHMENTS_BUCKET)
          .upload(candidateThumbPath, thumbPayload, {
            contentType: thumbMime,
            upsert: false,
          });

        if (thumbError) {
          console.warn('Warning uploading chat thumbnail, proceeding without:', thumbError.message);
        } else {
          thumbnailPath = candidateThumbPath;
        }
      } catch (thumbErr) {
        console.warn('Warning processing chat thumbnail, proceeding without:', thumbErr);
      }
    }

    const attachment: ChatAttachment = {
      id: fileId,
      type: input.type,
      storage_path: storagePath,
      thumbnail_path: thumbnailPath,
      file_name: input.fileName || `${fileId}.${ext}`,
      mime_type: normalizedMime,
      size_bytes: input.sizeBytes,
      width: input.width ?? null,
      height: input.height ?? null,
      duration_ms: input.durationMs ?? null,
      waveform: input.waveform ?? null,
    };

    return { success: true, attachment };
  } catch (err) {
    console.error('Unexpected error in uploadChatAttachment:', err);
    return { success: false, error: err };
  }
};

export const getSignedChatAttachmentUrls = async (
  storagePaths: string[],
  expiresInSeconds = 3600
): Promise<Record<string, string>> => {
  const uniquePaths = Array.from(
    new Set((storagePaths || []).filter((p): p is string => typeof p === 'string' && p.trim().length > 0))
  );

  if (uniquePaths.length === 0) return {};

  const now = Date.now();
  const result: Record<string, string> = {};
  const missingPaths: string[] = [];

  for (const path of uniquePaths) {
    const cached = signedUrlCache.get(path);
    if (cached && cached.expiresAt - now > SIGNED_URL_REFRESH_BUFFER_MS) {
      result[path] = cached.url;
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length === 0) {
    return result;
  }

  try {
    const { data, error } = await supabase.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .createSignedUrls(missingPaths, expiresInSeconds);

    if (error) {
      console.error('Error creating signed chat attachment URLs:', error);
      return result;
    }

    const expiresAt = now + expiresInSeconds * 1000;
    if (Array.isArray(data)) {
      for (const item of data) {
        const signedUrl = item?.signedUrl;
        const itemPath = item?.path;
        if (!item?.error && itemPath && signedUrl) {
          signedUrlCache.set(itemPath, { url: signedUrl, expiresAt });
          result[itemPath] = signedUrl;
        }
      }
    }
  } catch (err) {
    console.error('Unexpected error in getSignedChatAttachmentUrls:', err);
  }

  return result;
};

export const getSignedChatAttachmentUrl = async (
  storagePath: string,
  expiresInSeconds = 3600
): Promise<string | null> => {
  if (!storagePath) return null;
  const map = await getSignedChatAttachmentUrls([storagePath], expiresInSeconds);
  return map[storagePath] || null;
};

export const deleteChatAttachment = async (
  storagePath: string,
  thumbnailPath?: string | null
): Promise<{ success: boolean; error?: any }> => {
  try {
    const targets = [storagePath, thumbnailPath].filter(
      (p): p is string => typeof p === 'string' && p.length > 0
    );
    if (targets.length === 0) return { success: true };

    const { error } = await supabase.storage
      .from(CHAT_ATTACHMENTS_BUCKET)
      .remove(targets);

    for (const target of targets) {
      signedUrlCache.delete(target);
    }

    if (error) {
      console.error('Error deleting chat attachment:', error);
      return { success: false, error };
    }

    return { success: true };
  } catch (err) {
    console.error('Unexpected error in deleteChatAttachment:', err);
    return { success: false, error: err };
  }
};

export interface UploadImageInput {
  uri?: string;
  base64?: string;
  arrayBuffer?: ArrayBuffer;
  contentType?: string;
  fileExt?: string;
}

export const uploadPropertyImage = async (
  input: string | UploadImageInput,
  propertyId: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  try {
    let uploadBody: any;
    let contentType = 'image/webp';
    let fileExt = 'webp';

    if (typeof input === 'string') {
      if (input.startsWith('data:')) {
        const matches = input.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          contentType = matches[1];
          fileExt = contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg';
          uploadBody = decode(matches[2]);
        } else {
          uploadBody = decode(input);
        }
      } else if (
        !input.startsWith('http://') &&
        !input.startsWith('https://') &&
        !input.startsWith('file://') &&
        !input.startsWith('content://')
      ) {
        // Raw base64 string
        uploadBody = decode(input);
      } else {
        // HTTP or standard fetch
        const res = await fetch(input);
        uploadBody = await res.blob();
        contentType = res.headers.get('content-type') || 'image/webp';
        fileExt = contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg';
      }
    } else {
      contentType = input.contentType || 'image/webp';
      fileExt = input.fileExt || (contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg');

      if (input.arrayBuffer) {
        uploadBody = input.arrayBuffer;
      } else if (input.base64) {
        uploadBody = decode(input.base64);
      } else if (input.uri) {
        const res = await fetch(input.uri);
        uploadBody = await res.blob();
      } else {
        throw new Error('No valid image data provided for upload');
      }
    }

    const uniqueId = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const path = `${propertyId}/${uniqueId}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('property_images')
      .upload(path, uploadBody, {
        contentType,
        upsert: true,
      });

    if (error) {
      console.error('Error uploading image to Supabase Storage:', error);
      return { success: false, error };
    }

    const { data: publicUrlData } = supabase.storage
      .from('property_images')
      .getPublicUrl(path);

    return { success: true, url: publicUrlData.publicUrl };
  } catch (err) {
    console.error('Unexpected error uploading image:', err);
    return { success: false, error: err };
  }
};

export const deletePropertyImageFromStorage = async (
  url: string
): Promise<{ success: boolean; error?: any }> => {
  try {
    if (!url) {
      return { success: true };
    }

    let filePath = url;
    const bucket = 'property_images';
    if (filePath.includes('/' + bucket + '/')) {
      filePath = filePath.split('/' + bucket + '/')[1];
    } else if (filePath.includes(bucket + '/')) {
      filePath = filePath.split(bucket + '/')[1];
    } else if (filePath.includes('/')) {
      const parts = filePath.split('/');
      if (parts.length >= 2) {
        filePath = `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
      }
    }

    filePath = filePath.split('?')[0].split('#')[0];
    filePath = decodeURIComponent(filePath);

    const { error } = await supabase.storage
      .from(bucket)
      .remove([filePath]);

    if (error) {
      console.error('Error deleting image from Supabase Storage:', error);
      return { success: false, error };
    }

    return { success: true };
  } catch (err) {
    console.error('Unexpected error deleting image from storage:', err);
    return { success: false, error: err };
  }
};

export const deletePropertyStorageFolder = async (
  propertyId: string
): Promise<{ success: boolean; error?: any }> => {
  try {
    if (!propertyId) {
      return { success: false, error: 'Property ID is required' };
    }

    const { data: files, error: listError } = await supabase.storage
      .from('property_images')
      .list(propertyId);

    if (listError) {
      console.error(`Error listing storage files for property (${propertyId}):`, listError);
      return { success: false, error: listError };
    }

    if (!files || files.length === 0) {
      return { success: true };
    }

    const filePaths = files.map((file) => `${propertyId}/${file.name}`);

    const { error: removeError } = await supabase.storage
      .from('property_images')
      .remove(filePaths);

    if (removeError) {
      console.error(`Error deleting storage folder files for property (${propertyId}):`, removeError);
      return { success: false, error: removeError };
    }

    return { success: true };
  } catch (err) {
    console.error(`Unexpected error deleting storage folder for property (${propertyId}):`, err);
    return { success: false, error: err };
  }
};

// ---------------------------------------------------------------------------
// Property Walkthrough Video & 360° Panorama Helpers (Wave M0)
// ---------------------------------------------------------------------------

export const PROPERTY_VIDEOS_BUCKET = 'property_videos';

export const PROPERTY_VIDEO_LIMITS = {
  MAX_BYTES: 50 * 1024 * 1024, // 50 MB
  MAX_DURATION_SEC: 90,
} as const;

export const ALLOWED_PROPERTY_VIDEO_MIME_TYPES = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
] as const;

const VIDEO_MIME_TO_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const ALLOWED_VIRTUAL_TOUR_HOST_SUFFIXES = [
  'matterport.com',
  'kuula.co',
  'cloudpano.com',
  'scaniverse.com',
  'poly.cam',
  'youtube.com',
  'youtu.be',
  'vimeo.com',
  'zillow.com',
] as const;

export const validatePropertyVideo = (
  mimeType: string,
  sizeBytes?: number | null,
  durationSec?: number | null
): { valid: boolean; error?: string } => {
  const normalized = normalizeMimeType(mimeType || 'video/mp4');
  if (!ALLOWED_PROPERTY_VIDEO_MIME_TYPES.includes(normalized as any)) {
    return {
      valid: false,
      error: `Unsupported video format (${normalized}). Please upload MP4, MOV, or WebM.`,
    };
  }
  if (typeof sizeBytes === 'number' && sizeBytes > PROPERTY_VIDEO_LIMITS.MAX_BYTES) {
    return {
      valid: false,
      error: `Video exceeds the ${formatFileSize(PROPERTY_VIDEO_LIMITS.MAX_BYTES)} limit.`,
    };
  }
  if (typeof durationSec === 'number' && durationSec > PROPERTY_VIDEO_LIMITS.MAX_DURATION_SEC) {
    return {
      valid: false,
      error: `Walkthrough videos cannot exceed ${PROPERTY_VIDEO_LIMITS.MAX_DURATION_SEC} seconds.`,
    };
  }
  return { valid: true };
};

export interface UploadPropertyVideoInput {
  propertyId: string;
  body: ArrayBuffer | Uint8Array | Blob | string;
  mimeType?: string;
  sizeBytes?: number | null;
  durationSec?: number | null;
}

export const uploadPropertyVideo = async (
  input: UploadPropertyVideoInput
): Promise<{ success: boolean; url?: string; error?: any }> => {
  try {
    if (!input.propertyId) {
      return { success: false, error: 'Property ID is required' };
    }
    const normalizedMime = normalizeMimeType(input.mimeType || 'video/mp4');
    const validation = validatePropertyVideo(
      normalizedMime,
      input.sizeBytes,
      input.durationSec
    );
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const ext = VIDEO_MIME_TO_EXT[normalizedMime] || 'mp4';
    const uniqueId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const storagePath = `${input.propertyId}/${uniqueId}.${ext}`;
    const payload = await resolveUploadBody(input.body);

    const { error } = await supabase.storage
      .from(PROPERTY_VIDEOS_BUCKET)
      .upload(storagePath, payload, {
        contentType: normalizedMime,
        upsert: true,
      });

    if (error) {
      console.error('Error uploading property video:', error);
      return { success: false, error };
    }

    const { data: publicUrlData } = supabase.storage
      .from(PROPERTY_VIDEOS_BUCKET)
      .getPublicUrl(storagePath);

    return { success: true, url: publicUrlData.publicUrl };
  } catch (err) {
    console.error('Unexpected error uploading property video:', err);
    return { success: false, error: err };
  }
};

export const deletePropertyVideoFromStorage = async (
  url: string
): Promise<{ success: boolean; error?: any }> => {
  try {
    if (!url) return { success: true };
    const bucket = PROPERTY_VIDEOS_BUCKET;
    let filePath = url;
    if (filePath.includes(`/${bucket}/`)) {
      filePath = filePath.split(`/${bucket}/`)[1];
    } else if (filePath.includes(`${bucket}/`)) {
      filePath = filePath.split(`${bucket}/`)[1];
    } else if (filePath.includes('/')) {
      const parts = filePath.split('/');
      if (parts.length >= 2) {
        filePath = `${parts[parts.length - 2]}/${parts[parts.length - 1]}`;
      }
    }
    filePath = decodeURIComponent(filePath.split('?')[0].split('#')[0]);
    const { error } = await supabase.storage.from(bucket).remove([filePath]);
    if (error) {
      console.error('Error deleting property video from storage:', error);
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    console.error('Unexpected error deleting property video:', err);
    return { success: false, error: err };
  }
};

/**
 * Validates optional external 3D / VR walkthrough URLs (Matterport, Kuula,
 * CloudPano, Scaniverse, Polycam, YouTube 360, Vimeo, Zillow 3D) over HTTPS.
 */
export const isValidVirtualTourUrl = (rawUrl?: string | null): boolean => {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_VIRTUAL_TOUR_HOST_SUFFIXES.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
  } catch {
    return false;
  }
};

// ---------------------------------------------------------------------------
// YouTube Shorts Helpers & Strict Validator (Zero-Cost Walkthrough Videos)
// ---------------------------------------------------------------------------

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_SHORTS_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

function parseUrlLoose(rawUrl?: string | null): URL | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Extracts the 11-character YouTube video ID strictly from YouTube Shorts URLs
 * (`youtube.com/shorts/<id>`, `www.`, `m.`, with or without scheme or query params).
 * Rejects regular `youtube.com/watch?v=...` links and all non-YouTube domains.
 */
export function extractYouTubeShortId(rawUrl?: string | null): string | null {
  const parsed = parseUrlLoose(rawUrl);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  if (!YOUTUBE_SHORTS_HOSTS.has(host)) return null;
  const match = parsed.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})(?:\/|$)/);
  if (!match) return null;
  return YOUTUBE_ID_RE.test(match[1]) ? match[1] : null;
}

function extractYoutuBeId(rawUrl?: string | null): string | null {
  const parsed = parseUrlLoose(rawUrl);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== 'youtu.be' && host !== 'www.youtu.be') return null;
  const match = parsed.pathname.match(/^\/([A-Za-z0-9_-]{11})(?:\/|$)/);
  return match && YOUTUBE_ID_RE.test(match[1]) ? match[1] : null;
}

export function normalizeYouTubeShortUrl(videoId: string): string {
  return `https://www.youtube.com/shorts/${videoId}`;
}

export function getYouTubeShortThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export interface YouTubeShortEmbedOptions {
  autoplay?: boolean;
  muted?: boolean;
  loop?: boolean;
  controls?: boolean;
  disablekb?: boolean;
  origin?: string;
}

export function getYouTubeShortEmbedUrl(
  videoId: string,
  opts: YouTubeShortEmbedOptions = {}
): string {
  const autoplay = opts.autoplay ?? true;
  const muted = opts.muted ?? true;
  const loop = opts.loop ?? true;
  const controls = opts.controls ?? true;
  const disablekb = opts.disablekb ?? !controls;
  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    mute: muted ? '1' : '0',
    playsinline: '1',
    controls: controls ? '1' : '0',
    disablekb: disablekb ? '1' : '0',
    loop: loop ? '1' : '0',
    playlist: videoId,
    rel: '0',
    modestbranding: '1',
    fs: '0',
    iv_load_policy: '3',
    enablejsapi: '1',
  });
  if (opts.origin) {
    params.set('origin', opts.origin);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

export function isYouTubeShortUrl(rawUrl?: string | null): boolean {
  return Boolean(extractYouTubeShortId(rawUrl));
}

export interface VerifyYouTubeShortResult {
  valid: boolean;
  videoId?: string;
  canonicalUrl?: string;
  thumbnailUrl?: string;
  title?: string;
  error?: string;
}

/**
 * Validates that a link is a publicly embeddable vertical YouTube Short via YouTube's
 * free oEmbed endpoint, normalizing `/shorts/<id>` and vertical `youtu.be/<id>` links.
 */
export async function verifyYouTubeShortUrl(
  rawUrl?: string | null
): Promise<VerifyYouTubeShortResult> {
  if (!rawUrl || !rawUrl.trim()) {
    return { valid: false, error: 'Please paste a YouTube Shorts link.' };
  }

  const shortId = extractYouTubeShortId(rawUrl);
  const shareId = shortId ? null : extractYoutuBeId(rawUrl);
  const candidateId = shortId || shareId;

  if (!candidateId) {
    return {
      valid: false,
      error: 'Only YouTube Shorts links (youtube.com/shorts/...) are supported.',
    };
  }

  const canonicalUrl = normalizeYouTubeShortUrl(candidateId);
  const thumbnailUrl = getYouTubeShortThumbnailUrl(candidateId);

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 6000) : null;

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
    const res = await fetch(
      oembedUrl,
      controller ? { signal: controller.signal } : undefined
    );

    if (res.status === 401 || res.status === 403) {
      return {
        valid: false,
        error: 'This YouTube Short has embedding disabled by the uploader.',
      };
    }
    if (res.status === 404) {
      return {
        valid: false,
        error: 'YouTube Short not found or set to Private. Make sure it is Public or Unlisted.',
      };
    }
    if (!res.ok) {
      if (shortId) {
        return { valid: true, videoId: candidateId, canonicalUrl, thumbnailUrl };
      }
      return {
        valid: false,
        error: 'Could not verify this link. Please paste the full youtube.com/shorts/... URL.',
      };
    }

    const data = (await res.json()) as {
      title?: unknown;
      width?: unknown;
      height?: unknown;
    };
    if (
      typeof data.width === 'number' &&
      typeof data.height === 'number' &&
      data.width > data.height
    ) {
      return {
        valid: false,
        error: 'Only vertical YouTube Shorts are allowed — regular landscape YouTube videos are not supported.',
      };
    }

    return {
      valid: true,
      videoId: candidateId,
      canonicalUrl,
      thumbnailUrl,
      title: typeof data.title === 'string' ? data.title : undefined,
    };
  } catch {
    if (shortId) {
      return { valid: true, videoId: candidateId, canonicalUrl, thumbnailUrl };
    }
    return {
      valid: false,
      error: 'Unable to verify this share link. Please paste the full youtube.com/shorts/... URL.',
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Profile Avatar Upload & Cleanup (Zero-Migration property_images/avatars/*)
// ---------------------------------------------------------------------------

const AVATAR_BUCKET = 'property_images';
const AVATAR_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Uploads a user profile avatar under `property_images/avatars/<userId>/...`
 * so authenticated users can manage avatars immediately with existing bucket RLS.
 */
export const uploadProfileAvatar = async (
  input: string | UploadImageInput,
  userId: string
): Promise<{ success: boolean; url?: string; error?: any }> => {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  try {
    let contentType = 'image/jpeg';
    let fileExt = 'jpg';
    let uploadBody: ArrayBuffer | Uint8Array | Blob;

    if (typeof input === 'string') {
      if (input.startsWith('data:')) {
        const match = input.match(/^data:([A-Za-z0-9.+\-\/]+);base64,/);
        if (match?.[1]) {
          contentType = normalizeMimeType(match[1]);
        }
      }
      uploadBody = await resolveUploadBody(input);
    } else {
      contentType = normalizeMimeType(input.contentType || 'image/jpeg');
      if (input.fileExt) {
        fileExt = input.fileExt;
      } else if (contentType.includes('webp')) {
        fileExt = 'webp';
      } else if (contentType.includes('png')) {
        fileExt = 'png';
      }

      if (input.arrayBuffer) {
        uploadBody = input.arrayBuffer;
      } else if (input.base64) {
        uploadBody = decode(input.base64);
      } else if (input.uri) {
        uploadBody = await resolveUploadBody(input.uri);
      } else {
        return { success: false, error: 'No valid image data provided for avatar upload' };
      }
    }

    if (
      uploadBody instanceof ArrayBuffer &&
      uploadBody.byteLength > AVATAR_MAX_BYTES
    ) {
      return { success: false, error: 'Avatar image must be 5 MB or smaller.' };
    }
    if (
      typeof Blob !== 'undefined' &&
      uploadBody instanceof Blob &&
      uploadBody.size > AVATAR_MAX_BYTES
    ) {
      return { success: false, error: 'Avatar image must be 5 MB or smaller.' };
    }

    const uniqueId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const storagePath = `avatars/${userId}/avatar_${uniqueId}.${fileExt}`;

    const { error } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(storagePath, uploadBody, {
        contentType,
        upsert: true,
      });

    if (error) {
      console.error('Error uploading profile avatar:', error);
      return { success: false, error };
    }

    const { data: publicUrlData } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(storagePath);

    return { success: true, url: publicUrlData.publicUrl };
  } catch (err) {
    console.error('Unexpected error uploading profile avatar:', err);
    return { success: false, error: err };
  }
};

/**
 * Safely deletes a previously uploaded user avatar from `property_images/avatars/<userId>/...`.
 * Ignores external URLs (e.g. OAuth avatars).
 */
export const deleteProfileAvatar = async (
  url?: string | null,
  userId?: string
): Promise<{ success: boolean; error?: any }> => {
  try {
    if (!url || !url.includes(`/${AVATAR_BUCKET}/`)) {
      return { success: true };
    }

    const rawPath = url.split(`/${AVATAR_BUCKET}/`)[1]?.split('?')[0]?.split('#')[0];
    if (!rawPath) return { success: true };

    const decodedPath = decodeURIComponent(rawPath);
    const expectedPrefix = userId ? `avatars/${userId}/` : 'avatars/';
    if (!decodedPath.startsWith(expectedPrefix)) {
      return { success: true };
    }

    const { error } = await supabase.storage.from(AVATAR_BUCKET).remove([decodedPath]);
    if (error) {
      console.error('Error deleting profile avatar:', error);
      return { success: false, error };
    }
    return { success: true };
  } catch (err) {
    console.error('Unexpected error deleting profile avatar:', err);
    return { success: false, error: err };
  }
};

