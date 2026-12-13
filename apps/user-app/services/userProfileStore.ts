import { useEffect, useSyncExternalStore } from 'react';
import {
  deleteProfileAvatar,
  getUserProfile,
  isDevUiTestBypassActive,
  updateUserProfile,
  uploadProfileAvatar,
  type Profile,
  type UpdateUserProfileInput,
  type UploadImageInput,
} from '@repo/api';
import {
  DEV_BYPASS_USER_ID,
  clearCachedUserProfile,
  deleteDevBypassAvatarFile,
  getCachedUserProfile,
  saveCachedUserProfile,
  saveDevBypassAvatarFile,
} from '../utils/localPersistence';

export { DEV_BYPASS_USER_ID };

export function isDevBypassProfileId(userId?: string | null): boolean {
  return userId === DEV_BYPASS_USER_ID;
}

export function getEffectiveProfileUserId(authUserId?: string | null): string | null {
  if (authUserId) return authUserId;
  if (typeof __DEV__ !== 'undefined' && __DEV__ && isDevUiTestBypassActive()) {
    return DEV_BYPASS_USER_ID;
  }
  return null;
}

export interface UserProfileSnapshot {
  profile: Profile | null;
  loading: boolean;
}

const EMPTY_SNAPSHOT: UserProfileSnapshot = {
  profile: null,
  loading: false,
};

const profilesByUser = new Map<string, Profile | null>();
const loadingByUser = new Map<string, boolean>();
const fetchedOnceByUser = new Set<string>();
const inflightFetches = new Map<string, Promise<Profile | null>>();
const sessionGenerationByUser = new Map<string, number>();
const snapshotCache = new Map<string, UserProfileSnapshot>();
const listeners = new Set<() => void>();

function getUserGeneration(userId: string): number {
  return sessionGenerationByUser.get(userId) ?? 0;
}

function bumpUserGeneration(userId: string): number {
  const next = getUserGeneration(userId) + 1;
  sessionGenerationByUser.set(userId, next);
  return next;
}

