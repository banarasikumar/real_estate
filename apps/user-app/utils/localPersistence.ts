import { File, Paths } from 'expo-file-system';
import type { ChatMessage, Conversation, Profile, SavedCollectionWithItems } from '@repo/api';
import type { ThemePreference } from '@real-estate/theme';
import type { ChatThemeId } from '../components/chat/chatThemes';
import type { DisplayCurrency } from './currency';

const AUTH_SESSION_FILE = 'supabase-auth-session.json';
const CHAT_PREFS_FILE = 'concierge-chat-prefs.json';
const APP_PREFS_FILE = 'app-ui-prefs.json';
const USER_PROFILE_CACHE_FILE = 'user-profile-cache.json';
const SAVED_COLLECTIONS_FILE = 'saved-collections.json';
const RECENTLY_VIEWED_FILE = 'recently-viewed-properties.json';
const MAX_RECENTLY_VIEWED = 12;
const CHAT_CACHE_DIR = 'chat-cache';
const CHAT_LRU_FILE = 'chat-cache/lru-order.json';
const MAX_PERSISTED_INBOX_CONVS = 40;
const MAX_PERSISTED_THREADS = 30;
const MAX_PERSISTED_MESSAGES_PER_THREAD = 30;

const memoryCache = new Map<string, Record<string, unknown>>();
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

function readJsonStore(fileName: string): Record<string, unknown> {
  const cached = memoryCache.get(fileName);
  if (cached) {
    return cached;
  }

  try {
    const file = getDocFile(fileName);
    if (!file.exists) {
      const empty: Record<string, unknown> = {};
      memoryCache.set(fileName, empty);
      return empty;
    }
    const raw = file.textSync();
    if (!raw || !raw.trim()) {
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
    const empty: Record<string, unknown> = {};
    memoryCache.set(fileName, empty);
    return empty;
  }
}

function writeJsonStore(fileName: string, data: Record<string, unknown>): void {
  memoryCache.set(fileName, data);
  try {
    const file = getDocFile(fileName);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.writeSync(JSON.stringify(data));
  } catch {
    // Graceful fallback to in-memory cache if filesystem write fails
  }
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
  return next;
}

export function clearRecentlyViewedProperties(): void {
  const payload = { items: [] };
  writeJsonStore(RECENTLY_VIEWED_FILE, payload as unknown as Record<string, unknown>);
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
