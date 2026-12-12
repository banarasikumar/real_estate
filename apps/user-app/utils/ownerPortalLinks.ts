import { Alert, Linking } from 'react-native';
import Constants from 'expo-constants';

export const OWNER_APP_SCHEME = 'ownerapp://';
export const DEFAULT_OWNER_DOWNLOAD_URL = 'https://abodeme.in/download/android';

function normalizeWebUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return DEFAULT_OWNER_DOWNLOAD_URL;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

/**
 * Returns the normalized Owner App download URL from `EXPO_PUBLIC_OWNER_DOWNLOAD_URL`
 * (or `extra.ownerDownloadUrl`), falling back to `https://abodeme.in/download/android`.
 */
export function getOwnerDownloadUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_OWNER_DOWNLOAD_URL;
  const extraUrl =
    typeof Constants.expoConfig?.extra?.ownerDownloadUrl === 'string'
      ? Constants.expoConfig.extra.ownerDownloadUrl
      : undefined;
  return normalizeWebUrl(envUrl || extraUrl || DEFAULT_OWNER_DOWNLOAD_URL);
}

/**
 * Checks whether the companion Owner App (`ownerapp://`) can be launched on this device.
 */
export async function canOpenOwnerAppInstalled(): Promise<boolean> {
  try {
    return await Linking.canOpenURL(OWNER_APP_SCHEME);
  } catch {
    return false;
  }
}

/**
 * Attempts to launch the companion Owner App directly via `ownerapp://`.
 */
export async function openOwnerAppNative(): Promise<boolean> {
  try {
    const supported = await Linking.canOpenURL(OWNER_APP_SCHEME);
    if (!supported) {
      return false;
    }
    await Linking.openURL(OWNER_APP_SCHEME);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the env-configured Owner App download URL in the system browser.
 */
export async function openOwnerDownloadPage(): Promise<void> {
  const url = getOwnerDownloadUrl();
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      'Unable to Open Download Page',
      'Please check your browser settings and try again.'
    );
  }
}
