import { useEffect, useSyncExternalStore } from 'react';
import {
  createSavedCollection as apiCreateSavedCollection,
  deleteSavedCollection as apiDeleteSavedCollection,
  getUserCollectionsWithItems,
  renameSavedCollection as apiRenameSavedCollection,
  setPropertyCollections as apiSetPropertyCollections,
  toggleSavedProperty,
  type SavedCollectionWithItems,
} from '@repo/api';
import {
  getCollectionCoverMap,
  getLastUsedCollectionId,
  getLocalCollectionsSnapshot,
  getLocalSavedPropertiesSnapshot,
  hasSeededSavedDemo,
  markSeededSavedDemo,
  saveLocalCollectionsSnapshot,
  setCollectionCoverPreference,
  setLastUsedCollectionId,
} from '../utils/localPersistence';

export const BUILTIN_FAVORITES_ID = 'builtin_favorites';
export const BUILTIN_TOUR_LATER_ID = 'builtin_tour_later';

const INITIAL_FAVORITE_IDS = ['mum-2', 'blr-1', 'goa-1'];
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value.trim()));
}

export function isSystemCollectionId(collectionId?: string | null): boolean {
  return collectionId === BUILTIN_FAVORITES_ID || collectionId === BUILTIN_TOUR_LATER_ID;
}

export interface AppSavedCollection extends SavedCollectionWithItems {
  isSystem?: boolean;
  systemKind?: 'favorites' | 'tour_later';
  cover_property_id?: string | null;
}

const collectionsByScope = new Map<string, AppSavedCollection[]>();
const fetchedScope = new Set<string>();
const inflightByScope = new Map<string, Promise<AppSavedCollection[]>>();
const listeners = new Set<() => void>();
const EMPTY_COLLECTIONS: AppSavedCollection[] = [];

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

