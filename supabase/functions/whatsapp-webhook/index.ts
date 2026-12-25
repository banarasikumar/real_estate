// Supabase Edge Function: whatsapp-webhook
// Receives Meta WhatsApp Cloud API verification challenges (GET) and inbound
// message / delivery status webhook events (POST), persisting them to Postgres.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

interface WebhookContact {
  wa_id?: string;
  profile?: {
    name?: string;
  };
}

interface WebhookMessage {
  id?: string;
  from?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { id?: string; title?: string };
    list_reply?: { id?: string; title?: string; description?: string };
  };
  image?: { caption?: string };
  video?: { caption?: string };
  document?: { caption?: string; filename?: string };
  reaction?: { emoji?: string; message_id?: string };
}

interface WebhookStatus {
  id?: string;
  status?: string;
  timestamp?: string;
  recipient_id?: string;
  errors?: Array<{ code?: number; title?: string; message?: string }>;
}

interface WebhookChangeValue {
  messaging_product?: string;
  metadata?: {
    display_phone_number?: string;
    phone_number_id?: string;
  };
  contacts?: WebhookContact[];
  messages?: WebhookMessage[];
  statuses?: WebhookStatus[];
}

interface WebhookEntry {
  id?: string;
  changes?: Array<{
    field?: string;
    value?: WebhookChangeValue;
  }>;
}

interface WhatsAppWebhookPayload {
  object?: string;
  entry?: WebhookEntry[];
}

interface WebhookEventInsert {
  event_type: 'message' | 'status' | 'other';
  meta_message_id: string | null;
  waba_id: string | null;
  phone_number_id: string | null;
  display_phone_number: string | null;
  direction: 'inbound' | 'outbound' | 'status';
  from_phone: string | null;
  to_phone: string | null;
  contact_name: string | null;
  message_type: string | null;
  message_text: string | null;
  delivery_status: string | null;
  meta_timestamp: string | null;
  raw_payload: Record<string, unknown>;
}

const textEncoder = new TextEncoder();

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function verifyMetaSignature(
  rawBody: Uint8Array,
  signatureHeader: string | null,
  appSecret: string,
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expectedHex = signatureHeader.slice('sha256='.length).trim().toLowerCase();
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, rawBody);
  const actualHex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return timingSafeEqual(actualHex, expectedHex);
}

function normalizeMetaTimestamp(unixSeconds?: string): string | null {
  if (!unixSeconds) return null;
  const parsed = Number(unixSeconds);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return new Date(parsed * 1000).toISOString();
}

function normalizePhoneDisplay(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  return digits ? `+${digits}` : phone;
}

