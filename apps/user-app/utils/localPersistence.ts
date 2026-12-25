import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as LegacyFileSystem from 'expo-file-system/legacy';
import type { ChatMessage, Conversation, Profile, SavedCollectionWithItems } from '@repo/api';
import type { ThemePreference } from '@real-estate/theme';
import type { ChatThemeId } from '../components/chat/chatThemes';
import type { DisplayCurrency } from './currency';

const AUTH_SESSION_FILE = 'supabase-auth-session.json';
const CHAT_PREFS_FILE = 'concierge-chat-prefs.json';
const APP_PREFS_FILE = 'app-ui-prefs.json';
const USER_PROFILE_CACHE_FILE = 'user-profile-cache.json';
const DEV_BYPASS_PHONE_PROFILES_FILE = 'dev_bypass_phone_profiles.json';
const SAVED_COLLECTIONS_FILE = 'saved-collections.json';
const SAVED_PROPERTIES_FILE = 'saved-properties.json';
const SAVED_SEARCHES_FILE = 'saved-searches.json';
const RECENTLY_VIEWED_FILE = 'recently-viewed-properties.json';
const MAX_RECENTLY_VIEWED = 12;
const CHAT_CACHE_DIR = 'chat-cache';
const CHAT_LRU_FILE = 'chat-cache/lru-order.json';
const MAX_PERSISTED_INBOX_CONVS = 40;
const MAX_PERSISTED_THREADS = 30;
const MAX_PERSISTED_MESSAGES_PER_THREAD = 30;

const memoryCache = new Map<string, Record<string, unknown>>();
const syncReadFailedFiles = new Set<string>();
const threadMessagesMemCache = new Map<
  string,
  { messages: ChatMessage[]; hasMore: boolean }
>();
const flushTimers = new Map<string, ReturnType<typeof setTimeout>>();

function safeKey(raw: string): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getDocFile(relativePath: string): File {
  const parts = relativePath.split('/').filter(Boolean);
  return new File(Paths.document, ...parts);
}

function getLegacyDocPath(fileName: string): string | null {
  return LegacyFileSystem.documentDirectory
    ? `${LegacyFileSystem.documentDirectory}${fileName}`
    : null;
}

function webStorageKey(fileName: string): string {
  return `agy_userapp_${safeKey(fileName)}`;
}

function readJsonStore(fileName: string): Record<string, unknown> {
  const cached = memoryCache.get(fileName);
  if (cached && !syncReadFailedFiles.has(fileName)) {
    return cached;
  }

  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        raw = window.localStorage.getItem(webStorageKey(fileName));
      }
    } else {
      const file = getDocFile(fileName);
      if (file.exists) {
        if (typeof file.textSync === 'function') {
          raw = file.textSync();
        } else {
          syncReadFailedFiles.add(fileName);
          if (cached) return cached;
          const empty: Record<string, unknown> = {};
          memoryCache.set(fileName, empty);
          return empty;
        }
      }
    }

    syncReadFailedFiles.delete(fileName);
    if (!raw || !raw.trim()) {
      if (cached) return cached;
      const empty: Record<string, unknown> = {};
      memoryCache.set(fileName, empty);
      return empty;
    }
    const parsed = JSON.parse(raw);
    const normalized =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    memoryCache.set(fileName, normalized);
    return normalized;
  } catch {
    syncReadFailedFiles.add(fileName);
    if (cached) return cached;
    const empty: Record<string, unknown> = {};
    memoryCache.set(fileName, empty);
    return empty;
  }
}

