import { supabase } from './client';
import type {
  Conversation,
  ChatMessage,
  ChatAttachment,
  ChatMessageType,
} from './database.types';
import { stripWhatsAppFormatting } from './textFormatting';

export interface SendChatMessageOptions {
  attachments?: ChatAttachment[];
  messageType?: ChatMessageType;
  clientTempId?: string;
}

/**
 * Safely normalizes attachments from a ChatMessage row (handling null/legacy rows).
 */
export const getMessageAttachments = (
  msg: Partial<ChatMessage> | null | undefined
): ChatAttachment[] => {
  if (!msg || !Array.isArray(msg.attachments)) {
    return [];
  }
  return msg.attachments;
};

/**
 * Derives message_type from a list of attachments.
 */
export const deriveMessageType = (attachments: ChatAttachment[]): ChatMessageType => {
  if (!attachments || attachments.length === 0) return 'TEXT';
  const distinct = new Set(attachments.map((a) => a.type));
  if (distinct.size === 1) {
    const only = attachments[0].type;
    if (only === 'IMAGE' || only === 'AUDIO' || only === 'DOCUMENT') {
      return only;
    }
  }
  return 'MIXED';
};

const formatAudioDurationPreview = (durationMs?: number | null): string => {
  if (!durationMs || durationMs <= 0) return '';
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return ` (${mins}:${secs.toString().padStart(2, '0')})`;
};

/**
 * Formats a concise human-readable conversation preview for conversations.last_message.
 */
export const formatMessagePreview = (
  text: string,
  attachments?: ChatAttachment[] | null
): string => {
  const trimmed = stripWhatsAppFormatting(text || '').trim();
  const list = Array.isArray(attachments) ? attachments : [];

  if (list.length === 0) {
    return trimmed.length > 120 ? `${trimmed.slice(0, 117)}...` : trimmed;
  }

  const distinct = new Set(list.map((a) => a.type));
  let prefix: string;

  if (distinct.size === 1) {
    const onlyType = list[0].type;
    if (onlyType === 'IMAGE') {
      prefix = list.length === 1 ? '📷 Photo' : `📷 ${list.length} Photos`;
    } else if (onlyType === 'AUDIO') {
      prefix =
        list.length === 1
          ? `🎤 Voice note${formatAudioDurationPreview(list[0].duration_ms)}`
          : `🎤 ${list.length} Voice notes`;
    } else {
      prefix =
        list.length === 1
          ? `📄 ${list[0].file_name || 'Document'}`
          : `📎 ${list.length} Documents`;
    }
  } else {
    prefix = `📎 ${list.length} Attachments`;
  }

  const combined = trimmed ? `${prefix} • ${trimmed}` : prefix;
  return combined.length > 120 ? `${combined.slice(0, 117)}...` : combined;
};

const sanitizeAttachmentsForDb = (attachments?: ChatAttachment[]): ChatAttachment[] => {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];
  return attachments.map(({ local_preview_uri: _ignored, ...rest }) => rest);
};

/**
 * Formats a duration in milliseconds as m:ss.
 */
