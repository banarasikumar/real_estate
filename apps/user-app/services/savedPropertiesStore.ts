import { useEffect, useSyncExternalStore } from 'react';
import { getPropertiesAvailabilityByIds, getSavedPropertyEntries } from '@repo/api';
import { ALL_DEMO_PROPERTIES } from '../data/mockProperties';
import { getPropertyPreview } from './propertyPreviewCache';
import {
  getHydratedCollections,
  isUuid,
  resolveTargetCollection,
  restorePropertyToCollections,
  subscribeSavedCollectionsChanges,
  syncRemoteFavoritesIntoCollection,
  toggleCollectionMembership,
} from './savedCollectionsStore';
import {
  getLocalSavedPropertiesSnapshot,
  saveLocalSavedPropertiesSnapshot,
  type PersistedSavedProperty,
} from '../utils/localPersistence';

export const INITIAL_LUXURY_SAVED_HOMES: PersistedSavedProperty[] = [
  {
    id: 'mum-2',
    title: 'Lodha Park · 3 BHK Horizon Suite',
    price: 32000000,
    prop_type: 'APARTMENT',
    list_type: 'SALE',
    bedrooms: 3,
    bathrooms: 3,
    area_sqft: 1850,
    address: 'Lodha Park, Worli, Mumbai',
    city: 'Mumbai',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900&q=85' },
    ],
    statusBadge: {
      type: 'price_drop',
      label: 'Price Reduced',
      sublabel: '-₹15 L',
    },
  },
  {
    id: 'blr-1',
    title: 'Prestige Golfshire Designer Villa',
    price: 48000000,
    prop_type: 'VILLA',
    list_type: 'SALE',
    bedrooms: 4,
    bathrooms: 5,
    area_sqft: 4500,
    address: 'Nandi Hills Road, Devanahalli, Bangalore',
    city: 'Bangalore',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900&q=85' },
    ],
    statusBadge: {
      type: 'new',
      label: 'New to Market',
    },
  },
  {
    id: 'goa-1',
    title: 'Assagao Heritage Sanctuary Villa',
    price: 150000,
    prop_type: 'VILLA',
    list_type: 'RENT',
    bedrooms: 4,
    bathrooms: 4,
    area_sqft: 3800,
    address: 'Badem Road, Assagao, North Goa',
    city: 'Goa',
    property_media: [
      { url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&q=85' },
    ],
    statusBadge: {
      type: 'contract',
      label: 'Under Contract',
    },
  },
];

export interface SavedPropertiesSnapshot {
  items: PersistedSavedProperty[];
  idSet: Set<string>;
  unavailableIdSet: Set<string>;
}

export type CollectionPromptEvent =
  | {
      kind: 'toast';
      propertyId: string;
      propertyTitle?: string;
      thumbnailUrl?: string;
      propertyData?: PersistedSavedProperty | null;
      collectionId: string;
      collectionName: string;
      userId?: string | null;
    }
  | {
      kind: 'sheet';
      mode: 'quick' | 'multi';
      propertyId: string;
      propertyTitle?: string;
      propertyData?: PersistedSavedProperty | null;
      userId?: string | null;
    }
  | {
      kind: 'action-toast';
      title: string;
      subtitle?: string;
      thumbnailUrl?: string;
      actionLabel?: string;
      onAction?: () => void | Promise<void>;
    };

const EMPTY_SNAPSHOT: SavedPropertiesSnapshot = {
  items: [],
  idSet: new Set<string>(),
  unavailableIdSet: new Set<string>(),
};

const metadataByScope = new Map<string, Map<string, PersistedSavedProperty>>();
const unavailableIdsByScope = new Map<string, Set<string>>();
const snapshotByScope = new Map<string, SavedPropertiesSnapshot>();
const fetchedScope = new Set<string>();
const inflightByScope = new Map<string, Promise<SavedPropertiesSnapshot>>();
const listeners = new Set<() => void>();
const promptListeners = new Set<(event: CollectionPromptEvent) => void>();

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

export function subscribeCollectionPrompt(
  listener: (event: CollectionPromptEvent) => void
): () => void {
  promptListeners.add(listener);
  return () => {
    promptListeners.delete(listener);
  };
}

function emitCollectionPrompt(event: CollectionPromptEvent): void {
  promptListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // ignore subscriber errors
    }
  });
}