function writeJsonStore(fileName: string, data: Record<string, unknown>): void {
  if (fileName === AUTH_SESSION_FILE) {
    authSessionMutationSeq += 1;
  }
  memoryCache.set(fileName, data);
  syncReadFailedFiles.delete(fileName);
  const serialized = JSON.stringify(data);
  if (Platform.OS === 'web') {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
        window.localStorage.setItem(webStorageKey(fileName), serialized);
      }
    } catch {
      // Ignore web storage write failures
    }
    return;
  }

  let wroteSync = false;
  try {
    const file = getDocFile(fileName);
    if (!file.exists) {
      try {
        file.create({ intermediates: true, overwrite: true });
      } catch {
        // Ignore if file was created concurrently
      }
    }
    if (typeof file.writeSync === 'function') {
      file.writeSync(serialized);
      wroteSync = true;
    }
  } catch {
    wroteSync = false;
  }

  if (!wroteSync) {
    void (async () => {
      try {
        const file = getDocFile(fileName);
        if (!file.exists) {
          try {
            file.create({ intermediates: true, overwrite: true });
          } catch {
            // Ignore concurrent creation
          }
        }
        await file.write(serialized);
        return;
      } catch {
        // Fall through to legacy FileSystem API
      }

      try {
        const legacyPath = getLegacyDocPath(fileName);
        if (legacyPath) {
          await LegacyFileSystem.writeAsStringAsync(legacyPath, serialized);
          return;
        }
      } catch (err) {
        if (typeof __DEV__ !== 'undefined' && __DEV__) {
          console.warn(`[localPersistence] Failed to persist ${fileName}:`, err);
        }
        return;
      }

      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.warn(`[localPersistence] No writable persistence path for ${fileName}`);
      }
    })();
  }
}

let authSessionHydrationPromise: Promise<void> | null = null;
let authSessionMutationSeq = 0;

/**
 * Fallback async hydration for `AUTH_SESSION_FILE` in case synchronous
 * `File.textSync()` fails or is unavailable on the current native runtime.
 */
export function hydrateAuthSessionStoreAsync(): Promise<void> {
  if (Platform.OS === 'web') {
    return Promise.resolve();
  }
  const existing = memoryCache.get(AUTH_SESSION_FILE);
  if (existing && Object.keys(existing).length > 0 && !syncReadFailedFiles.has(AUTH_SESSION_FILE)) {
    return Promise.resolve();
  }
  if (authSessionHydrationPromise) {
    return authSessionHydrationPromise;
  }

  const startSeq = authSessionMutationSeq;
  authSessionHydrationPromise = (async () => {
    let raw: string | null = null;
    try {
      const file = getDocFile(AUTH_SESSION_FILE);
      if (file.exists) {
        raw = await file.text();
      }
    } catch {
      raw = null;
    }

    if (!raw) {
      try {
        const legacyPath = getLegacyDocPath(AUTH_SESSION_FILE);
        if (legacyPath) {
          raw = await LegacyFileSystem.readAsStringAsync(legacyPath);
        }
      } catch {
        raw = null;
      }
    }

    // Never overwrite or resurrect keys if a write/logout occurred while reading disk
    if (authSessionMutationSeq !== startSeq) {
      syncReadFailedFiles.delete(AUTH_SESSION_FILE);
      return;
    }

    if (raw && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          memoryCache.set(AUTH_SESSION_FILE, parsed as Record<string, unknown>);
          syncReadFailedFiles.delete(AUTH_SESSION_FILE);
        }
      } catch {
        // Ignore malformed JSON snapshot
      }
    } else {
      syncReadFailedFiles.delete(AUTH_SESSION_FILE);
    }
  })().finally(() => {
    authSessionHydrationPromise = null;
  });

  return authSessionHydrationPromise;
}

function scheduleAsyncJsonWrite(
  fileName: string,
  payload: unknown,
  delayMs = 280
): void {
  const existingTimer = flushTimers.get(fileName);
  if (existingTimer) {
    clearTimeout(existingTimer);
  }
  const timer = setTimeout(() => {
    flushTimers.delete(fileName);
    void (async () => {
      try {
        const file = getDocFile(fileName);
        if (!file.exists) {
          file.create({ intermediates: true, overwrite: true });
        }
        await file.write(JSON.stringify(payload));
      } catch {
        // Non-fatal background persistence error
      }
    })();
  }, delayMs);
  flushTimers.set(fileName, timer);
}

/**
 * Synchronous, Expo Go–compatible persistent storage adapter for Supabase Auth sessions.
 */