function emitChange(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

function updateSnapshotForUser(userId: string): void {
  const nextProfile = profilesByUser.get(userId) ?? null;
  const nextLoading = loadingByUser.get(userId) ?? false;
  const prev = snapshotCache.get(userId);
  if (prev && prev.profile === nextProfile && prev.loading === nextLoading) {
    return;
  }
  snapshotCache.set(userId, { profile: nextProfile, loading: nextLoading });
}

function hydrateSyncFromDisk(userId: string): void {
  if (profilesByUser.has(userId)) return;
  const cached = getCachedUserProfile(userId);
  if (cached) {
    profilesByUser.set(userId, cached);
    updateSnapshotForUser(userId);
  }
}

export function getUserProfileSnapshot(userId?: string | null): UserProfileSnapshot {
  if (!userId) return EMPTY_SNAPSHOT;
  hydrateSyncFromDisk(userId);
  let snap = snapshotCache.get(userId);
  if (!snap) {
    snap = {
      profile: profilesByUser.get(userId) ?? null,
      loading: loadingByUser.get(userId) ?? false,
    };
    snapshotCache.set(userId, snap);
  }
  return snap;
}

export async function refreshUserProfile(
  userId?: string | null,
  force = false
): Promise<Profile | null> {
  if (!userId) return null;
  hydrateSyncFromDisk(userId);

  if (isDevBypassProfileId(userId)) {
    fetchedOnceByUser.add(userId);
    loadingByUser.set(userId, false);
    updateSnapshotForUser(userId);
    emitChange();
    return profilesByUser.get(userId) ?? null;
  }

  if (!force && inflightFetches.has(userId)) {
    return inflightFetches.get(userId)!;
  }

  if (!profilesByUser.get(userId)) {
    loadingByUser.set(userId, true);
    updateSnapshotForUser(userId);
    emitChange();
  }

  const startGen = getUserGeneration(userId);
  let promise: Promise<Profile | null> | undefined;
  promise = (async () => {
    try {
      const fetched = await getUserProfile(userId);
      if (getUserGeneration(userId) !== startGen) {
        return null;
      }
      fetchedOnceByUser.add(userId);
      if (fetched) {
        profilesByUser.set(userId, fetched);
        saveCachedUserProfile(fetched);
      }
      return fetched;
    } finally {
      if (promise && inflightFetches.get(userId) === promise) {
        inflightFetches.delete(userId);
      }
      if (getUserGeneration(userId) === startGen) {
        loadingByUser.set(userId, false);
        updateSnapshotForUser(userId);
        emitChange();
      }
    }
  })();

  inflightFetches.set(userId, promise);
  return promise;
}

function buildMergedProfile(
  userId: string,
  updates: UpdateUserProfileInput,
  prev: Profile | null
): Profile {
  return {
    id: userId,
    full_name:
      updates.full_name !== undefined ? updates.full_name : prev?.full_name ?? null,
    phone_number:
      updates.phone_number !== undefined
        ? updates.phone_number
        : prev?.phone_number ?? null,
    role: prev?.role ?? 'USER',
    avatar_url:
      updates.avatar_url !== undefined ? updates.avatar_url : prev?.avatar_url ?? null,
    push_token: prev?.push_token ?? null,
    created_at: prev?.created_at ?? new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function saveUserProfile(
  userId: string,
  updates: UpdateUserProfileInput
): Promise<{ success: boolean; data?: Profile | null; error?: any }> {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  const startGen = getUserGeneration(userId);
  const prev = profilesByUser.get(userId) ?? getCachedUserProfile(userId);

  if (isDevBypassProfileId(userId)) {
    const merged = buildMergedProfile(userId, updates, prev);
    profilesByUser.set(userId, merged);
    saveCachedUserProfile(merged);
    updateSnapshotForUser(userId);
    emitChange();
    return { success: true, data: merged };
  }

  const res = await updateUserProfile(userId, updates);
  if (getUserGeneration(userId) !== startGen) {
    return { success: false, error: 'Session cleared' };
  }
  if (res.success) {
    const merged = res.data ?? buildMergedProfile(userId, updates, prev);

    profilesByUser.set(userId, merged);
    saveCachedUserProfile(merged);
    updateSnapshotForUser(userId);
    emitChange();
    return { success: true, data: merged };
  }

  return res;
}

export async function updateUserAvatar(
  userId: string,
  imageInput: string | UploadImageInput,
  previousUrl?: string | null
): Promise<{ success: boolean; url?: string; error?: any }> {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  const startGen = getUserGeneration(userId);

  if (isDevBypassProfileId(userId)) {
    const sourceUri = typeof imageInput === 'string' ? imageInput : imageInput.uri;
    const preReadBuffer = typeof imageInput === 'string' ? undefined : imageInput.arrayBuffer;
    if (!sourceUri && !preReadBuffer) {
      return { success: false, error: 'Image file URI is required in dev mode.' };
    }
    const localUri = await saveDevBypassAvatarFile(
      sourceUri || '',
      previousUrl,
      preReadBuffer
    );
    if (getUserGeneration(userId) !== startGen) {
      deleteDevBypassAvatarFile(localUri);
      return { success: false, error: 'Session cleared' };
    }
    const saveRes = await saveUserProfile(userId, { avatar_url: localUri });
    if (!saveRes.success) {
      return { success: false, error: saveRes.error };
    }
    return { success: true, url: localUri };
  }

  const uploadRes = await uploadProfileAvatar(imageInput, userId);
  if (getUserGeneration(userId) !== startGen) {
    return { success: false, error: 'Session cleared' };
  }
  if (!uploadRes.success || !uploadRes.url) {
    return uploadRes;
  }

  const saveRes = await saveUserProfile(userId, { avatar_url: uploadRes.url });
  if (!saveRes.success) {
    return { success: false, error: saveRes.error };
  }

  if (previousUrl && previousUrl !== uploadRes.url) {
    void deleteProfileAvatar(previousUrl, userId);
  }

  return { success: true, url: uploadRes.url };
}

export async function removeUserAvatar(
  userId: string,
  previousUrl?: string | null
): Promise<{ success: boolean; error?: any }> {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  const saveRes = await saveUserProfile(userId, { avatar_url: null });
  if (!saveRes.success) {
    return { success: false, error: saveRes.error };
  }

  if (isDevBypassProfileId(userId)) {
    deleteDevBypassAvatarFile(previousUrl);
  } else if (previousUrl) {
    void deleteProfileAvatar(previousUrl, userId);
  }

  return { success: true };
}

export function clearUserProfileSession(userId?: string | null): void {
  const targets = [userId, DEV_BYPASS_USER_ID].filter(
    (id): id is string => typeof id === 'string' && id.length > 0
  );

  for (const id of targets) {
    bumpUserGeneration(id);
    const existing = profilesByUser.get(id) ?? getCachedUserProfile(id);
    if (isDevBypassProfileId(id) && existing?.avatar_url) {
      deleteDevBypassAvatarFile(existing.avatar_url);
    }
    profilesByUser.delete(id);
    loadingByUser.delete(id);
    fetchedOnceByUser.delete(id);
    inflightFetches.delete(id);
    snapshotCache.delete(id);
    clearCachedUserProfile(id);
  }

  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * React hook subscribing to the user's cached & live Supabase `profiles` record.
 * Hydrates synchronously from disk on Frame 1 and refreshes silently if stale.
 */
export function useUserProfile(userId?: string | null): UserProfileSnapshot {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => getUserProfileSnapshot(userId),
    () => EMPTY_SNAPSHOT
  );

  useEffect(() => {
    if (!userId) return;
    if (!fetchedOnceByUser.has(userId) && !inflightFetches.has(userId)) {
      void refreshUserProfile(userId);
    }
  }, [userId]);

  return snapshot;
}
