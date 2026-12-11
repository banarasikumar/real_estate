import { useEffect, useSyncExternalStore } from 'react';
import {
  deleteProfileAvatar,
  getUserProfile,
  updateUserProfile,
  uploadProfileAvatar,
  type Profile,
  type UpdateUserProfileInput,
  type UploadImageInput,
} from '@repo/api';
import {
  getCachedUserProfile,
  saveCachedUserProfile,
} from '../utils/localPersistence';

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
const snapshotCache = new Map<string, UserProfileSnapshot>();
const listeners = new Set<() => void>();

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

  if (!force && inflightFetches.has(userId)) {
    return inflightFetches.get(userId)!;
  }

  if (!profilesByUser.get(userId)) {
    loadingByUser.set(userId, true);
    updateSnapshotForUser(userId);
    emitChange();
  }

  const promise = (async () => {
    try {
      const fetched = await getUserProfile(userId);
      fetchedOnceByUser.add(userId);
      if (fetched) {
        profilesByUser.set(userId, fetched);
        saveCachedUserProfile(fetched);
      }
      return fetched;
    } finally {
      loadingByUser.set(userId, false);
      inflightFetches.delete(userId);
      updateSnapshotForUser(userId);
      emitChange();
    }
  })();

  inflightFetches.set(userId, promise);
  return promise;
}

export async function saveUserProfile(
  userId: string,
  updates: UpdateUserProfileInput
): Promise<{ success: boolean; data?: Profile | null; error?: any }> {
  if (!userId) {
    return { success: false, error: 'User ID is required' };
  }

  const res = await updateUserProfile(userId, updates);
  if (res.success) {
    const prev = profilesByUser.get(userId) ?? getCachedUserProfile(userId);
    const merged: Profile = res.data ?? {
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

  const uploadRes = await uploadProfileAvatar(imageInput, userId);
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

  if (previousUrl) {
    void deleteProfileAvatar(previousUrl, userId);
  }

  return { success: true };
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