export const expoAuthStorageAdapter = {
  getItem: (key: string): string | null => {
    const store = readJsonStore(AUTH_SESSION_FILE);
    const val = store[key];
    return typeof val === 'string' ? val : null;
  },
  setItem: (key: string, value: string): void => {
    const store = { ...readJsonStore(AUTH_SESSION_FILE), [key]: value };
    writeJsonStore(AUTH_SESSION_FILE, store);
  },
  removeItem: (key: string): void => {
    const next = { ...readJsonStore(AUTH_SESSION_FILE) };
    delete next[key];
    writeJsonStore(AUTH_SESSION_FILE, next);
  },
};

export interface ChatReportRecord {
  conversationId: string;
  reportedUserId?: string;
  reason: string;
  note?: string;
  createdAt: string;
}

interface ConciergeChatPrefs {
  themeId?: ChatThemeId;
  hiddenThreadIds?: string[];
  blockedUserIds?: string[];
  reports?: ChatReportRecord[];
}

function readChatPrefs(): ConciergeChatPrefs {
  return readJsonStore(CHAT_PREFS_FILE) as ConciergeChatPrefs;
}

function writeChatPrefs(next: ConciergeChatPrefs): void {
  writeJsonStore(CHAT_PREFS_FILE, next as Record<string, unknown>);
}

const VALID_THEMES: readonly ChatThemeId[] = ['atelier', 'obsidian', 'terracotta', 'sage'];

export function getChatThemePreference(): ChatThemeId {
  const saved = readChatPrefs().themeId;
  if (saved && VALID_THEMES.includes(saved)) {
    return saved;
  }
  return 'atelier';
}

export function setChatThemePreference(themeId: ChatThemeId): void {
  const prefs = readChatPrefs();
  writeChatPrefs({ ...prefs, themeId });
}

export function getHiddenThreadIds(): string[] {
  const list = readChatPrefs().hiddenThreadIds;
  return Array.isArray(list) ? list : [];
}

export function hideThreadId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.hiddenThreadIds) ? prefs.hiddenThreadIds : [];
  if (current.includes(id)) return;
  writeChatPrefs({ ...prefs, hiddenThreadIds: [...current, id] });
}

export function unhideThreadId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.hiddenThreadIds) ? prefs.hiddenThreadIds : [];
  writeChatPrefs({ ...prefs, hiddenThreadIds: current.filter((item) => item !== id) });
}

export function getBlockedUserIds(): string[] {
  const list = readChatPrefs().blockedUserIds;
  return Array.isArray(list) ? list : [];
}

export function blockUserId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.blockedUserIds) ? prefs.blockedUserIds : [];
  if (current.includes(id)) return;
  writeChatPrefs({ ...prefs, blockedUserIds: [...current, id] });
}

export function unblockUserId(id: string): void {
  if (!id) return;
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.blockedUserIds) ? prefs.blockedUserIds : [];
  writeChatPrefs({ ...prefs, blockedUserIds: current.filter((item) => item !== id) });
}

export function recordChatReport(report: ChatReportRecord): void {
  const prefs = readChatPrefs();
  const current = Array.isArray(prefs.reports) ? prefs.reports : [];
  writeChatPrefs({
    ...prefs,
    reports: [report, ...current].slice(0, 50),
  });
}

// ---------------------------------------------------------------------------
// Split, Non-Blocking Per-Thread Chat Persistence (zero monolithic JSON stall)
// ---------------------------------------------------------------------------

export interface PersistedInboxPayload {
  conversations: Conversation[];
  unreadCounts: Record<string, number>;
}

function inboxFileName(userId: string): string {
  return `${CHAT_CACHE_DIR}/inbox-${safeKey(userId)}.json`;
}

function threadFileName(threadId: string): string {
  return `${CHAT_CACHE_DIR}/thread-${safeKey(threadId)}.json`;
}

export function getPersistedInboxSnapshot(userId?: string | null): PersistedInboxPayload | null {
  if (!userId) return null;
  const store = readJsonStore(inboxFileName(userId));
  const convs = Array.isArray(store.conversations)
    ? (store.conversations as Conversation[])
    : [];
  const unreadCounts =
    store.unreadCounts && typeof store.unreadCounts === 'object'
      ? (store.unreadCounts as Record<string, number>)
      : {};
  if (convs.length === 0) return null;
  return { conversations: convs, unreadCounts };
}

