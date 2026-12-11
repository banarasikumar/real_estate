import { stripWhatsAppFormatting, type Conversation } from '@repo/api';

export type EnquiryStatusCode = 'NEW' | 'READ' | 'RESPONDED' | 'CLOSED';

export interface InboxEnquiryRecord {
  id: string;
  property_id: string;
  user_id?: string | null;
  owner_id?: string | null;
  message: string;
  status: EnquiryStatusCode;
  created_at: string;
  properties?: {
    id: string;
    title: string;
    price?: number;
    list_type?: 'SALE' | 'RENT';
    address?: string | null;
    property_media?: { url: string }[];
  } | null;
}

export interface ParsedTourRequest {
  isTour: boolean;
  tourTypeLabel: string;
  dateText?: string;
  timeSlotText?: string;
  summary: string;
}

export type EnquiryStatusBadgeTone = 'brand' | 'luxury' | 'success' | 'neutral';

export interface EnquiryStatusBadgeMeta {
  label: string;
  tone: EnquiryStatusBadgeTone;
}

export type InboxThreadItem = Conversation & {
  __syntheticEnquiry?: InboxEnquiryRecord;
};

/**
 * Formats multi-line `[TOUR REQUEST - ...]` enquiry/chat messages into a clean 1-line summary.
 */
export function parseTourRequestPreview(rawText?: string | null): ParsedTourRequest | null {
  if (!rawText) return null;
  const cleaned = stripWhatsAppFormatting(rawText).trim();
  const headerMatch = cleaned.match(/\[TOUR REQUEST\s*(?:-\s*([^\]]+))?\]/i);
  if (!headerMatch) return null;

  const rawType = (headerMatch[1] || '').trim();
  const tourTypeLabel = /video/i.test(rawType) ? 'Video Tour' : 'In-Person Tour';

  const dateMatch = cleaned.match(/^Date:\s*(.+)$/im);
  const timeMatch = cleaned.match(/^Time Slot:\s*(.+)$/im);

  let dateText = dateMatch?.[1]?.trim();
  if (dateText) {
    // Condense long weekday prefix cleanly if needed: "Saturday, Dec 12" -> "Sat, Dec 12"
    dateText = dateText
      .replace(/\bMonday\b/i, 'Mon')
      .replace(/\bTuesday\b/i, 'Tue')
      .replace(/\bWednesday\b/i, 'Wed')
      .replace(/\bThursday\b/i, 'Thu')
      .replace(/\bFriday\b/i, 'Fri')
      .replace(/\bSaturday\b/i, 'Sat')
      .replace(/\bSunday\b/i, 'Sun');
  }

  const timeSlotText = timeMatch?.[1]?.trim();
  const parts = [tourTypeLabel, dateText, timeSlotText].filter(
    (part): part is string => Boolean(part && part.length > 0)
  );

  return {
    isTour: true,
    tourTypeLabel,
    dateText,
    timeSlotText,
    summary: parts.length > 1 ? parts.join(' · ') : `${tourTypeLabel} Requested`,
  };
}

/**
 * Returns ONE subtle status pill when relevant (scheduled tours, or new unanswered enquiries).
 * Ongoing active chats return null so conversation cards stay uncluttered.
 */
export function deriveEnquiryStatusBadge(params: {
  enquiry?: InboxEnquiryRecord | null;
  hasTourContext: boolean;
  hasUnreadReply: boolean;
}): EnquiryStatusBadgeMeta | null {
  const { enquiry, hasTourContext, hasUnreadReply } = params;

  if (hasTourContext) {
    const status = enquiry?.status || 'NEW';
    if (status === 'RESPONDED') {
      return { label: 'Tour Confirmed', tone: 'success' };
    }
    if (status === 'CLOSED') {
      return { label: 'Tour Closed', tone: 'neutral' };
    }
    if (status === 'READ') {
      return { label: 'Tour Viewed', tone: 'luxury' };
    }
    return { label: 'Tour Requested', tone: 'luxury' };
  }

  if (!enquiry || hasUnreadReply) {
    return null;
  }

  if (enquiry.status === 'READ') {
    return { label: 'Viewed', tone: 'luxury' };
  }
  if (enquiry.status === 'NEW') {
    return { label: 'Awaiting Reply', tone: 'brand' };
  }
  return null;
}

/**
 * Merges signed-in buyer enquiries that do not yet have a Conversation row cleanly
 * into the sorted Inbox list so submitted requests are never dropped.
 */
export function mergePendingEnquiriesWithThreads(
  threads: Conversation[],
  enquiries: InboxEnquiryRecord[],
  currentUserId?: string | null
): InboxThreadItem[] {
  const existingPropIds = new Set(threads.map((t) => t.property_id));
  const syntheticByProp = new Map<string, InboxThreadItem>();

  for (const enq of enquiries) {
    if (!enq?.property_id || existingPropIds.has(enq.property_id)) continue;
    if (syntheticByProp.has(enq.property_id)) continue;

    syntheticByProp.set(enq.property_id, {
      id: `enquiry-${enq.id}`,
      property_id: enq.property_id,
      buyer_id: currentUserId || enq.user_id || '',
      owner_id: enq.owner_id || '',
      last_message: enq.message,
      last_message_at: enq.created_at,
      created_at: enq.created_at,
      updated_at: enq.created_at,
      properties: enq.properties
        ? {
            id: enq.properties.id,
            title: enq.properties.title,
            address: enq.properties.address || '',
            price: enq.properties.price || 0,
            property_media: enq.properties.property_media,
          }
        : undefined,
      __syntheticEnquiry: enq,
    });
  }

  if (syntheticByProp.size === 0) {
    return threads;
  }

  const combined: InboxThreadItem[] = [...threads, ...syntheticByProp.values()];
  combined.sort((a, b) => {
    const tA = new Date(a.last_message_at || a.updated_at || a.created_at || 0).getTime();
    const tB = new Date(b.last_message_at || b.updated_at || b.created_at || 0).getTime();
    return tB - tA;
  });
  return combined;
}