export function emitSavedToCollectionToast(params: {
  userId?: string | null;
  propertyOrId: string | Record<string, any>;
  collectionId: string;
  collectionName: string;
}): void {
  const normalized = normalizeToPersistedProperty(params.propertyOrId, params.userId);
  if (!normalized) return;
  emitCollectionPrompt({
    kind: 'toast',
    propertyId: normalized.id,
    propertyTitle: normalized.title,
    thumbnailUrl: normalized.property_media?.[0]?.url,
    propertyData: normalized,
    collectionId: params.collectionId,
    collectionName: params.collectionName,
    userId: params.userId,
  });
}

export function emitSavedActionToast(params: {
  title: string;
  subtitle?: string;
  thumbnailUrl?: string;
  actionLabel?: string;
  onAction?: () => void | Promise<void>;
}): void {
  emitCollectionPrompt({
    kind: 'action-toast',
    title: params.title,
    subtitle: params.subtitle,
    thumbnailUrl: params.thumbnailUrl,
    actionLabel: params.actionLabel,
    onAction: params.onAction,
  });
}

export function openCollectionSheetForProperty(
  userId: string | null | undefined,
  propertyOrId: string | Record<string, any>,
  mode: 'quick' | 'multi' = 'quick'
): void {
  const normalized = normalizeToPersistedProperty(propertyOrId, userId);
  if (!normalized) return;
  upsertMetadata(userId, normalized);
  emitCollectionPrompt({
    kind: 'sheet',
    mode,
    propertyId: normalized.id,
    propertyTitle: normalized.title,
    propertyData: normalized,
    userId,
  });
}

function getMetadataMap(userId?: string | null): Map<string, PersistedSavedProperty> {
  const key = scopeKey(userId);
  let map = metadataByScope.get(key);
  if (map) return map;

  map = new Map<string, PersistedSavedProperty>();
  for (const seed of INITIAL_LUXURY_SAVED_HOMES) {
    map.set(seed.id, seed);
  }
  const stored = getLocalSavedPropertiesSnapshot(userId);
  for (const item of stored) {
    if (item?.id) {
      map.set(String(item.id), { ...item, id: String(item.id) });
    }
  }
  metadataByScope.set(key, map);
  return map;
}

function upsertMetadata(
  userId: string | null | undefined,
  item: PersistedSavedProperty
): void {
  const map = getMetadataMap(userId);
  const existing = map.get(item.id);
  const merged: PersistedSavedProperty = existing
    ? {
        ...existing,
        ...item,
        property_media:
          item.property_media && item.property_media.length > 0
            ? item.property_media
            : existing.property_media,
      }
    : item;
  map.set(item.id, merged);
}

export function normalizeToPersistedProperty(
  input: string | Record<string, any>,
  userId?: string | null
): PersistedSavedProperty | null {
  const map = userId !== undefined ? getMetadataMap(userId) : null;

  if (typeof input === 'string') {
    const pid = input.trim();
    if (!pid) return null;
    const cached = map?.get(pid);
    const preview = getPropertyPreview(pid);
    const demo = ALL_DEMO_PROPERTIES.find((p) => String(p.id) === pid);
    const matched: any = preview || cached || demo;
    if (matched) {
      return normalizeToPersistedProperty(matched, userId);
    }
    return {
      id: pid,
      title: 'Saved Residence',
      price: 0,
      list_type: 'SALE',
    };
  }

  const pid = String(input?.id || input?.property_id || '').trim();
  if (!pid) return null;

  const cached = map?.get(pid);
  const fallbackDemo = ALL_DEMO_PROPERTIES.find((p) => String(p.id) === pid);
  const rawMedia =
    Array.isArray(input?.property_media) && input.property_media.length > 0
      ? input.property_media
      : input?.imageUrl
        ? [{ url: String(input.imageUrl) }]
        : Array.isArray(input?.photos) && input.photos.length > 0
          ? input.photos.map((url: string) => ({ url }))
          : cached?.property_media && cached.property_media.length > 0
            ? cached.property_media
            : fallbackDemo?.property_media || [];

  return {
    ...(fallbackDemo || {}),
    ...(cached || {}),
    ...input,
    id: pid,
    title: String(input?.title || cached?.title || fallbackDemo?.title || 'Luxury Residence'),
    price: Number(
      input?.price ??
        input?.salePrice ??
        input?.rentPrice ??
        cached?.price ??
        fallbackDemo?.price ??
        0
    ),
    prop_type: input?.prop_type || cached?.prop_type || fallbackDemo?.prop_type,
    list_type: input?.list_type || cached?.list_type || fallbackDemo?.list_type || 'SALE',
    bedrooms: input?.bedrooms ?? cached?.bedrooms ?? fallbackDemo?.bedrooms,
    bathrooms: input?.bathrooms ?? cached?.bathrooms ?? fallbackDemo?.bathrooms,
    area_sqft: input?.area_sqft ?? cached?.area_sqft ?? fallbackDemo?.area_sqft,
    address: input?.address ?? cached?.address ?? fallbackDemo?.address,
    city: input?.city ?? cached?.city ?? fallbackDemo?.city,
    property_media: rawMedia,
    status: input?.status ?? cached?.status ?? (fallbackDemo as any)?.status,
    deleted_at: input?.deleted_at ?? cached?.deleted_at ?? null,
    isUnavailable:
      typeof input?.isUnavailable === 'boolean'
        ? input.isUnavailable
        : cached?.isUnavailable,
  };
}