export function savePersistedInboxSnapshot(
  userId: string,
  conversations: Conversation[],
  unreadCounts: Record<string, number>
): void {
  if (!userId) return;
  const payload: PersistedInboxPayload = {
    conversations: conversations.slice(0, MAX_PERSISTED_INBOX_CONVS),
    unreadCounts,
  };
  memoryCache.set(inboxFileName(userId), payload as unknown as Record<string, unknown>);
  scheduleAsyncJsonWrite(inboxFileName(userId), payload, 300);
}

export function getPersistedThreadMessagesSync(
  threadId?: string | null
): { messages: ChatMessage[]; hasMore: boolean } | null {
  if (!threadId) return null;
  const key = String(threadId);
  const cached = threadMessagesMemCache.get(key);
  if (cached) return cached;

  try {
    const file = getDocFile(threadFileName(key));
    if (!file.exists) return null;
    const raw = file.textSync();
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw) as { messages?: ChatMessage[]; hasMore?: boolean };
    if (!Array.isArray(parsed?.messages)) return null;
    const result = { messages: parsed.messages, hasMore: Boolean(parsed.hasMore) };
    threadMessagesMemCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

export async function readPersistedThreadMessagesAsync(
  threadId: string
): Promise<{ messages: ChatMessage[]; hasMore: boolean } | null> {
  if (!threadId) return null;
  const key = String(threadId);
  const cached = threadMessagesMemCache.get(key);
  if (cached) return cached;

  try {
    const file = getDocFile(threadFileName(key));
    if (!file.exists) return null;
    const raw = await file.text();
    if (!raw || !raw.trim()) return null;
    const parsed = JSON.parse(raw) as { messages?: ChatMessage[]; hasMore?: boolean };
    if (!Array.isArray(parsed?.messages)) return null;
    const result = { messages: parsed.messages, hasMore: Boolean(parsed.hasMore) };
    threadMessagesMemCache.set(key, result);
    return result;
  } catch {
    return null;
  }
}

export function savePersistedThreadMessages(
  threadId: string,
  messages: ChatMessage[],
  hasMore = false
): void {
  if (!threadId || !Array.isArray(messages)) return;
  const key = String(threadId);
  const tail = messages
    .filter((m) => !m.id.startsWith('temp_') && !m.id.startsWith('temp-'))
    .slice(-MAX_PERSISTED_MESSAGES_PER_THREAD);

  const payload = { messages: tail, hasMore };
  threadMessagesMemCache.set(key, payload);
  scheduleAsyncJsonWrite(threadFileName(key), payload, 320);

  // Track LRU disk eviction cleanly
  const lruStore = readJsonStore(CHAT_LRU_FILE);
  const order = (Array.isArray(lruStore.order) ? (lruStore.order as string[]) : []).filter(
    (id) => id !== key
  );
  order.push(key);
  while (order.length > MAX_PERSISTED_THREADS) {
    const evicted = order.shift();
    if (evicted) {
      threadMessagesMemCache.delete(evicted);
      try {
        const evictedFile = getDocFile(threadFileName(evicted));
        if (evictedFile.exists) {
          evictedFile.delete();
        }
      } catch {
        // ignore delete failure
      }
    }
  }
  const nextLru = { order };
  memoryCache.set(CHAT_LRU_FILE, nextLru);
  scheduleAsyncJsonWrite(CHAT_LRU_FILE, nextLru, 500);
}

// ---------------------------------------------------------------------------
// App UI Theme Preference & Recently Viewed Property Snapshot Store
// ---------------------------------------------------------------------------

const VALID_THEME_PREFS: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function getAppThemePreference(): ThemePreference {
  const store = readJsonStore(APP_PREFS_FILE);
  const saved = store.themePreference;
  if (typeof saved === 'string' && VALID_THEME_PREFS.includes(saved as ThemePreference)) {
    return saved as ThemePreference;
  }
  return 'light';
}

export function setAppThemePreference(themePreference: ThemePreference): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, themePreference });
}

export interface RecentlyViewedProperty {
  id: string;
  title: string;
  price: number;
  list_type: 'SALE' | 'RENT' | string;
  prop_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  area_sqft?: number;
  address?: string;
  city?: string;
  imageUrl?: string;
  viewedAt: number;
}