export const formatDurationMs = (ms?: number | null): string => {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Downsamples or synthesizes a normalized waveform array (values 0.12..1.0) of fixed bar count.
 */
export const normalizeWaveform = (samples: number[], targetBars = 28): number[] => {
  if (!samples || samples.length === 0) {
    return Array.from({ length: targetBars }, (_, i) => {
      const wave = 0.3 + 0.45 * Math.abs(Math.sin(i * 0.65));
      return Number(wave.toFixed(2));
    });
  }

  const out: number[] = [];
  for (let i = 0; i < targetBars; i++) {
    const start = Math.floor((i * samples.length) / targetBars);
    const end = Math.max(start + 1, Math.floor(((i + 1) * samples.length) / targetBars));
    let sum = 0;
    for (let j = start; j < end && j < samples.length; j++) {
      sum += samples[j];
    }
    const avg = sum / Math.max(1, end - start);
    const clamped = Math.min(1, Math.max(0.12, avg));
    out.push(Number(clamped.toFixed(2)));
  }
  return out;
};

/**
 * Collects all unique storage_path and thumbnail_path strings across messages.
 */
export const collectChatAttachmentPaths = (messages: Partial<ChatMessage>[]): string[] => {
  const paths = new Set<string>();
  for (const msg of messages || []) {
    for (const att of getMessageAttachments(msg)) {
      if (att.storage_path) paths.add(att.storage_path);
      if (att.thumbnail_path) paths.add(att.thumbnail_path);
    }
  }
  return Array.from(paths);
};

/**
 * Formats an Indian Rupee property price cleanly in Cr / L / en-IN format.
 */
export const formatINRPrice = (price: number | string | null | undefined): string => {
  if (price === null || price === undefined || price === '') return 'Price upon request';
  let numeric: number;
  if (typeof price === 'string') {
    if (price.trim().startsWith('₹')) return price;
    numeric = parseFloat(price.replace(/[^0-9.]/g, ''));
    if (Number.isNaN(numeric)) return price;
  } else {
    numeric = price;
  }
  if (!Number.isFinite(numeric) || numeric <= 0) return 'Price upon request';
  if (numeric >= 10000000) {
    const cr = numeric / 10000000;
    return `₹${cr % 1 === 0 ? cr : cr.toFixed(cr < 10 ? 2 : 1)} Cr`;
  }
  if (numeric >= 100000) {
    const lac = numeric / 100000;
    return `₹${lac % 1 === 0 ? lac : lac.toFixed(lac < 10 ? 1 : 0)} L`;
  }
  return `₹${numeric.toLocaleString('en-IN')}`;
};

/**
 * Hydrates missing or stale `last_message` / `last_message_at` previews from the newest
 * real rows in `messages` so inbox cards always display the latest chat snippet.
 */
const hydrateLatestConversationPreviews = async (
  conversations: Conversation[]
): Promise<Conversation[]> => {
  if (!Array.isArray(conversations) || conversations.length === 0) {
    return conversations || [];
  }

  const convIds = conversations.map((c) => c.id).filter(Boolean);
  if (convIds.length === 0) return conversations;

  try {
    const { data: latestRows, error } = await supabase
      .from('messages')
      .select('conversation_id, text, attachments, created_at')
      .in('conversation_id', convIds)
      .order('created_at', { ascending: false })
      .limit(Math.max(60, convIds.length * 6));

    if (error || !Array.isArray(latestRows) || latestRows.length === 0) {
      return conversations;
    }

    const latestByConv = new Map<string, { preview: string; created_at: string }>();
    for (const row of latestRows) {
      const convId = row?.conversation_id;
      if (!convId || latestByConv.has(convId)) continue;
      const preview = formatMessagePreview(
        row.text || '',
        getMessageAttachments(row as Partial<ChatMessage>)
      );
      if (preview) {
        latestByConv.set(convId, {
          preview,
          created_at: row.created_at || '',
        });
      }
    }

    const merged = conversations.map((c) => {
      const latest = latestByConv.get(c.id);
      if (!latest) return c;

      const dbPreview = (c.last_message || '').trim();
      const dbTime = c.last_message_at ? new Date(c.last_message_at).getTime() : 0;
      const msgTime = latest.created_at ? new Date(latest.created_at).getTime() : 0;

      if (
        !dbPreview ||
        dbPreview === 'Inquiry initiated' ||
        (Number.isFinite(msgTime) && msgTime >= dbTime)
      ) {
        return {
          ...c,
          last_message: latest.preview || dbPreview,
          last_message_at: latest.created_at || c.last_message_at,
        };
      }
      return c;
    });

    return merged.sort((a, b) => {
      const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
      const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
      return tb - ta;
    });
  } catch (err) {
    console.warn('Could not hydrate latest conversation previews:', err);
    return conversations;
  }
};

export interface GetConversationMessagesOptions {
  limit?: number;
  before?: string;
}

export interface ConversationMessagesPage {
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface InboxBootstrapResult {
  conversations: Conversation[];
  messagesByConversation: Record<string, ConversationMessagesPage>;
  unreadCounts: Record<string, number>;
}

const CONVERSATION_DETAIL_SELECT = `
  *,
  properties (
    id,
    title,
    address,
    price,
    property_media (url)
  ),
  buyer:profiles!buyer_id (
    id,
    full_name,
    avatar_url,
    phone_number
  ),
  owner:profiles!owner_id (
    id,
    full_name,
    avatar_url,
    phone_number
  )
`;

const normalizeMessageStatus = (m: ChatMessage): ChatMessage => ({
  ...m,
  status: m.status || (m.delivered_at ? 'delivered' : 'sent'),
});

const applyNewestMessagePreviews = (
  conversations: Conversation[],
  messagesByConversation: Record<string, ConversationMessagesPage>
): Conversation[] => {
  const merged = (conversations || []).map((conv) => {
    const page = messagesByConversation[conv.id];
    const list = page?.messages;
    if (!list || list.length === 0) return conv;

    const latest = list[list.length - 1];
    const preview = formatMessagePreview(latest.text || '', getMessageAttachments(latest));
    const dbPreview = (conv.last_message || '').trim();
    const dbTime = conv.last_message_at ? new Date(conv.last_message_at).getTime() : 0;
    const msgTime = latest.created_at ? new Date(latest.created_at).getTime() : 0;

    if (
      !dbPreview ||
      dbPreview === 'Inquiry initiated' ||
      (Number.isFinite(msgTime) && msgTime >= dbTime)
    ) {
      return {
        ...conv,
        last_message: preview || dbPreview,
        last_message_at: latest.created_at || conv.last_message_at,
      };
    }
    return conv;
  });

  return merged.sort((a, b) => {
    const ta = a.last_message_at ? new Date(a.last_message_at).getTime() : 0;
    const tb = b.last_message_at ? new Date(b.last_message_at).getTime() : 0;
    return tb - ta;
  });
};

/**
 * Fetches all active conversation threads for a given user (as buyer or owner).
 * Includes associated property details, counterpart user profile, and live latest message previews.
 */
export const getUserConversations = async (userId: string): Promise<Conversation[]> => {
  if (!userId) return [];

  try {
    const { data, error } = await supabase
      .from('conversations')
      .select(CONVERSATION_DETAIL_SELECT)
      .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`)
      .order('last_message_at', { ascending: false });

    if (error) {
      console.warn('Error fetching detailed conversations, attempting basic fetch:', error.message);
      // Fallback in case of relationship name resolution issues
      const fallback = await supabase
        .from('conversations')
        .select('*, properties(*)')
        .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`)
        .order('last_message_at', { ascending: false });

      return await hydrateLatestConversationPreviews((fallback.data as any[]) || []);
    }

    return await hydrateLatestConversationPreviews((data as any[]) || []);
  } catch (err) {
    console.error('Unexpected error in getUserConversations:', err);
    return [];
  }
};