function isLocallyUnavailable(item?: PersistedSavedProperty | null): boolean {
  if (!item) return false;
  if (item.isUnavailable) return true;
  if (item.deleted_at) return true;
  if (item.status && item.status !== 'PUBLISHED') return true;
  return false;
}

function rebuildSnapshotFromCollections(
  userId?: string | null,
  notify = false
): SavedPropertiesSnapshot {
  const key = scopeKey(userId);
  const collections = getHydratedCollections(userId);
  const metaMap = getMetadataMap(userId);
  const remoteUnavailable = unavailableIdsByScope.get(key);

  const orderedIds: string[] = [];
  const idSet = new Set<string>();
  const unavailableIdSet = new Set<string>();

  for (const col of collections) {
    for (const rawId of col.property_ids) {
      const pid = String(rawId || '').trim();
      if (!pid || idSet.has(pid)) continue;
      idSet.add(pid);
      orderedIds.push(pid);
    }
  }

  const items: PersistedSavedProperty[] = orderedIds.map((pid) => {
    const found = metaMap.get(pid);
    const resolved = found ?? normalizeToPersistedProperty(pid, userId)!;
    if (!found) {
      metaMap.set(pid, resolved);
    }
    if (remoteUnavailable?.has(pid) || isLocallyUnavailable(resolved)) {
      unavailableIdSet.add(pid);
    }
    return resolved;
  });

  const prevSnap = snapshotByScope.get(key);
  const prevUnavailable = prevSnap?.unavailableIdSet;
  const unavailableUnchanged =
    prevUnavailable &&
    prevUnavailable.size === unavailableIdSet.size &&
    Array.from(unavailableIdSet).every((id) => prevUnavailable.has(id));

  const unchanged =
    prevSnap &&
    unavailableUnchanged &&
    prevSnap.items.length === items.length &&
    prevSnap.items.every(
      (item, idx) =>
        item.id === items[idx].id &&
        item.title === items[idx].title &&
        item.price === items[idx].price
    );

  if (unchanged && prevSnap) {
    return prevSnap;
  }

  const snap: SavedPropertiesSnapshot =
    items.length > 0 || unavailableIdSet.size > 0
      ? { items, idSet, unavailableIdSet }
      : EMPTY_SNAPSHOT;
  snapshotByScope.set(key, snap);
  saveLocalSavedPropertiesSnapshot(items, userId);

  if (notify) {
    emit();
  }
  return snap;
}

// Keep savedPropertiesStore strictly in sync with savedCollectionsStore
const activeScopesForSync = new Set<string | null | undefined>();
subscribeSavedCollectionsChanges(() => {
  activeScopesForSync.forEach((uid) => {
    rebuildSnapshotFromCollections(uid, true);
  });
});

function ensureHydrated(userId?: string | null): SavedPropertiesSnapshot {
  activeScopesForSync.add(userId);
  const key = scopeKey(userId);
  const existing = snapshotByScope.get(key);
  if (existing) return existing;
  return rebuildSnapshotFromCollections(userId, false);
}