const recentlyViewedListeners = new Set<() => void>();

function emitRecentlyViewedChanged(): void {
  recentlyViewedListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function subscribeRecentlyViewedChanges(listener: () => void): () => void {
  recentlyViewedListeners.add(listener);
  return () => {
    recentlyViewedListeners.delete(listener);
  };
}

export function getRecentlyViewedProperties(): RecentlyViewedProperty[] {
  const store = readJsonStore(RECENTLY_VIEWED_FILE);
  return Array.isArray(store.items) ? (store.items as RecentlyViewedProperty[]) : [];
}

export function recordRecentlyViewedProperty(
  item: Omit<RecentlyViewedProperty, 'viewedAt'>
): RecentlyViewedProperty[] {
  if (!item?.id) return getRecentlyViewedProperties();
  const current = getRecentlyViewedProperties();
  const entry: RecentlyViewedProperty = {
    ...item,
    viewedAt: Date.now(),
  };
  const next = [entry, ...current.filter((p) => p.id !== item.id)].slice(0, MAX_RECENTLY_VIEWED);
  const payload = { items: next };
  memoryCache.set(RECENTLY_VIEWED_FILE, payload as unknown as Record<string, unknown>);
  scheduleAsyncJsonWrite(RECENTLY_VIEWED_FILE, payload, 200);
  emitRecentlyViewedChanged();
  return next;
}

export function clearRecentlyViewedProperties(): void {
  const payload = { items: [] };
  writeJsonStore(RECENTLY_VIEWED_FILE, payload as unknown as Record<string, unknown>);
  emitRecentlyViewedChanged();
}

export function removeRecentlyViewedProperty(propertyId: string): {
  items: RecentlyViewedProperty[];
  previousItems: RecentlyViewedProperty[];
  removed: RecentlyViewedProperty | null;
} {
  const previousItems = getRecentlyViewedProperties();
  if (!propertyId) {
    return { items: previousItems, previousItems, removed: null };
  }
  const targetId = String(propertyId);
  const removed = previousItems.find((p) => String(p.id) === targetId) ?? null;
  if (!removed) {
    return { items: previousItems, previousItems, removed: null };
  }
  const items = previousItems.filter((p) => String(p.id) !== targetId);
  writeJsonStore(RECENTLY_VIEWED_FILE, {
    items,
  } as unknown as Record<string, unknown>);
  emitRecentlyViewedChanged();
  return { items, previousItems, removed };
}

export function restoreRecentlyViewedSnapshot(
  items: RecentlyViewedProperty[]
): RecentlyViewedProperty[] {
  const safeItems = Array.isArray(items) ? items.slice(0, MAX_RECENTLY_VIEWED) : [];
  writeJsonStore(RECENTLY_VIEWED_FILE, {
    items: safeItems,
  } as unknown as Record<string, unknown>);
  emitRecentlyViewedChanged();
  return safeItems;
}

const VALID_CURRENCIES: readonly DisplayCurrency[] = ['INR', 'USD', 'AED'];

export function getAppCurrencyPreference(): DisplayCurrency {
  const store = readJsonStore(APP_PREFS_FILE);
  const saved = store.currencyPreference;
  if (typeof saved === 'string' && VALID_CURRENCIES.includes(saved as DisplayCurrency)) {
    return saved as DisplayCurrency;
  }
  return 'INR';
}

export function setAppCurrencyPreference(currencyPreference: DisplayCurrency): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, currencyPreference });
}

export type PreferredCityFilter =
  | 'all'
  | 'mumbai'
  | 'bangalore'
  | 'delhi'
  | 'goa'
  | 'ranchi';

const VALID_CITIES: readonly PreferredCityFilter[] = [
  'all',
  'mumbai',
  'bangalore',
  'delhi',
  'goa',
  'ranchi',
];

export function getAppCityPreference(): PreferredCityFilter {
  const store = readJsonStore(APP_PREFS_FILE);
  const saved = store.preferredCity;
  if (typeof saved === 'string' && VALID_CITIES.includes(saved as PreferredCityFilter)) {
    return saved as PreferredCityFilter;
  }
  return 'all';
}