/**
 * Fetches a single conversation thread by ID with property & participant details.
 */
export const getConversationById = async (
  conversationId: string
): Promise<Conversation | null> => {
  if (!conversationId) return null;

  try {
    const { data, error } = await supabase
      .from('conversations')
      .select(CONVERSATION_DETAIL_SELECT)
      .eq('id', conversationId)
      .maybeSingle();

    if (error) {
      const fallback = await supabase
        .from('conversations')
        .select('*, properties(*)')
        .eq('id', conversationId)
        .maybeSingle();

      if (!fallback.data) return null;
      const hydrated = await hydrateLatestConversationPreviews([fallback.data as any]);
      return hydrated[0] || (fallback.data as any);
    }

    if (!data) return null;
    const hydrated = await hydrateLatestConversationPreviews([data as any]);
    return hydrated[0] || (data as any);
  } catch (err) {
    console.error(`Unexpected error in getConversationById (${conversationId}):`, err);
    return null;
  }
};

/**
 * Loads all user conversations, unread counts, and the latest `msgLimit` chronological
 * messages per conversation in a single Postgres RPC round trip (with batched JS fallback).
 */
export const getInboxBootstrap = async (
  userId: string,
  msgLimit = 30
): Promise<InboxBootstrapResult> => {
  if (!userId) {
    return { conversations: [], messagesByConversation: {}, unreadCounts: {} };
  }

  const boundedLimit = Math.max(1, Math.min(100, msgLimit));

  try {
    const { data, error } = await supabase.rpc('get_inbox_bootstrap', {
      p_msg_limit: boundedLimit,
    });

    if (!error && data && typeof data === 'object') {
      const raw = data as {
        conversations?: Conversation[];
        messages_by_conversation?: Record<
          string,
          { messages?: ChatMessage[]; has_more?: boolean }
        >;
        unread_counts?: Record<string, number>;
      };

      const rawMap = raw.messages_by_conversation || {};
      const messagesByConversation: Record<string, ConversationMessagesPage> = {};

      for (const [convId, entry] of Object.entries(rawMap)) {
        const list = Array.isArray(entry?.messages) ? entry.messages : [];
        const deduped = Array.from(
          new Map(list.map((m) => [m.id, normalizeMessageStatus(m)])).values()
        );
        messagesByConversation[convId] = {
          messages: deduped,
          hasMore: Boolean(entry?.has_more),
        };
      }

      const conversations = applyNewestMessagePreviews(
        Array.isArray(raw.conversations) ? raw.conversations : [],
        messagesByConversation
      );

      return {
        conversations,
        messagesByConversation,
        unreadCounts: raw.unread_counts || {},
      };
    }
  } catch (err) {
    console.warn('get_inbox_bootstrap RPC unavailable, falling back to parallel queries:', err);
  }

  // Parallel client fallback if migration has not been pushed yet
  try {
    const [conversationsRaw, unreadCounts] = await Promise.all([
      getUserConversations(userId),
      getConversationUnreadCounts(userId),
    ]);

    const messagesByConversation: Record<string, ConversationMessagesPage> = {};
    const BATCH_SIZE = 6;
    for (let i = 0; i < conversationsRaw.length; i += BATCH_SIZE) {
      const batch = conversationsRaw.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (conv) => {
          const page = await getConversationMessagesPage(conv.id, { limit: boundedLimit });
          messagesByConversation[conv.id] = {
            messages: page.messages.map(normalizeMessageStatus),
            hasMore: page.hasMore,
          };
        })
      );
    }

    return {
      conversations: applyNewestMessagePreviews(conversationsRaw, messagesByConversation),
      messagesByConversation,
      unreadCounts,
    };
  } catch (fallbackErr) {
    console.error('Unexpected error in getInboxBootstrap fallback:', fallbackErr);
    return { conversations: [], messagesByConversation: {}, unreadCounts: {} };
  }
};