export async function refreshSavedProperties(
  userId?: string | null,
  force = false
): Promise<SavedPropertiesSnapshot> {
  const local = ensureHydrated(userId);
  if (!isUuid(userId)) return local;

  const key = scopeKey(userId);
  if (!force && inflightByScope.has(key)) {
    return inflightByScope.get(key)!;
  }

  const promise = (async () => {
    try {
      const entriesRes = await getSavedPropertyEntries(userId);
      fetchedScope.add(key);

      const remoteIds: string[] = [];
      const nextUnavailable = new Set<string>(
        unavailableIdsByScope.get(key) || []
      );

      if (!entriesRes.error) {
        for (const entry of entriesRes.entries) {
          remoteIds.push(entry.propertyId);
          const raw = entry.property;
          const inactive =
            !raw ||
            Boolean(raw.deleted_at) ||
            (raw.status && raw.status !== 'PUBLISHED');
          if (inactive) {
            nextUnavailable.add(entry.propertyId);
          } else {
            nextUnavailable.delete(entry.propertyId);
            const normalized = normalizeToPersistedProperty(
              { ...raw, isUnavailable: false },
              userId
            );
            if (normalized) {
              upsertMetadata(userId, normalized);
            }
          }
        }
        syncRemoteFavoritesIntoCollection(userId, remoteIds);
      }

      const hydratedCols = getHydratedCollections(userId);
      const collectionUuids = Array.from(
        new Set(
          hydratedCols
            .flatMap((c) => c.property_ids)
            .map((id) => String(id || '').trim())
            .filter((id) => isUuid(id))
        )
      );

      if (collectionUuids.length > 0) {
        const availRes = await getPropertiesAvailabilityByIds(collectionUuids);
        if (!availRes.error) {
          for (const [id, raw] of Object.entries(availRes.availableById)) {
            nextUnavailable.delete(id);
            const normalized = normalizeToPersistedProperty(
              { ...raw, isUnavailable: false },
              userId
            );
            if (normalized) {
              upsertMetadata(userId, normalized);
            }
          }
          for (const unavailId of availRes.unavailableIds) {
            nextUnavailable.add(unavailId);
          }
        }
      }

      unavailableIdsByScope.set(key, nextUnavailable);
      return rebuildSnapshotFromCollections(userId, true);
    } catch (err) {
      console.warn('[savedPropertiesStore] refresh failed:', err);
      return ensureHydrated(userId);
    } finally {
      inflightByScope.delete(key);
    }
  })();

  inflightByScope.set(key, promise);
  return promise;
}

export function cacheSavedPropertyMetadata(
  userId: string | null | undefined,
  propertyOrId: string | Record<string, any>
): PersistedSavedProperty | null {
  const normalized = normalizeToPersistedProperty(propertyOrId, userId);
  if (!normalized) return null;
  upsertMetadata(userId, normalized);
  return normalized;
}

/**
 * Primary Heart (♥) tap behavior (YouTube-inspired):
 * - If NOT saved in any collection: adds to the most recently used collection (defaulting to
 *   Favorites) and triggers the bottom toast (`[Thumb] Saved to <Collection> · Change`).
 * - If ALREADY saved in >=1 collection: opens the "Save to..." sheet in Quick-Toggle mode.
 */
export async function handleHeartTap(
  userId: string | null | undefined,
  propertyOrId: string | Record<string, any>
): Promise<void> {
  const normalized = cacheSavedPropertyMetadata(userId, propertyOrId);
  if (!normalized) return;

  const snap = ensureHydrated(userId);
  if (snap.idSet.has(normalized.id)) {
    openCollectionSheetForProperty(userId, normalized, 'quick');
    return;
  }

  const target = resolveTargetCollection(userId);
  await toggleCollectionMembership(userId, target.id, normalized.id);
  rebuildSnapshotFromCollections(userId, true);

  emitSavedToCollectionToast({
    userId,
    propertyOrId: normalized,
    collectionId: target.id,
    collectionName: target.name,
  });
}

/**
 * Long-press Heart (♥) opens the "Save to..." sheet directly in Multi-Select mode.
 */
export function handleHeartLongPress(
  userId: string | null | undefined,
  propertyOrId: string | Record<string, any>
): void {
  openCollectionSheetForProperty(userId, propertyOrId, 'multi');
}

export async function restoreRemovedHome(
  userId: string | null | undefined,
  property: PersistedSavedProperty,
  previousCollectionIds: string[]
): Promise<void> {
  upsertMetadata(userId, property);
  if (previousCollectionIds.length > 0) {
    await restorePropertyToCollections(userId, property.id, previousCollectionIds);
  }
  rebuildSnapshotFromCollections(userId, true);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSavedProperties(userId?: string | null): SavedPropertiesSnapshot {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => ensureHydrated(userId),
    () => EMPTY_SNAPSHOT
  );

  useEffect(() => {
    if (!isUuid(userId)) return;
    const key = scopeKey(userId);
    if (!fetchedScope.has(key) && !inflightByScope.has(key)) {
      void refreshSavedProperties(userId);
    }
  }, [userId]);

  return snapshot;
}