export function setAppCityPreference(preferredCity: PreferredCityFilter): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, preferredCity });
}

export interface AppNotificationPrefs {
  pushEnabled: boolean;
  priceAlertsEnabled: boolean;
}

export function getAppHapticsEnabled(): boolean {
  const store = readJsonStore(APP_PREFS_FILE);
  return typeof store.hapticsEnabled === 'boolean' ? store.hapticsEnabled : true;
}

export function setAppHapticsEnabled(hapticsEnabled: boolean): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, hapticsEnabled });
}

export function getHasSeenPanorama360Hint(): boolean {
  const store = readJsonStore(APP_PREFS_FILE);
  return store.hasSeenPanorama360Hint === true;
}

export function setHasSeenPanorama360Hint(seen: boolean): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, hasSeenPanorama360Hint: seen });
}

export function getNotificationPrefs(): AppNotificationPrefs {
  const store = readJsonStore(APP_PREFS_FILE);
  return {
    pushEnabled: typeof store.pushEnabled === 'boolean' ? store.pushEnabled : true,
    priceAlertsEnabled:
      typeof store.priceAlertsEnabled === 'boolean' ? store.priceAlertsEnabled : true,
  };
}

export function setNotificationPrefs(
  next: Partial<AppNotificationPrefs>
): AppNotificationPrefs {
  const store = readJsonStore(APP_PREFS_FILE);
  const current = getNotificationPrefs();
  const merged: AppNotificationPrefs = {
    pushEnabled: next.pushEnabled ?? current.pushEnabled,
    priceAlertsEnabled: next.priceAlertsEnabled ?? current.priceAlertsEnabled,
  };
  writeJsonStore(APP_PREFS_FILE, {
    ...store,
    pushEnabled: merged.pushEnabled,
    priceAlertsEnabled: merged.priceAlertsEnabled,
  });
  return merged;
}

export const DEV_BYPASS_USER_ID = '__dev_bypass_user__';

export function deleteDevBypassAvatarFile(uri?: string | null): void {
  if (!uri || !uri.includes('dev-avatars')) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore local dev avatar cleanup failure
  }
}

export async function saveDevBypassAvatarFile(
  sourceUri: string,
  previousUri?: string | null,
  preReadBuffer?: ArrayBuffer
): Promise<string> {
  const buffer = preReadBuffer ?? (await new File(sourceUri).arrayBuffer());
  const targetFile = new File(
    Paths.document,
    'dev-avatars',
    `avatar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`
  );
  targetFile.create({ intermediates: true, overwrite: true });
  targetFile.writeSync(new Uint8Array(buffer));

  if (previousUri && previousUri !== targetFile.uri) {
    deleteDevBypassAvatarFile(previousUri);
  }
  return targetFile.uri;
}

export function getCachedUserProfile(userId?: string | null): Profile | null {
  if (!userId) return null;
  const store = readJsonStore(USER_PROFILE_CACHE_FILE);
  const entry = store[safeKey(userId)];
  if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
    return entry as Profile;
  }
  return null;
}

export function saveCachedUserProfile(profile: Profile | null): void {
  if (!profile?.id) return;
  const store = readJsonStore(USER_PROFILE_CACHE_FILE);
  writeJsonStore(USER_PROFILE_CACHE_FILE, {
    ...store,
    [safeKey(profile.id)]: profile,
  });
}

export function getRememberedBypassProfileByPhone(
  e164?: string | null
): { full_name: string; phone_number: string } | null {
  const normalized = typeof e164 === 'string' ? e164.trim() : '';
  if (!normalized) return null;
  const store = readJsonStore(DEV_BYPASS_PHONE_PROFILES_FILE);
  const entry = store[normalized] as
    | { full_name?: unknown; phone_number?: unknown }
    | undefined;
  const fullName =
    typeof entry?.full_name === 'string' ? entry.full_name.trim() : '';
  if (!fullName) return null;
  return {
    full_name: fullName,
    phone_number:
      typeof entry?.phone_number === 'string' && entry.phone_number.trim()
        ? entry.phone_number.trim()
        : normalized,
  };
}