/**
 * Retrieves an existing conversation between a buyer and owner for a property,
 * or creates a new conversation and optionally inserts the initial message.
 */
export const getOrCreateConversation = async (
  propertyId: string,
  buyerId: string,
  ownerId: string,
  initialMessage?: string
): Promise<{ success: boolean; data?: Conversation; error?: any }> => {
  try {
    // 1. Check if conversation already exists
    const { data: existing, error: findError } = await supabase
      .from('conversations')
      .select(`
        *,
        properties (id, title, address, price, property_media(url)),
        buyer:profiles!buyer_id (id, full_name, avatar_url),
        owner:profiles!owner_id (id, full_name, avatar_url)
      `)
      .eq('property_id', propertyId)
      .eq('buyer_id', buyerId)
      .maybeSingle();

    if (existing) {
      if (initialMessage && initialMessage.trim()) {
        await sendChatMessage(existing.id, buyerId, initialMessage.trim());
      }
      return { success: true, data: existing as any };
    }

    // 2. Create new conversation
    const { data: created, error: createError } = await supabase
      .from('conversations')
      .insert([
        {
          property_id: propertyId,
          buyer_id: buyerId,
          owner_id: ownerId,
          last_message: initialMessage ? initialMessage.trim() : 'Inquiry initiated',
          last_message_at: new Date().toISOString(),
        },
      ])
      .select(`
        *,
        properties (id, title, address, price, property_media(url)),
        buyer:profiles!buyer_id (id, full_name, avatar_url),
        owner:profiles!owner_id (id, full_name, avatar_url)
      `)
      .single();

    if (createError) {
      console.error('Error creating conversation:', createError);
      return { success: false, error: createError };
    }

    // 3. Insert initial message if provided
    if (initialMessage && initialMessage.trim() && created?.id) {
      await sendChatMessage(created.id, buyerId, initialMessage.trim());
    }

    return { success: true, data: created as any };
  } catch (err) {
    console.error('Unexpected error in getOrCreateConversation:', err);
    return { success: false, error: err };
  }
};

