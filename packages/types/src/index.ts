export type Role = 'USER' | 'OWNER' | 'ADMIN' | 'SUPER_ADMIN';

export type PropertyStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'PAUSED' | 'REJECTED' | 'SOLD_RENTED';

export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  role: Role;
  avatar_url?: string;
  phone_number?: string;
}

export type ChatMessageType = 'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'MIXED';
export type ChatAttachmentType = 'IMAGE' | 'AUDIO' | 'DOCUMENT';

export interface ChatAttachment {
  id: string;
  type: ChatAttachmentType;
  storage_path: string;
  thumbnail_path?: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width?: number | null;
  height?: number | null;
  duration_ms?: number | null;
  waveform?: number[] | null;
  /** Client-only transient preview URI for optimistic rendering before signed URL resolves */
  local_preview_uri?: string | null;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  text: string;
  message_type?: ChatMessageType;
  attachments?: ChatAttachment[] | null;
  client_temp_id?: string | null;
  is_read?: boolean;
  read_at?: string | null;
  delivered_at?: string | null;
  status?: 'sending' | 'sent' | 'delivered' | 'failed';
  upload_progress?: number;
  created_at: string;
}

export interface Conversation {
  id: string;
  property_id: string;
  buyer_id: string;
  owner_id: string;
  last_message: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  properties?: {
    id: string;
    title: string;
    address?: string;
    price?: number | string;
    property_media?: { url: string }[];
  } | null;
  buyer?: {
    id: string;
    full_name?: string;
    avatar_url?: string;
    phone_number?: string;
  } | null;
  owner?: {
    id: string;
    full_name?: string;
    avatar_url?: string;
    phone_number?: string;
  } | null;
}