export function rememberBypassProfileByPhone(
  e164?: string | null,
  fullName?: string | null
): void {
  const normalized = typeof e164 === 'string' ? e164.trim() : '';
  const trimmedName = typeof fullName === 'string' ? fullName.trim() : '';
  if (!normalized || !trimmedName) return;
  const store = readJsonStore(DEV_BYPASS_PHONE_PROFILES_FILE);
  writeJsonStore(DEV_BYPASS_PHONE_PROFILES_FILE, {
    ...store,
    [normalized]: {
      full_name: trimmedName,
      phone_number: normalized,
    },
  });
}

export function clearCachedUserProfile(userId?: string | null): void {
  if (!userId) return;
  const store = readJsonStore(USER_PROFILE_CACHE_FILE);
  if (userId === DEV_BYPASS_USER_ID) {
    const existing = store[safeKey(userId)] as Profile | undefined;
    if (existing?.avatar_url) {
      deleteDevBypassAvatarFile(existing.avatar_url);
    }
  }
  const next = { ...store };
  delete next[safeKey(userId)];
  writeJsonStore(USER_PROFILE_CACHE_FILE, next);
}

export function clearUserLocalCaches(userId?: string | null): void {
  clearRecentlyViewedProperties();

  const lruStore = readJsonStore(CHAT_LRU_FILE);
  const order = Array.isArray(lruStore.order) ? (lruStore.order as string[]) : [];
  for (const threadId of order) {
    threadMessagesMemCache.delete(threadId);
    try {
      const f = getDocFile(threadFileName(threadId));
      if (f.exists) f.delete();
    } catch {
      // ignore cleanup failure
    }
  }
  writeJsonStore(CHAT_LRU_FILE, { order: [] });

  if (userId) {
    try {
      const inboxKey = inboxFileName(userId);
      memoryCache.delete(inboxKey);
      const inboxFile = getDocFile(inboxKey);
      if (inboxFile.exists) inboxFile.delete();
    } catch {
      // ignore cleanup failure
    }
  }
}

export function getSavedSearchesViewedAt(): number {
  const store = readJsonStore(APP_PREFS_FILE);
  return typeof store.savedSearchesViewedAt === 'number'
    ? store.savedSearchesViewedAt
    : 0;
}

export function setSavedSearchesViewedAt(timestampMs: number = Date.now()): void {
  const store = readJsonStore(APP_PREFS_FILE);
  writeJsonStore(APP_PREFS_FILE, { ...store, savedSearchesViewedAt: timestampMs });
}

function collectionsScopeKey(userId?: string | null): string {
  return userId ? `user_${safeKey(userId)}` : 'guest';
}

export function getLocalCollectionsSnapshot(
  userId?: string | null
): SavedCollectionWithItems[] {
  const store = readJsonStore(SAVED_COLLECTIONS_FILE);
  const raw = store[collectionsScopeKey(userId)];
  return Array.isArray(raw) ? (raw as SavedCollectionWithItems[]) : [];
}

export function saveLocalCollectionsSnapshot(
  collections: SavedCollectionWithItems[],
  userId?: string | null
): void {
  const store = readJsonStore(SAVED_COLLECTIONS_FILE);
  writeJsonStore(SAVED_COLLECTIONS_FILE, {
    ...store,
    [collectionsScopeKey(userId)]: collections,
  });
}

export interface PersistedSavedProperty {
  id: string;
  title: string;
  price: number;
  prop_type?: string;
  list_type?: string;
  bedrooms?: number;
  bathrooms?: number;
  area_sqft?: number;
  address?: string;
  city?: string;
  property_media?: { url: string }[];
  statusBadge?: {
    type: 'price_drop' | 'new' | 'contract';
    label: string;
    sublabel?: string;
  };
  [key: string]: any;
}

export function getLocalSavedPropertiesSnapshot(
  userId?: string | null
): PersistedSavedProperty[] {
  const store = readJsonStore(SAVED_PROPERTIES_FILE);
  const raw = store[collectionsScopeKey(userId)];
  return Array.isArray(raw) ? (raw as PersistedSavedProperty[]) : [];
}