/**
 * Fetches a bounded page of chat messages (newest-first on DB, returned oldest-to-newest)
 * so upward history pagination stays fast on long conversations.
 */
export const getConversationMessagesPage = async (
  conversationId: string,
  options?: GetConversationMessagesOptions
): Promise<ConversationMessagesPage> => {
  if (!conversationId) return { messages: [], hasMore: false };
  const limit = Math.max(1, options?.limit ?? 30);

  try {
    let query = supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (options?.before) {
      query = query.lt('created_at', options.before);
    }

    const { data, error } = await query;

    if (error) {
      console.error(`Error fetching paged messages for conversation (${conversationId}):`, error);
      return { messages: [], hasMore: false };
    }

    const rows = (data as ChatMessage[]) || [];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    return {
      messages: pageRows.reverse().map(normalizeMessageStatus),
      hasMore,
    };
  } catch (err) {
    console.error('Unexpected error in getConversationMessagesPage:', err);
    return { messages: [], hasMore: false };
  }
};

/**
 * Fetches chat messages belonging to a conversation ordered chronologically.
 * Pass `options.limit` / `options.before` for bounded loads.
 */
export const getConversationMessages = async (
  conversationId: string,
  options?: GetConversationMessagesOptions
): Promise<ChatMessage[]> => {
  if (!conversationId) return [];
  if (options?.limit || options?.before) {
    const page = await getConversationMessagesPage(conversationId, options);
    return page.messages;
  }

  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error(`Error fetching messages for conversation (${conversationId}):`, error);
      return [];
    }

    return ((data as ChatMessage[]) || []).map(normalizeMessageStatus);
  } catch (err) {
    console.error('Unexpected error in getConversationMessages:', err);
    return [];
  }
};

/**
 * Sends a chat message (text and/or rich media attachments) in a conversation
 * and updates the conversation's last message preview & timestamp.
 */