function extractMessageText(message: WebhookMessage): string | null {
  if (message.text?.body) return message.text.body;
  if (message.button?.text) return message.button.text;
  if (message.interactive?.button_reply?.title) return message.interactive.button_reply.title;
  if (message.interactive?.list_reply?.title) return message.interactive.list_reply.title;
  if (message.image?.caption) return message.image.caption;
  if (message.video?.caption) return message.video.caption;
  if (message.document?.caption) return message.document.caption;
  if (message.document?.filename) return `[document: ${message.document.filename}]`;
  if (message.reaction?.emoji) return `[reaction: ${message.reaction.emoji}]`;
  return null;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function extractVerificationCode(text: string | null): string | null {
  if (!text) return null;
  const match = text.match(/\b(ABODE-[A-Z2-9]{4}-[A-Z2-9]{4})\b/i);
  return match ? match[1].toUpperCase() : null;
}

async function sendFreeformWhatsappReply(
  phoneNumberId: string | null,
  toPhoneDigits: string | null,
  bodyText: string,
): Promise<void> {
  const token = (Deno.env.get('META_WHATSAPP_ACCESS_TOKEN') ?? '').trim();
  const targetPhoneId = phoneNumberId || (Deno.env.get('META_WHATSAPP_PHONE_NUMBER_ID') ?? '').trim();
  const apiVersion = (Deno.env.get('META_WHATSAPP_API_VERSION') ?? 'v25.0').trim();
  const recipient = (toPhoneDigits ?? '').replace(/\D/g, '');
  if (!token || !targetPhoneId || !recipient) return;

  try {
    const res = await fetch(
      `https://graph.facebook.com/${apiVersion}/${targetPhoneId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipient,
          type: 'text',
          text: {
            preview_url: false,
            body: bodyText,
          },
        }),
      },
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.warn('[whatsapp-webhook] Confirmation reply failed', { status: res.status, errText });
    }
  } catch (err) {
    console.warn('[whatsapp-webhook] Confirmation reply network error', err);
  }
}

async function processReverseAuthChallenge(params: {
  supabase: ReturnType<typeof createServiceClient>;
  signatureVerified: boolean;
  messageText: string | null;
  fromPhoneE164: string | null;
  fromDigits: string | null;
  phoneNumberId: string | null;
  metaMessageId: string | null;
}): Promise<boolean> {
  const code = extractVerificationCode(params.messageText);
  if (!code) return false;

  if (!params.signatureVerified) {
    console.warn('[whatsapp-webhook] Refusing auth challenge verification without META_APP_SECRET signature');
    return false;
  }

  if (!params.fromPhoneE164) return false;

  const tokenHash = await sha256Hex(code);
  const { data: challenge, error } = await params.supabase
    .from('whatsapp_auth_challenges')
    .select('id, status, expected_phone_e164, expires_at')
    .eq('token_hash', tokenHash)
    .eq('status', 'pending')
    .maybeSingle();

  if (error || !challenge) {
    return false;
  }

  const expiresMs = new Date(String(challenge.expires_at)).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) {
    await params.supabase
      .from('whatsapp_auth_challenges')
      .update({ status: 'expired' })
      .eq('id', challenge.id)
      .eq('status', 'pending');

    await sendFreeformWhatsappReply(
      params.phoneNumberId,
      params.fromDigits,
      '_Your AbodeMe verification request expired. Please tap Open WhatsApp again in the app._',
    );
    return false;
  }

  if (
    challenge.expected_phone_e164 &&
    challenge.expected_phone_e164 !== params.fromPhoneE164
  ) {
    await params.supabase
      .from('whatsapp_auth_challenges')
      .update({
        status: 'mismatch',
        verified_phone_e164: params.fromPhoneE164,
        meta_message_id: params.metaMessageId,
      })
      .eq('id', challenge.id)
      .eq('status', 'pending');

    await sendFreeformWhatsappReply(
      params.phoneNumberId,
      params.fromDigits,
      '_This message came from a different WhatsApp number than the one entered in AbodeMe. Please send the code from your selected number._',
    );
    return false;
  }

  const { error: updateErr } = await params.supabase
    .from('whatsapp_auth_challenges')
    .update({
      status: 'verified',
      verified_phone_e164: params.fromPhoneE164,
      meta_message_id: params.metaMessageId,
      verified_at: new Date().toISOString(),
    })
    .eq('id', challenge.id)
    .eq('status', 'pending');

  if (updateErr) {
    console.error('[whatsapp-webhook] Failed to mark auth challenge verified', updateErr);
    return false;
  }

  await sendFreeformWhatsappReply(
    params.phoneNumberId,
    params.fromDigits,
    '_Verified! Please return to the AbodeMe app to continue._',
  );
  return true;
}

function createServiceClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function handleVerificationGet(req: Request): Response {
  const url = new URL(req.url);
  const mode = url.searchParams.get('hub.mode');
  const verifyToken = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');
  const expectedToken = (Deno.env.get('META_WHATSAPP_WEBHOOK_VERIFY_TOKEN') ?? '').trim();

  if (!expectedToken) {
    console.error('[whatsapp-webhook] META_WHATSAPP_WEBHOOK_VERIFY_TOKEN is not configured');
    return jsonResponse(500, { error: 'webhook_verify_token_not_configured' });
  }

  if (
    mode === 'subscribe' &&
    verifyToken &&
    challenge &&
    timingSafeEqual(verifyToken, expectedToken)
  ) {
    console.log('[whatsapp-webhook] Meta verification challenge succeeded');
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  console.warn('[whatsapp-webhook] Meta verification challenge failed', { mode });
  return jsonResponse(403, { error: 'verification_failed' });
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'GET') {
    return handleVerificationGet(req);
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'method_not_allowed' });
  }

  const rawBytes = new Uint8Array(await req.arrayBuffer());
  const appSecret = (Deno.env.get('META_APP_SECRET') ?? '').trim();
  const requireSignature =
    (Deno.env.get('REQUIRE_META_WEBHOOK_SIGNATURE') ?? 'false').toLowerCase() === 'true';

  if (requireSignature && !appSecret) {
    console.error('[whatsapp-webhook] META_APP_SECRET is required when REQUIRE_META_WEBHOOK_SIGNATURE=true');
    return jsonResponse(500, { error: 'webhook_secret_not_configured' });
  }

  let signatureVerified = false;
  if (appSecret) {
    const signature = req.headers.get('x-hub-signature-256');
    const valid = await verifyMetaSignature(rawBytes, signature, appSecret);
    if (!valid) {
      console.warn('[whatsapp-webhook] Invalid X-Hub-Signature-256 header');
      return jsonResponse(401, { error: 'invalid_signature' });
    }
    signatureVerified = true;
  }

  let payload: WhatsAppWebhookPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(rawBytes)) as WhatsAppWebhookPayload;
  } catch {
    return jsonResponse(400, { error: 'invalid_json' });
  }

  if (payload.object !== 'whatsapp_business_account') {
    console.warn('[whatsapp-webhook] Unexpected webhook object', { object: payload.object ?? null });
    return jsonResponse(404, { error: 'unsupported_object', object: payload.object ?? null });
  }

  const supabase = createServiceClient();
  let messagesStored = 0;
  let statusesStored = 0;
  let otherStored = 0;

  for (const entry of payload.entry ?? []) {
    const wabaId = entry.id ?? null;

    for (const change of entry.changes ?? []) {
      const value = change.value;
      console.log('[whatsapp-webhook] Processing change', {
        wabaId,
        field: change.field ?? null,
        messageCount: value?.messages?.length ?? 0,
        statusCount: value?.statuses?.length ?? 0,
      });

      if (!value) continue;

      const phoneNumberId = value.metadata?.phone_number_id ?? null;
      const displayPhone = normalizePhoneDisplay(value.metadata?.display_phone_number);
      const hasMessages = (value.messages?.length ?? 0) > 0;
      const hasStatuses = (value.statuses?.length ?? 0) > 0;

      if (!hasMessages && !hasStatuses) {
        const otherRow: WebhookEventInsert = {
          event_type: 'other',
          meta_message_id: null,
          waba_id: wabaId,
          phone_number_id: phoneNumberId,
          display_phone_number: displayPhone,
          direction: 'inbound',
          from_phone: null,
          to_phone: displayPhone,
          contact_name: null,
          message_type: change.field ?? 'other',
          message_text: null,
          delivery_status: null,
          meta_timestamp: null,
          raw_payload: {
            field: change.field ?? null,
            value,
          },
        };
        const { error } = await supabase.from('whatsapp_webhook_events').insert(otherRow);
        if (error) {
          console.error('[whatsapp-webhook] Failed to persist non-message event', {
            code: error.code,
            message: error.message,
          });
        } else {
          otherStored += 1;
        }
        continue;
      }

      const contactMap = new Map<string, string>();
      for (const contact of value.contacts ?? []) {
        if (contact.wa_id && contact.profile?.name) {
          contactMap.set(contact.wa_id, contact.profile.name);
        }
      }

      for (const message of value.messages ?? []) {
        const fromDigits = message.from ?? null;
        const row: WebhookEventInsert = {
          event_type: 'message',
          meta_message_id: message.id ?? null,
          waba_id: wabaId,
          phone_number_id: phoneNumberId,
          display_phone_number: displayPhone,
          direction: 'inbound',
          from_phone: normalizePhoneDisplay(fromDigits),
          to_phone: displayPhone,
          contact_name: fromDigits ? (contactMap.get(fromDigits) ?? null) : null,
          message_type: message.type ?? null,
          message_text: extractMessageText(message),
          delivery_status: 'received',
          meta_timestamp: normalizeMetaTimestamp(message.timestamp),
          raw_payload: message as unknown as Record<string, unknown>,
        };

        const { error } = await supabase.from('whatsapp_webhook_events').insert(row);
        if (error) {
          if (error.code === '23505') {
            console.log('[whatsapp-webhook] Duplicate inbound message ignored', {
              metaMessageId: row.meta_message_id,
            });
          } else {
            console.error('[whatsapp-webhook] Failed to persist inbound message', {
              code: error.code,
              message: error.message,
            });
          }
        } else {
          messagesStored += 1;
          console.log('[whatsapp-webhook] Inbound message recorded', {
            metaMessageId: row.meta_message_id,
            fromPhone: row.from_phone,
            messageType: row.message_type,
          });
          await processReverseAuthChallenge({
            supabase,
            signatureVerified,
            messageText: row.message_text,
            fromPhoneE164: row.from_phone,
            fromDigits,
            phoneNumberId,
            metaMessageId: row.meta_message_id,
          });
        }
      }

      for (const statusItem of value.statuses ?? []) {
        const row: WebhookEventInsert = {
          event_type: 'status',
          meta_message_id: statusItem.id ?? null,
          waba_id: wabaId,
          phone_number_id: phoneNumberId,
          display_phone_number: displayPhone,
          direction: 'status',
          from_phone: displayPhone,
          to_phone: normalizePhoneDisplay(statusItem.recipient_id),
          contact_name: null,
          message_type: 'status',
          message_text: statusItem.errors?.[0]?.title ?? statusItem.errors?.[0]?.message ?? null,
          delivery_status: statusItem.status ?? null,
          meta_timestamp: normalizeMetaTimestamp(statusItem.timestamp),
          raw_payload: statusItem as unknown as Record<string, unknown>,
        };

        const { error } = await supabase.from('whatsapp_webhook_events').insert(row);
        if (error) {
          console.error('[whatsapp-webhook] Failed to persist delivery status', {
            code: error.code,
            message: error.message,
          });
        } else {
          statusesStored += 1;
        }
      }
    }
  }

  return jsonResponse(200, {
    ok: true,
    messagesStored,
    statusesStored,
    otherStored,
  });
}

if (import.meta.main) {
  Deno.serve(handler);
}