export function saveLocalSavedPropertiesSnapshot(
  items: PersistedSavedProperty[],
  userId?: string | null
): void {
  const store = readJsonStore(SAVED_PROPERTIES_FILE);
  writeJsonStore(SAVED_PROPERTIES_FILE, {
    ...store,
    [collectionsScopeKey(userId)]: items,
  });
}

export function hasSeededSavedDemo(userId?: string | null): boolean {
  const store = readJsonStore(APP_PREFS_FILE);
  const seededMap = store.seededSavedDemo as Record<string, unknown> | undefined;
  return Boolean(seededMap?.[collectionsScopeKey(userId)]);
}

export function markSeededSavedDemo(userId?: string | null): void {
  const store = readJsonStore(APP_PREFS_FILE);
  const seededMap =
    store.seededSavedDemo && typeof store.seededSavedDemo === 'object'
      ? (store.seededSavedDemo as Record<string, unknown>)
      : {};
  writeJsonStore(APP_PREFS_FILE, {
    ...store,
    seededSavedDemo: {
      ...seededMap,
      [collectionsScopeKey(userId)]: true,
    },
  });
}

export function getLastUsedCollectionId(userId?: string | null): string | null {
  const store = readJsonStore(APP_PREFS_FILE);
  const map = store.lastUsedCollectionByScope as Record<string, unknown> | undefined;
  const val = map?.[collectionsScopeKey(userId)];
  return typeof val === 'string' && val.trim().length > 0 ? val : null;
}

export function setLastUsedCollectionId(
  collectionId: string | null,
  userId?: string | null
): void {
  const store = readJsonStore(APP_PREFS_FILE);
  const map =
    store.lastUsedCollectionByScope && typeof store.lastUsedCollectionByScope === 'object'
      ? (store.lastUsedCollectionByScope as Record<string, unknown>)
      : {};
  const nextMap = { ...map };
  const key = collectionsScopeKey(userId);
  if (collectionId) {
    nextMap[key] = collectionId;
  } else {
    delete nextMap[key];
  }
  writeJsonStore(APP_PREFS_FILE, {
    ...store,
    lastUsedCollectionByScope: nextMap,
  });
}

export function getCollectionCoverMap(
  userId?: string | null
): Record<string, string> {
  const store = readJsonStore(APP_PREFS_FILE);
  const byScope = store.collectionCoverByScope as Record<string, unknown> | undefined;
  const scoped = byScope?.[collectionsScopeKey(userId)];
  if (!scoped || typeof scoped !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(scoped as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim().length > 0) {
      result[k] = v;
    }
  }
  return result;
}

export function setCollectionCoverPreference(
  collectionId: string,
  propertyId: string | null,
  userId?: string | null
): void {
  if (!collectionId) return;
  const store = readJsonStore(APP_PREFS_FILE);
  const byScope =
    store.collectionCoverByScope && typeof store.collectionCoverByScope === 'object'
      ? (store.collectionCoverByScope as Record<string, Record<string, string>>)
      : {};
  const key = collectionsScopeKey(userId);
  const nextScope = { ...(byScope[key] || {}) };
  if (propertyId && String(propertyId).trim().length > 0) {
    nextScope[collectionId] = String(propertyId);
  } else {
    delete nextScope[collectionId];
  }
  writeJsonStore(APP_PREFS_FILE, {
    ...store,
    collectionCoverByScope: {
      ...byScope,
      [key]: nextScope,
    },
  });
}

export function getPersistedSavedSearches<T>(): T[] | null {
  const store = readJsonStore(SAVED_SEARCHES_FILE);
  if (Array.isArray(store.items)) {
    return store.items as T[];
  }
  return null;
}

export function setPersistedSavedSearches(items: unknown[]): void {
  const payload = {
    items: Array.isArray(items) ? items : [],
    updatedAt: Date.now(),
  };
  memoryCache.set(SAVED_SEARCHES_FILE, payload);
  if (Platform.OS === 'web') {
    writeJsonStore(SAVED_SEARCHES_FILE, payload);
    return;
  }
  scheduleAsyncJsonWrite(SAVED_SEARCHES_FILE, payload);
}