export function subscribeSavedCollectionsChanges(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function buildSystemCollections(
  existing: AppSavedCollection[],
  userId?: string | null,
  seedFavoritesIds: string[] = []
): AppSavedCollection[] {
  const existingFav = existing.find((c) => c.id === BUILTIN_FAVORITES_ID);
  const existingTour = existing.find((c) => c.id === BUILTIN_TOUR_LATER_ID);
  const coverMap = getCollectionCoverMap(userId);

  const favIds = existingFav?.property_ids
    ? Array.from(new Set(existingFav.property_ids.map(String)))
    : seedFavoritesIds;

  const tourIds = existingTour?.property_ids
    ? Array.from(new Set(existingTour.property_ids.map(String)))
    : [];

  const favoritesCol: AppSavedCollection = {
    id: BUILTIN_FAVORITES_ID,
    user_id: userId ?? null,
    name: 'Favorites',
    accent_color: null,
    property_ids: favIds,
    created_at: existingFav?.created_at || '1970-01-01T00:00:00.000Z',
    isSystem: true,
    systemKind: 'favorites',
    cover_property_id: coverMap[BUILTIN_FAVORITES_ID] ?? existingFav?.cover_property_id ?? null,
  };

  const tourLaterCol: AppSavedCollection = {
    id: BUILTIN_TOUR_LATER_ID,
    user_id: userId ?? null,
    name: 'Tour Later',
    accent_color: null,
    property_ids: tourIds,
    created_at: existingTour?.created_at || '1970-01-01T00:00:01.000Z',
    isSystem: true,
    systemKind: 'tour_later',
    cover_property_id: coverMap[BUILTIN_TOUR_LATER_ID] ?? existingTour?.cover_property_id ?? null,
  };

  const customCols = existing
    .filter((c) => !isSystemCollectionId(c.id))
    .map((c) => ({
      ...c,
      property_ids: Array.from(new Set((c.property_ids || []).map(String))),
      isSystem: false,
      cover_property_id: coverMap[c.id] ?? c.cover_property_id ?? null,
    }));

  return [favoritesCol, tourLaterCol, ...customCols];
}

export function getHydratedCollections(userId?: string | null): AppSavedCollection[] {
  const key = scopeKey(userId);
  const existing = collectionsByScope.get(key);
  if (existing) return existing;

  const local = getLocalCollectionsSnapshot(userId) as AppSavedCollection[];
  const hasStoredBuiltins = local.some((c) => isSystemCollectionId(c.id));

  let initialFavSeed: string[] = [];
  if (!hasStoredBuiltins) {
    const legacySaved = getLocalSavedPropertiesSnapshot(userId);
    if (legacySaved.length > 0) {
      initialFavSeed = legacySaved.map((item) => String(item.id));
    } else if (!isUuid(userId) && !hasSeededSavedDemo(userId)) {
      initialFavSeed = [...INITIAL_FAVORITE_IDS];
      markSeededSavedDemo(userId);
    }
  }

  const normalized = buildSystemCollections(local, userId, initialFavSeed);
  collectionsByScope.set(key, normalized);
  if (!hasStoredBuiltins) {
    saveLocalCollectionsSnapshot(normalized, userId);
  }
  return normalized;
}

function commitCollections(
  userId: string | null | undefined,
  next: AppSavedCollection[]
): AppSavedCollection[] {
  const key = scopeKey(userId);
  const normalized = buildSystemCollections(next, userId);
  collectionsByScope.set(key, normalized);
  saveLocalCollectionsSnapshot(normalized, userId);
  emit();
  return normalized;
}

export function resolveTargetCollection(
  userId?: string | null
): { id: string; name: string } {
  const cols = getHydratedCollections(userId);
  const lastId = getLastUsedCollectionId(userId);
  if (lastId) {
    const match = cols.find((c) => c.id === lastId);
    if (match) {
      return { id: match.id, name: match.name };
    }
  }
  return { id: BUILTIN_FAVORITES_ID, name: 'Favorites' };
}

export function syncRemoteFavoritesIntoCollection(
  userId: string | null | undefined,
  remoteFavoriteIds: string[]
): void {
  if (!isUuid(userId)) return;
  const current = getHydratedCollections(userId);
  const favCol = current.find((c) => c.id === BUILTIN_FAVORITES_ID);
  const existingLocalDemoIds = (favCol?.property_ids || []).filter((id) => !isUuid(id));
  const mergedFavIds = Array.from(new Set([...remoteFavoriteIds, ...existingLocalDemoIds]));

  const currentFavIds = favCol?.property_ids || [];
  const unchanged =
    mergedFavIds.length === currentFavIds.length &&
    mergedFavIds.every((id, idx) => currentFavIds[idx] === id);
  if (unchanged) return;

  const next = current.map((col) =>
    col.id === BUILTIN_FAVORITES_ID ? { ...col, property_ids: mergedFavIds } : col
  );
  commitCollections(userId, next);
}

export async function refreshSavedCollections(
  userId?: string | null,
  force = false
): Promise<AppSavedCollection[]> {
  const local = getHydratedCollections(userId);
  if (!isUuid(userId)) return local;

  const key = scopeKey(userId);
  if (!force && inflightByScope.has(key)) {
    return inflightByScope.get(key)!;
  }

  const promise = (async () => {
    try {
      const res = await getUserCollectionsWithItems(userId);
      fetchedScope.add(key);
      if (!res.tableUnavailable && !res.error) {
        const current = getHydratedCollections(userId);
        const systemCols = current.filter((c) => isSystemCollectionId(c.id));
        const remoteIds = new Set(res.collections.map((c) => c.id));
        const localOnlyCustom = current.filter(
          (c) => !isSystemCollectionId(c.id) && c.id.startsWith('local_col_') && !remoteIds.has(c.id)
        );
        const merged = [...systemCols, ...res.collections, ...localOnlyCustom];
        return commitCollections(userId, merged);
      }
      return getHydratedCollections(userId);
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
): Promise<AppSavedCollection | null> {
  const trimmed = (name || '').trim();
  if (!trimmed) return null;

  const optimistic: AppSavedCollection = {
    id: `local_col_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId ?? null,
    name: trimmed,
    accent_color: accentColor ?? null,
    property_ids: [],
    created_at: new Date().toISOString(),
    isSystem: false,
  };

  const current = getHydratedCollections(userId);
  const systemCols = current.filter((c) => isSystemCollectionId(c.id));
  const customCols = current.filter((c) => !isSystemCollectionId(c.id));
  commitCollections(userId, [...systemCols, optimistic, ...customCols]);

  if (isUuid(userId)) {
    const res = await apiCreateSavedCollection(userId, trimmed, accentColor);
    if (res.success && res.data) {
      const latest = getHydratedCollections(userId);
      const replaced = latest.map((col) =>
        col.id === optimistic.id
          ? {
              ...res.data!,
              property_ids: col.property_ids,
              isSystem: false,
              cover_property_id: col.cover_property_id ?? null,
            }
          : col
      );
      if (optimistic.cover_property_id) {
        setCollectionCoverPreference(optimistic.id, null, userId);
        setCollectionCoverPreference(res.data.id, optimistic.cover_property_id, userId);
      }
      commitCollections(userId, replaced);
      const synced = replaced.find((c) => c.id === res.data!.id) ?? res.data;
      if (getLastUsedCollectionId(userId) === optimistic.id) {
        setLastUsedCollectionId(synced.id, userId);
      }
      if (synced.property_ids.length > 0) {
        for (const pid of synced.property_ids) {
          const targetCustomIds = replaced
            .filter((c) => !isSystemCollectionId(c.id) && c.property_ids.includes(pid))
            .map((c) => c.id);
          void apiSetPropertyCollections(userId, pid, targetCustomIds);
        }
      }
      return synced;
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
  if (!collectionId || !trimmed || isSystemCollectionId(collectionId)) return;

  const current = getHydratedCollections(userId);
  const next = current.map((col) =>
    col.id === collectionId
      ? { ...col, name: trimmed, updated_at: new Date().toISOString() }
      : col
  );
  commitCollections(userId, next);

  if (isUuid(userId) && !collectionId.startsWith('local_col_')) {
    await apiRenameSavedCollection(collectionId, userId, trimmed);
  }
}

export async function deleteCollection(
  userId: string | null | undefined,
  collectionId: string
): Promise<void> {
  if (!collectionId || isSystemCollectionId(collectionId)) return;

  const current = getHydratedCollections(userId);
  setCollectionCoverPreference(collectionId, null, userId);
  commitCollections(
    userId,
    current.filter((col) => col.id !== collectionId)
  );
  if (getLastUsedCollectionId(userId) === collectionId) {
    setLastUsedCollectionId(BUILTIN_FAVORITES_ID, userId);
  }

  if (isUuid(userId) && !collectionId.startsWith('local_col_')) {
    await apiDeleteSavedCollection(collectionId, userId);
  }
}

export function setCollectionCover(
  userId: string | null | undefined,
  collectionId: string,
  propertyId: string | null
): void {
  if (!collectionId) return;
  setCollectionCoverPreference(collectionId, propertyId, userId);
  const current = getHydratedCollections(userId);
  const next = current.map((col) =>
    col.id === collectionId
      ? { ...col, cover_property_id: propertyId }
      : col
  );
  commitCollections(userId, next);
}

export function getCollectionsForProperty(
  userId: string | null | undefined,
  propertyId: string
): string[] {
  if (!propertyId) return [];
  const pid = String(propertyId);
  return getHydratedCollections(userId)
    .filter((col) => col.property_ids.includes(pid))
    .map((col) => col.id);
}

export async function toggleCollectionMembership(
  userId: string | null | undefined,
  collectionId: string,
  propertyId: string
): Promise<{
  added: boolean;
  collectionName: string;
  remainingCollectionCount: number;
}> {
  const pid = String(propertyId || '').trim();
  if (!pid || !collectionId) {
    return { added: false, collectionName: 'Favorites', remainingCollectionCount: 0 };
  }

  const current = getHydratedCollections(userId);
  const targetCol = current.find((c) => c.id === collectionId);
  if (!targetCol) {
    return { added: false, collectionName: 'Favorites', remainingCollectionCount: 0 };
  }

  const wasInTarget = targetCol.property_ids.includes(pid);
  const added = !wasInTarget;
  markSeededSavedDemo(userId);

  const next = current.map((col) => {
    if (col.id !== collectionId) return col;
    return {
      ...col,
      property_ids: added
        ? [pid, ...col.property_ids.filter((id) => id !== pid)]
        : col.property_ids.filter((id) => id !== pid),
    };
  });

  const committed = commitCollections(userId, next);
  if (added) {
    setLastUsedCollectionId(collectionId, userId);
  }

  const remainingCollectionCount = committed.filter((c) => c.property_ids.includes(pid)).length;

  if (isUuid(userId) && isUuid(pid)) {
    if (collectionId === BUILTIN_FAVORITES_ID) {
      await toggleSavedProperty(userId, pid).catch((err) =>
        console.warn('[savedCollectionsStore] toggleSavedProperty error:', err)
      );
    } else if (!isSystemCollectionId(collectionId)) {
      const targetCustomIds = committed
        .filter((c) => !isSystemCollectionId(c.id) && c.property_ids.includes(pid))
        .map((c) => c.id);
      await apiSetPropertyCollections(userId, pid, targetCustomIds);
    }
  }

  return {
    added,
    collectionName: targetCol.name,
    remainingCollectionCount,
  };
}

export async function setCollectionsForProperty(
  userId: string | null | undefined,
  propertyId: string,
  targetCollectionIds: string[]
): Promise<void> {
  if (!propertyId) return;
  const pid = String(propertyId);
  const targetSet = new Set(targetCollectionIds);
  markSeededSavedDemo(userId);

  const current = getHydratedCollections(userId);
  const prevFav = current.find((c) => c.id === BUILTIN_FAVORITES_ID)?.property_ids.includes(pid) ?? false;
  const nextFav = targetSet.has(BUILTIN_FAVORITES_ID);

  let newestAddedId: string | null = null;
  const next = current.map((col) => {
    const hasProp = col.property_ids.includes(pid);
    const shouldHave = targetSet.has(col.id);
    if (hasProp === shouldHave) return col;
    if (!hasProp && shouldHave) {
      newestAddedId = col.id;
    }
    return {
      ...col,
      property_ids: shouldHave
        ? [pid, ...col.property_ids.filter((id) => id !== pid)]
        : col.property_ids.filter((id) => id !== pid),
    };
  });
  commitCollections(userId, next);

  if (newestAddedId) {
    setLastUsedCollectionId(newestAddedId, userId);
  }

  if (isUuid(userId)) {
    if (prevFav !== nextFav && isUuid(pid)) {
      await toggleSavedProperty(userId, pid).catch((err) =>
        console.warn('[savedCollectionsStore] toggleSavedProperty sync error:', err)
      );
    }
    const remoteCustomIds = targetCollectionIds.filter(
      (id) => !isSystemCollectionId(id) && !id.startsWith('local_col_')
    );
    await apiSetPropertyCollections(userId, pid, remoteCustomIds);
  }
}

export async function addPropertyToCollection(
  userId: string | null | undefined,
  collectionId: string,
  propertyId: string
): Promise<{ added: boolean; collectionName: string }> {
  if (!collectionId || !propertyId) {
    return { added: false, collectionName: 'Favorites' };
  }
  const pid = String(propertyId);
  const currentIds = getCollectionsForProperty(userId, pid);
  const col = getHydratedCollections(userId).find((c) => c.id === collectionId);
  if (currentIds.includes(collectionId)) {
    setLastUsedCollectionId(collectionId, userId);
    return { added: false, collectionName: col?.name || 'Favorites' };
  }
  const res = await toggleCollectionMembership(userId, collectionId, pid);
  return { added: res.added, collectionName: res.collectionName };
}

export async function removePropertyFromAllCollections(
  userId: string | null | undefined,
  propertyId: string
): Promise<string[]> {
  if (!propertyId) return [];
  const pid = String(propertyId);
  const previousIds = getCollectionsForProperty(userId, pid);
  if (previousIds.length === 0) return [];
  await setCollectionsForProperty(userId, pid, []);
  return previousIds;
}

export async function restorePropertyToCollections(
  userId: string | null | undefined,
  propertyId: string,
  collectionIds: string[]
): Promise<void> {
  if (!propertyId || collectionIds.length === 0) return;
  const existingIds = new Set(getHydratedCollections(userId).map((c) => c.id));
  const validIds = collectionIds.filter((id) => existingIds.has(id));
  if (validIds.length === 0) return;

  const current = getCollectionsForProperty(userId, propertyId);
  const merged = Array.from(new Set([...current, ...validIds]));
  await setCollectionsForProperty(userId, propertyId, merged);
}

export function useSavedCollections(
  userId?: string | null
): AppSavedCollection[] {
  const collections = useSyncExternalStore(
    subscribeSavedCollectionsChanges,
    () => getHydratedCollections(userId),
    () => EMPTY_COLLECTIONS
  );

  useEffect(() => {
    if (!isUuid(userId)) return;
    const key = scopeKey(userId);
    if (!fetchedScope.has(key) && !inflightByScope.has(key)) {
      void refreshSavedCollections(userId);
    }
  }, [userId]);

  return collections;
}
