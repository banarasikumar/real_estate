import { useEffect, useSyncExternalStore } from 'react';
import {
  createSavedCollection as apiCreateSavedCollection,
  deleteSavedCollection as apiDeleteSavedCollection,
  getUserCollectionsWithItems,
  renameSavedCollection as apiRenameSavedCollection,
  setPropertyCollections as apiSetPropertyCollections,
  type SavedCollectionWithItems,
} from '@repo/api';
import {
  getLocalCollectionsSnapshot,
  saveLocalCollectionsSnapshot,
} from '../utils/localPersistence';

const collectionsByScope = new Map<string, SavedCollectionWithItems[]>();
const fetchedScope = new Set<string>();
const inflightByScope = new Map<string, Promise<SavedCollectionWithItems[]>>();
const listeners = new Set<() => void>();
const EMPTY_COLLECTIONS: SavedCollectionWithItems[] = [];

function scopeKey(userId?: string | null): string {
  return userId ? `user:${userId}` : 'guest';
}

function emit(): void {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

function ensureHydrated(userId?: string | null): SavedCollectionWithItems[] {
  const key = scopeKey(userId);
  const existing = collectionsByScope.get(key);
  if (existing) return existing;

  const local = getLocalCollectionsSnapshot(userId);
  const normalized = local.length > 0 ? local : EMPTY_COLLECTIONS;
  collectionsByScope.set(key, normalized);
  return normalized;
}

function commitCollections(
  userId: string | null | undefined,
  next: SavedCollectionWithItems[]
): void {
  const key = scopeKey(userId);
  collectionsByScope.set(key, next);
  saveLocalCollectionsSnapshot(next, userId);
  emit();
}

export async function refreshSavedCollections(
  userId?: string | null,
  force = false
): Promise<SavedCollectionWithItems[]> {
  const local = ensureHydrated(userId);
  if (!userId) return local;

  const key = scopeKey(userId);
  if (!force && inflightByScope.has(key)) {
    return inflightByScope.get(key)!;
  }

  const promise = (async () => {
    try {
      const res = await getUserCollectionsWithItems(userId);
      fetchedScope.add(key);
      if (!res.tableUnavailable && !res.error) {
        // Merge any local-only collections created offline/before migration
        const remoteIds = new Set(res.collections.map((c) => c.id));
        const localOnly = ensureHydrated(userId).filter(
          (c) => c.id.startsWith('local_col_') && !remoteIds.has(c.id)
        );
        const merged = [...res.collections, ...localOnly];
        commitCollections(userId, merged);
        return merged;
      }
      return ensureHydrated(userId);
    } finally {
      inflightByScope.delete(key);
    }
  })();

  inflightByScope.set(key, promise);
  return promise;
}

export async function createCollection(
  userId: string | null | undefined,
  name: string,
  accentColor?: string | null
): Promise<SavedCollectionWithItems | null> {
  const trimmed = (name || '').trim();
  if (!trimmed) return null;

  const optimistic: SavedCollectionWithItems = {
    id: `local_col_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId ?? null,
    name: trimmed,
    accent_color: accentColor ?? null,
    property_ids: [],
    created_at: new Date().toISOString(),
  };

  const current = ensureHydrated(userId);
  commitCollections(userId, [optimistic, ...current]);

  if (userId) {
    const res = await apiCreateSavedCollection(userId, trimmed, accentColor);
    if (res.success && res.data) {
      const latest = ensureHydrated(userId);
      const replaced = latest.map((col) =>
        col.id === optimistic.id
          ? { ...res.data!, property_ids: col.property_ids }
          : col
      );
      commitCollections(userId, replaced);
      return replaced.find((c) => c.id === res.data!.id) ?? res.data;
    }
  }

  return optimistic;
}

export async function renameCollection(
  userId: string | null | undefined,
  collectionId: string,
  name: string
): Promise<void> {
  const trimmed = (name || '').trim();
  if (!collectionId || !trimmed) return;

  const current = ensureHydrated(userId);
  const next = current.map((col) =>
    col.id === collectionId
      ? { ...col, name: trimmed, updated_at: new Date().toISOString() }
      : col
  );
  commitCollections(userId, next);

  if (userId && !collectionId.startsWith('local_col_')) {
    await apiRenameSavedCollection(collectionId, userId, trimmed);
  }
}

export async function deleteCollection(
  userId: string | null | undefined,
  collectionId: string
): Promise<void> {
  if (!collectionId) return;

  const current = ensureHydrated(userId);
  commitCollections(
    userId,
    current.filter((col) => col.id !== collectionId)
  );

  if (userId && !collectionId.startsWith('local_col_')) {
    await apiDeleteSavedCollection(collectionId, userId);
  }
}

export async function setCollectionsForProperty(
  userId: string | null | undefined,
  propertyId: string,
  targetCollectionIds: string[]
): Promise<void> {
  if (!propertyId) return;
  const pid = String(propertyId);
  const targetSet = new Set(targetCollectionIds);

  const current = ensureHydrated(userId);
  const next = current.map((col) => {
    const hasProp = col.property_ids.includes(pid);
    const shouldHave = targetSet.has(col.id);
    if (hasProp === shouldHave) return col;
    return {
      ...col,
      property_ids: shouldHave
        ? [...col.property_ids, pid]
        : col.property_ids.filter((id) => id !== pid),
    };
  });
  commitCollections(userId, next);

  if (userId) {
    await apiSetPropertyCollections(userId, pid, targetCollectionIds);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSavedCollections(
  userId?: string | null
): SavedCollectionWithItems[] {
  const collections = useSyncExternalStore(
    subscribe,
    () => ensureHydrated(userId),
    () => EMPTY_COLLECTIONS
  );

  useEffect(() => {
    if (!userId) return;
    const key = scopeKey(userId);
    if (!fetchedScope.has(key) && !inflightByScope.has(key)) {
      void refreshSavedCollections(userId);
    }
  }, [userId]);

  return collections;
}