export const sendChatMessage = async (
  conversationId: string,
  senderId: string,
  text: string,
  options?: SendChatMessageOptions
): Promise<{ success: boolean; data?: ChatMessage; error?: any }> => {
  const trimmed = (text || '').trim();
  const cleanAttachments = sanitizeAttachmentsForDb(options?.attachments);

  if (!conversationId || !senderId || (!trimmed && cleanAttachments.length === 0)) {
    return { success: false, error: 'Missing required parameters' };
  }

  const messageType = options?.messageType || deriveMessageType(cleanAttachments);
  const previewText = formatMessagePreview(trimmed, cleanAttachments);

  try {
    // 1. Insert message
    const { data, error } = await supabase
      .from('messages')
      .insert([
        {
          conversation_id: conversationId,
          sender_id: senderId,
          text: trimmed,
          message_type: messageType,
          attachments: cleanAttachments,
          client_temp_id: options?.clientTempId ?? null,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error('Error sending message:', error);
      return { success: false, error };
    }

    // 2. Update conversation last_message preview & timestamp
    const { error: convUpdateErr } = await supabase
      .from('conversations')
      .update({
        last_message: previewText,
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversationId);

    if (convUpdateErr) {
      console.warn('Error updating conversation preview (non-fatal):', convUpdateErr.message);
    }

    return { success: true, data: data as ChatMessage };
  } catch (err) {
    console.error('Unexpected error in sendChatMessage:', err);
    return { success: false, error: err };
  }
};

/**
 * Subscribes to Realtime INSERT and UPDATE events on the messages table for a specific conversation.
 * Returns an unsubscribe cleanup function.
 */
export const subscribeToConversationMessages = (
  conversationId: string,
  onMessage: (message: ChatMessage) => void,
  onMessageUpdate?: (message: ChatMessage) => void
): (() => void) => {
  const channelName = `chat-messages-${conversationId}-${Date.now()}`;

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new) {
          onMessage(payload.new as ChatMessage);
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => {
        if (payload.new && onMessageUpdate) {
          onMessageUpdate(payload.new as ChatMessage);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

/**
 * Subscribes to Realtime updates on conversations for a given user.
 * Triggered whenever a new conversation is created or a last_message is updated.
 */
export const subscribeToUserConversations = (
  userId: string,
  onUpdate: () => void
): (() => void) => {
  const channelName = `user-conversations-${userId}-${Date.now()}`;

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'conversations',
      },
      () => {
        onUpdate();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

/**
 * Marks undelivered messages in a conversation as delivered (sent by other users).
 */
export const markMessagesAsDelivered = async (
  conversationId: string,
  recipientUserId: string
): Promise<{ success: boolean; count?: number; error?: any }> => {
  if (!conversationId || !recipientUserId) {
    return { success: false, error: 'Missing required parameters' };
  }

  try {
    const { data, error } = await supabase
      .from('messages')
      .update({
        delivered_at: new Date().toISOString(),
      })
      .eq('conversation_id', conversationId)
      .neq('sender_id', recipientUserId)
      .is('delivered_at', null)
      .select('id');

    if (error) {
      console.error('Error marking messages as delivered:', error);
      return { success: false, error };
    }

    return { success: true, count: data ? data.length : 0 };
  } catch (err: any) {
    console.error('Unexpected error in markMessagesAsDelivered:', err);
    return { success: false, error: err };
  }
};

/**
 * Marks unread messages in a conversation as read (sent by other users).
 */
export const markConversationMessagesAsRead = async (
  conversationId: string,
  currentUserId: string
): Promise<{ success: boolean; count?: number; error?: any }> => {
  if (!conversationId || !currentUserId) {
    return { success: false, error: 'Missing required parameters' };
  }

  try {
    const { data, error } = await supabase
      .from('messages')
      .update({
        is_read: true,
        read_at: new Date().toISOString(),
      })
      .eq('conversation_id', conversationId)
      .neq('sender_id', currentUserId)
      .eq('is_read', false)
      .select('id');

    if (error) {
      console.error('Error marking conversation messages as read:', error);
      return { success: false, error };
    }

    return { success: true, count: data ? data.length : 0 };
  } catch (err: any) {
    console.error('Unexpected error in markConversationMessagesAsRead:', err);
    return { success: false, error: err };
  }
};

/**
 * Counts unread messages for a user across all conversations where they are a participant.
 */
export const getUnreadMessageCount = async (userId: string): Promise<number> => {
  if (!userId) return 0;

  try {
    // 1. Fetch conversations the user is part of
    const { data: convs, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`);

    if (convError || !convs || convs.length === 0) {
      return 0;
    }

    const convIds = convs.map((c: any) => c.id);

    // 2. Count unread messages sent by counterparts
    const { count, error } = await supabase
      .from('messages')
      .select('*', { count: 'exact', head: true })
      .in('conversation_id', convIds)
      .neq('sender_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error counting unread messages:', error);
      return 0;
    }

    return count || 0;
  } catch (err) {
    console.error('Unexpected error in getUnreadMessageCount:', err);
    return 0;
  }
};

/**
 * Returns a map of conversation_id -> unread_count for a user.
 */
export const getConversationUnreadCounts = async (
  userId: string
): Promise<Record<string, number>> => {
  if (!userId) return {};

  try {
    const { data: convs, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .or(`buyer_id.eq.${userId},owner_id.eq.${userId}`);

    if (convError || !convs || convs.length === 0) {
      return {};
    }

    const convIds = convs.map((c: any) => c.id);
    const counts: Record<string, number> = {};
    convIds.forEach((id: string) => {
      counts[id] = 0;
    });

    const { data: messages, error } = await supabase
      .from('messages')
      .select('conversation_id')
      .in('conversation_id', convIds)
      .neq('sender_id', userId)
      .eq('is_read', false);

    if (error) {
      console.error('Error fetching conversation unread counts:', error);
      return counts;
    }

    if (messages) {
      for (const msg of messages as { conversation_id: string }[]) {
        counts[msg.conversation_id] = (counts[msg.conversation_id] || 0) + 1;
      }
    }

    return counts;
  } catch (err) {
    console.error('Unexpected error in getConversationUnreadCounts:', err);
    return {};
  }
};

/**
 * Subscribes to realtime changes on the messages table and calls onUpdate.
 */
export const subscribeToUserUnreadMessages = (
  userId: string,
  onUpdate: (payload?: any) => void
): (() => void) => {
  const channelName = `user-unread-messages-${userId}-${Date.now()}`;

  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'messages',
      },
      (payload) => {
        onUpdate(payload);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

