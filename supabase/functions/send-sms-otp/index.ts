// Supabase Edge Function: send-sms-otp
// Implements Supabase Auth's Send SMS Hook (`[auth.hook.send_sms]`).
// Verifies Standard Webhooks / HMAC-SHA256 signature via `SEND_SMS_HOOK_SECRET`
// and dispatches the OTP over SMS or WhatsApp using configured provider secrets.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
  serve?: (handler: (req: Request) => Promise<Response> | Response) => void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, webhook-id, webhook-timestamp, webhook-signature, svix-id, svix-timestamp, svix-signature',
};

const WEBHOOK_TOLERANCE_SECONDS = 300;
const APP_BRAND_NAME = 'AbodeMe';

type OtpChannel = 'sms' | 'whatsapp' | 'call';

interface SendSmsHookPayload {
  channel?: string;
  user?: {
    id?: string;
    phone?: string;
    new_phone?: string;
    email?: string;
    user_metadata?: Record<string, unknown>;
  };
  sms?: {
    otp?: string;
    channel?: string;
    phone?: string;
  };
}

interface ProviderDispatchResult {
  provider: 'startmessaging' | 'meta_whatsapp' | 'twilio' | 'msg91' | 'fast2sms';
  channel: OtpChannel;
  messageId?: string;
}

class HookHttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function errorResponse(status: number, code: string, message: string): Response {
  return jsonResponse(
    {
      error: {
        http_code: status,
        message,
      },
      code,
      message,
    },
    status
  );
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 3)}****${clean.slice(-4)}`;
}

function normalizeE164Phone(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return `+${digits}`;
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

/**
 * Decodes Supabase's `SEND_SMS_HOOK_SECRET` (typically `v1,whsec_<base64>`,
 * `whsec_<base64>`, raw base64, or fallback UTF-8 string) into raw HMAC key bytes.
 */
function decodeHookSecret(secret: string): Uint8Array {
  let normalized = secret.trim();
  if (normalized.startsWith('v1,')) {
    normalized = normalized.slice(3).trim();
  }
  if (normalized.startsWith('whsec_')) {
    const encoded = normalized.slice('whsec_'.length);
    return base64ToBytes(encoded);
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(normalized) && normalized.length % 4 === 0) {
    try {
      return base64ToBytes(normalized);
    } catch {
      // Fallback to raw UTF-8 bytes below
    }
  }
  return new TextEncoder().encode(normalized);
}

async function computeHmacSha256Base64(secretBytes: Uint8Array, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return bytesToBase64(new Uint8Array(signatureBuffer));
}

/**
 * Verifies Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`)
 * or Svix alias headers against `SEND_SMS_HOOK_SECRET`.
 */
async function verifyStandardWebhookSignature(
  req: Request,
  rawBody: string,
  hookSecret: string
): Promise<void> {
  const webhookId = req.headers.get('webhook-id') ?? req.headers.get('svix-id');
  const webhookTimestamp =
    req.headers.get('webhook-timestamp') ?? req.headers.get('svix-timestamp');
  const webhookSignature =
    req.headers.get('webhook-signature') ?? req.headers.get('svix-signature');

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    throw new HookHttpError(
      401,
      'missing_webhook_headers',
      'Missing required webhook signature headers (webhook-id, webhook-timestamp, webhook-signature).'
    );
  }

  const parsedTs = Number(webhookTimestamp);
  if (!Number.isFinite(parsedTs)) {
    throw new HookHttpError(401, 'invalid_webhook_timestamp', 'Invalid webhook-timestamp header.');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - parsedTs) > WEBHOOK_TOLERANCE_SECONDS) {
    throw new HookHttpError(
      401,
      'expired_webhook_timestamp',
      'Webhook timestamp is outside the allowed tolerance window.'
    );
  }

  const secretBytes = decodeHookSecret(hookSecret);
  const signedPayload = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expectedSigBase64 = await computeHmacSha256Base64(secretBytes, signedPayload);

  const signatureParts = webhookSignature.trim().split(/\s+/);
  let matched = false;
  for (const part of signatureParts) {
    const commaIdx = part.indexOf(',');
    if (commaIdx <= 0) continue;
    const version = part.slice(0, commaIdx);
    const sigValue = part.slice(commaIdx + 1);
    if (version === 'v1' && timingSafeEqual(sigValue, expectedSigBase64)) {
      matched = true;
      break;
    }
  }

  if (!matched) {
    throw new HookHttpError(401, 'invalid_webhook_signature', 'Invalid webhook HMAC signature.');
  }
}

function buildOtpMessage(otp: string): string {
  return `Your ${APP_BRAND_NAME} verification code is ${otp}. Do not share this code with anyone.`;
}

function formatTwilioWhatsAppAddress(rawNumber: string): string {
  const trimmed = rawNumber.trim();
  return trimmed.startsWith('whatsapp:') ? trimmed : `whatsapp:${trimmed}`;
}

async function sendViaTwilio(
  phoneE164: string,
  otp: string,
  channel: OtpChannel
): Promise<ProviderDispatchResult> {
  const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID')?.trim();
  const authToken = Deno.env.get('TWILIO_AUTH_TOKEN')?.trim();
  const fromSms = Deno.env.get('TWILIO_FROM_NUMBER')?.trim();
  const fromWhatsApp = Deno.env.get('TWILIO_WHATSAPP_FROM')?.trim();

  if (!accountSid || !authToken) {
    throw new HookHttpError(
      500,
      'twilio_not_configured',
      'Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN) are not configured.'
    );
  }

  let toAddress = phoneE164;
  let fromAddress = '';

  if (channel === 'whatsapp') {
    if (!fromWhatsApp) {
      throw new HookHttpError(
        500,
        'whatsapp_provider_not_configured',
        'WhatsApp OTP delivery requires TWILIO_WHATSAPP_FROM to be configured.'
      );
    }
    toAddress = formatTwilioWhatsAppAddress(phoneE164);
    fromAddress = formatTwilioWhatsAppAddress(fromWhatsApp);
  } else {
    if (!fromSms) {
      throw new HookHttpError(
        500,
        'twilio_from_missing',
        'Twilio SMS delivery requires TWILIO_FROM_NUMBER to be configured.'
      );
    }
    fromAddress = fromSms;
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    accountSid
  )}/Messages.json`;
  const formBody = new URLSearchParams({
    To: toAddress,
    From: fromAddress,
    Body: buildOtpMessage(otp),
  });

  const authHeader = `Basic ${btoa(`${accountSid}:${authToken}`)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  });

  const resData = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok) {
    const detail =
      typeof resData?.message === 'string' ? resData.message : `HTTP ${res.status}`;
    throw new HookHttpError(
      502,
      'twilio_send_failed',
      `Twilio ${channel.toUpperCase()} dispatch failed: ${detail}`
    );
  }

  return {
    provider: 'twilio',
    channel,
    messageId: typeof resData?.sid === 'string' ? resData.sid : undefined,
  };
}

async function sendViaMsg91(phoneE164: string, otp: string): Promise<ProviderDispatchResult> {
  const authKey = Deno.env.get('MSG91_AUTH_KEY')?.trim();
  const templateId = Deno.env.get('MSG91_TEMPLATE_ID')?.trim();

  if (!authKey || !templateId) {
    throw new HookHttpError(
      500,
      'msg91_not_configured',
      'MSG91 credentials (MSG91_AUTH_KEY, MSG91_TEMPLATE_ID) are not configured.'
    );
  }

  const mobileDigits = phoneE164.replace(/^\+/, '');
  const endpoint = new URL('https://control.msg91.com/api/v5/otp');
  endpoint.searchParams.set('template_id', templateId);
  endpoint.searchParams.set('mobile', mobileDigits);
  endpoint.searchParams.set('otp', otp);
  endpoint.searchParams.set('otp_length', String(otp.length || 6));
  endpoint.searchParams.set('otp_expiry', '5');
  endpoint.searchParams.set('realTimeResponse', '1');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let res: Response;
  try {
    res = await fetch(endpoint.toString(), {
      method: 'POST',
      headers: {
        authkey: authKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({}),
      signal: controller.signal,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    throw new HookHttpError(502, 'msg91_send_failed', `MSG91 request failed: ${detail}`);
  } finally {
    clearTimeout(timer);
  }

  const resData = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || resData?.type === 'error') {
    const detail =
      typeof resData?.message === 'string' && resData.message
        ? resData.message
        : `HTTP ${res.status}`;
    const lowerDetail = detail.toLowerCase();

    if (res.status === 429 || lowerDetail.includes('rate limit') || lowerDetail.includes('limit exceed')) {
      throw new HookHttpError(429, 'rate_limited', `MSG91 rate limit exceeded: ${detail}`);
    }
    if (res.status === 401 || res.status === 403 || lowerDetail.includes('authkey') || lowerDetail.includes('authentication')) {
      throw new HookHttpError(500, 'msg91_auth_failed', `MSG91 authentication failed: ${detail}`);
    }
    throw new HookHttpError(502, 'msg91_send_failed', `MSG91 SMS dispatch failed: ${detail}`);
  }

  return {
    provider: 'msg91',
    channel: 'sms',
    messageId: typeof resData?.request_id === 'string' ? resData.request_id : undefined,
  };
}

async function sendViaFast2Sms(phoneE164: string, otp: string): Promise<ProviderDispatchResult> {
  const apiKey = Deno.env.get('FAST2SMS_API_KEY')?.trim();
  if (!apiKey) {
    throw new HookHttpError(
      500,
      'fast2sms_not_configured',
      'FAST2SMS_API_KEY is not configured.'
    );
  }

  const digitsOnly = phoneE164.replace(/^\+/, '');
  // Fast2SMS expects 10-digit Indian mobile numbers when dialing +91.
  const targetNumber =
    digitsOnly.startsWith('91') && digitsOnly.length === 12 ? digitsOnly.slice(2) : digitsOnly;

  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      route: 'otp',
      variables_values: otp,
      numbers: targetNumber,
    }),
  });

  const resData = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok || resData?.return === false) {
    const rawMsg = Array.isArray(resData?.message)
      ? resData.message.join(', ')
      : resData?.message;
    const detail = typeof rawMsg === 'string' && rawMsg ? rawMsg : `HTTP ${res.status}`;
    throw new HookHttpError(
      502,
      'fast2sms_send_failed',
      `Fast2SMS dispatch failed: ${detail}`
    );
  }

  return {
    provider: 'fast2sms',
    channel: 'sms',
    messageId: typeof resData?.request_id === 'string' ? resData.request_id : undefined,
  };
}

async function sendViaStartMessaging(
  phoneE164: string,
  otp: string
): Promise<ProviderDispatchResult> {
  const apiKey = Deno.env.get('STARTMESSAGING_API_KEY')?.trim();
  if (!apiKey) {
    throw new HookHttpError(
      500,
      'startmessaging_not_configured',
      'STARTMESSAGING_API_KEY is not configured.'
    );
  }

  if (!/^\+91[6-9]\d{9}$/.test(phoneE164)) {
    throw new HookHttpError(
      400,
      'invalid_phone',
      'StartMessaging supports valid Indian (+91) 10-digit mobile numbers.'
    );
  }

  const templateId = Deno.env.get('STARTMESSAGING_TEMPLATE_ID')?.trim();
  const appHash = Deno.env.get('STARTMESSAGING_APP_HASH')?.trim();
  const webOtpDomain = Deno.env.get('WEBOTP_DOMAIN')?.trim();

  const variables: Record<string, string> = { otp };
  if (appHash) {
    variables.appHash = appHash;
  }
  if (webOtpDomain) {
    variables.domain = webOtpDomain;
    variables.webOtpTag = `@${webOtpDomain} #${otp}`;
  }

  const requestBody: Record<string, unknown> = {
    phoneNumber: phoneE164,
    variables,
    ...(templateId ? { templateId } : {}),
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let res: Response;
  try {
    res = await fetch('https://api.startmessaging.com/otp/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    throw new HookHttpError(
      502,
      'startmessaging_send_failed',
      `StartMessaging request failed: ${detail}`
    );
  } finally {
    clearTimeout(timer);
  }

  const resData = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const errObj =
    resData?.error && typeof resData.error === 'object'
      ? (resData.error as Record<string, unknown>)
      : undefined;

  if (!res.ok || resData?.success === false || errObj) {
    const errCode = typeof errObj?.code === 'string' ? errObj.code.toUpperCase() : '';
    const rawMsg = errObj?.message ?? resData?.message;
    const detail =
      typeof rawMsg === 'string' && rawMsg
        ? rawMsg
        : Array.isArray(rawMsg)
          ? rawMsg.join(', ')
          : `HTTP ${res.status}`;

    if (res.status === 429 || errCode === 'RATE_LIMIT_EXCEEDED') {
      throw new HookHttpError(
        429,
        'rate_limited',
        `StartMessaging rate limit exceeded: ${detail}`
      );
    }
    if (res.status === 401 || res.status === 403 || errCode === 'UNAUTHORIZED') {
      throw new HookHttpError(
        500,
        'startmessaging_auth_failed',
        `StartMessaging authentication failed: ${detail}`
      );
    }
    if (errCode === 'VALIDATION_ERROR') {
      throw new HookHttpError(
        400,
        'invalid_phone',
        `StartMessaging validation error: ${detail}`
      );
    }
    throw new HookHttpError(
      502,
      'startmessaging_send_failed',
      `StartMessaging SMS dispatch failed (${errCode || res.status}): ${detail}`
    );
  }

  const dataObj =
    resData?.data && typeof resData.data === 'object'
      ? (resData.data as Record<string, unknown>)
      : undefined;
  const messageId =
    typeof dataObj?.messageId === 'string'
      ? dataObj.messageId
      : typeof dataObj?.otpRequestId === 'string'
        ? dataObj.otpRequestId
        : typeof resData?.requestId === 'string'
          ? resData.requestId
          : undefined;

  return {
    provider: 'startmessaging',
    channel: 'sms',
    messageId,
  };
}

function hasMetaWhatsAppConfig(): boolean {
  return Boolean(
    Deno.env.get('META_WHATSAPP_ACCESS_TOKEN')?.trim() &&
      Deno.env.get('META_WHATSAPP_PHONE_NUMBER_ID')?.trim() &&
      Deno.env.get('META_WHATSAPP_OTP_TEMPLATE_NAME')?.trim()
  );
}

async function postMetaWhatsAppTemplate(
  endpoint: string,
  accessToken: string,
  toDigits: string,
  templateName: string,
  templateLang: string,
  otp: string,
  includeButtonParam: boolean
): Promise<{ status: number; ok: boolean; data: Record<string, unknown> }> {
  const components: Array<Record<string, unknown>> = [
    {
      type: 'body',
      parameters: [{ type: 'text', text: otp }],
    },
  ];
  if (includeButtonParam) {
    components.push({
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: otp }],
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: toDigits,
        type: 'template',
        template: {
          name: templateName,
          language: {
            code: templateLang,
          },
          components,
        },
      }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, ok: res.ok, data };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    throw new HookHttpError(
      502,
      'whatsapp_send_failed',
      `Meta WhatsApp Cloud API request failed: ${detail}`
    );
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaMetaWhatsAppCloud(
  phoneE164: string,
  otp: string
): Promise<ProviderDispatchResult> {
  const accessToken = Deno.env.get('META_WHATSAPP_ACCESS_TOKEN')?.trim();
  const phoneNumberId = Deno.env.get('META_WHATSAPP_PHONE_NUMBER_ID')?.trim();
  const templateName = Deno.env.get('META_WHATSAPP_OTP_TEMPLATE_NAME')?.trim();
  const templateLang = Deno.env.get('META_WHATSAPP_TEMPLATE_LANG')?.trim() || 'en_US';
  const apiVersion = Deno.env.get('META_WHATSAPP_API_VERSION')?.trim() || 'v21.0';
  const includeButtonEnv = (Deno.env.get('META_WHATSAPP_INCLUDE_BUTTON_PARAM') ?? 'true')
    .trim()
    .toLowerCase();
  const includeButtonParam = includeButtonEnv !== 'false' && includeButtonEnv !== '0';

  if (!accessToken || !phoneNumberId || !templateName) {
    throw new HookHttpError(
      500,
      'whatsapp_provider_unconfigured',
      'Meta WhatsApp Cloud API requires META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID, and META_WHATSAPP_OTP_TEMPLATE_NAME.'
    );
  }

  const endpoint = `https://graph.facebook.com/${encodeURIComponent(
    apiVersion
  )}/${encodeURIComponent(phoneNumberId)}/messages`;
  const toDigits = phoneE164.replace(/^\+/, '');

  let attempt = await postMetaWhatsAppTemplate(
    endpoint,
    accessToken,
    toDigits,
    templateName,
    templateLang,
    otp,
    includeButtonParam
  );

  const firstErr =
    attempt.data?.error && typeof attempt.data.error === 'object'
      ? (attempt.data.error as Record<string, unknown>)
      : undefined;
  const firstCode = Number(firstErr?.code ?? 0);

  // If the approved template has no dynamic button param, retry once cleanly without button component
  if (!attempt.ok && includeButtonParam && (firstCode === 132000 || firstCode === 132012)) {
    attempt = await postMetaWhatsAppTemplate(
      endpoint,
      accessToken,
      toDigits,
      templateName,
      templateLang,
      otp,
      false
    );
  }

  const resData = attempt.data;
  const graphErr =
    resData?.error && typeof resData.error === 'object'
      ? (resData.error as Record<string, unknown>)
      : undefined;

  if (!attempt.ok || graphErr) {
    const graphCode = Number(graphErr?.code ?? 0);
    const detail =
      typeof graphErr?.message === 'string' && graphErr.message
        ? graphErr.message
        : `HTTP ${attempt.status}`;

    if (attempt.status === 401 || graphCode === 190) {
      throw new HookHttpError(
        500,
        'whatsapp_auth_failed',
        `Meta WhatsApp Cloud API access token error: ${detail}`
      );
    }
    if (graphCode === 131030) {
      throw new HookHttpError(
        400,
        'whatsapp_test_recipient_blocked',
        `Meta WhatsApp test mode: recipient number is not in the allowed test list (${detail}).`
      );
    }
    if (graphCode >= 132000 && graphCode <= 132016) {
      throw new HookHttpError(
        502,
        'whatsapp_template_error',
        `Meta WhatsApp template error (${graphCode}): ${detail}`
      );
    }
    if (attempt.status === 429 || graphCode === 131048 || graphCode === 130429) {
      throw new HookHttpError(
        429,
        'rate_limited',
        `Meta WhatsApp rate limit exceeded: ${detail}`
      );
    }

    throw new HookHttpError(
      502,
      'whatsapp_send_failed',
      `Meta WhatsApp Cloud API dispatch failed: ${detail}`
    );
  }

  const messages = Array.isArray(resData?.messages)
    ? (resData.messages as Array<Record<string, unknown>>)
    : [];
  const messageId = typeof messages[0]?.id === 'string' ? messages[0].id : undefined;

  return {
    provider: 'meta_whatsapp',
    channel: 'whatsapp',
    messageId,
  };
}

function hasTwilioBaseConfig(): boolean {
  return Boolean(
    Deno.env.get('TWILIO_ACCOUNT_SID')?.trim() && Deno.env.get('TWILIO_AUTH_TOKEN')?.trim()
  );
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildVoiceOtpTwiml(otp: string): string {
  const spokenDigits = otp.split('').join(', ');
  const sentence = `Welcome to ${APP_BRAND_NAME}. Your verification code is ${spokenDigits}. I repeat, ${spokenDigits}.`;
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Say language="en-IN">${escapeXml(sentence)}</Say></Response>`;
}

async function sendViaTwilioVoice(phoneE164: string, otp: string): Promise<ProviderDispatchResult> {
  const accountSid = Deno.env.get('TWILIO_ACCOUNT_SID')?.trim();
  const authToken = Deno.env.get('TWILIO_AUTH_TOKEN')?.trim();
  const fromVoice =
    Deno.env.get('TWILIO_VOICE_FROM')?.trim() || Deno.env.get('TWILIO_FROM_NUMBER')?.trim();

  if (!accountSid || !authToken || !fromVoice) {
    throw new HookHttpError(
      500,
      'voice_provider_unconfigured',
      'Automated voice call OTP requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_VOICE_FROM (or TWILIO_FROM_NUMBER).'
    );
  }

  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
    accountSid
  )}/Calls.json`;
  const formBody = new URLSearchParams({
    To: phoneE164,
    From: fromVoice,
    Twiml: buildVoiceOtpTwiml(otp),
  });

  const authHeader = `Basic ${btoa(`${accountSid}:${authToken}`)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  });

  const resData = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok) {
    const detail = typeof resData?.message === 'string' ? resData.message : `HTTP ${res.status}`;
    throw new HookHttpError(502, 'twilio_send_failed', `Twilio CALL dispatch failed: ${detail}`);
  }

  return {
    provider: 'twilio',
    channel: 'call',
    messageId: typeof resData?.sid === 'string' ? resData.sid : undefined,
  };
}

async function dispatchOtp(
  phoneE164: string,
  otp: string,
  channel: OtpChannel
): Promise<ProviderDispatchResult> {
  if (channel === 'call') {
    return await sendViaTwilioVoice(phoneE164, otp);
  }

  if (channel === 'whatsapp') {
    const preferredWhatsApp = Deno.env.get('WHATSAPP_PROVIDER')?.trim().toLowerCase();
    if (preferredWhatsApp === 'meta') {
      return await sendViaMetaWhatsAppCloud(phoneE164, otp);
    }
    if (preferredWhatsApp === 'twilio') {
      return await sendViaTwilio(phoneE164, otp, 'whatsapp');
    }

    if (hasMetaWhatsAppConfig()) {
      return await sendViaMetaWhatsAppCloud(phoneE164, otp);
    }
    if (hasTwilioBaseConfig() && Deno.env.get('TWILIO_WHATSAPP_FROM')?.trim()) {
      return await sendViaTwilio(phoneE164, otp, 'whatsapp');
    }
    throw new HookHttpError(
      500,
      'whatsapp_provider_unconfigured',
      'WhatsApp OTP provider is not configured. Set Meta WhatsApp Cloud API (META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID, META_WHATSAPP_OTP_TEMPLATE_NAME) or Twilio WhatsApp.'
    );
  }

  const preferredProvider = Deno.env.get('SMS_PROVIDER')?.trim().toLowerCase();
  if (preferredProvider === 'startmessaging') {
    return await sendViaStartMessaging(phoneE164, otp);
  }
  if (preferredProvider === 'twilio') {
    return await sendViaTwilio(phoneE164, otp, 'sms');
  }
  if (preferredProvider === 'msg91') {
    return await sendViaMsg91(phoneE164, otp);
  }
  if (preferredProvider === 'fast2sms') {
    return await sendViaFast2Sms(phoneE164, otp);
  }

  if (Deno.env.get('STARTMESSAGING_API_KEY')?.trim()) {
    return await sendViaStartMessaging(phoneE164, otp);
  }

  if (hasTwilioBaseConfig() && Deno.env.get('TWILIO_FROM_NUMBER')?.trim()) {
    return await sendViaTwilio(phoneE164, otp, 'sms');
  }

  if (Deno.env.get('MSG91_AUTH_KEY')?.trim() && Deno.env.get('MSG91_TEMPLATE_ID')?.trim()) {
    return await sendViaMsg91(phoneE164, otp);
  }

  if (Deno.env.get('FAST2SMS_API_KEY')?.trim()) {
    return await sendViaFast2Sms(phoneE164, otp);
  }

  throw new HookHttpError(
    500,
    'sms_provider_unconfigured',
    'SMS OTP provider is not configured. Set StartMessaging (STARTMESSAGING_API_KEY), Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER), MSG91 (MSG91_AUTH_KEY, MSG91_TEMPLATE_ID), or Fast2SMS (FAST2SMS_API_KEY).'
  );
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return errorResponse(405, 'method_not_allowed', 'Method not allowed. Use POST.');
  }

  const hookSecret = Deno.env.get('SEND_SMS_HOOK_SECRET')?.trim();
  if (!hookSecret) {
    console.error('[send-sms-otp] Missing SEND_SMS_HOOK_SECRET environment variable.');
    return errorResponse(
      500,
      'hook_secret_missing',
      'Send SMS Hook is not configured: SEND_SMS_HOOK_SECRET environment variable is missing.'
    );
  }

  try {
    const rawBody = await req.text();
    await verifyStandardWebhookSignature(req, rawBody, hookSecret);

    let payload: SendSmsHookPayload;
    try {
      payload = JSON.parse(rawBody) as SendSmsHookPayload;
    } catch {
      throw new HookHttpError(400, 'invalid_json', 'Request body must be valid JSON.');
    }

    const rawPhone =
      payload.user?.new_phone || payload.user?.phone || payload.sms?.phone || '';
    const phoneE164 = normalizeE164Phone(rawPhone);
    const otp = String(payload.sms?.otp ?? '').trim();
    const rawTopChannel = String(payload.channel ?? '').toLowerCase();
    const rawSmsChannel = String(payload.sms?.channel ?? '').toLowerCase();
    const rawMetaChannel = String(payload.user?.user_metadata?.otp_channel ?? '').toLowerCase();
    const channel: OtpChannel =
      rawTopChannel === 'whatsapp' ||
      rawSmsChannel === 'whatsapp' ||
      rawMetaChannel === 'whatsapp'
        ? 'whatsapp'
        : rawMetaChannel === 'call'
          ? 'call'
          : 'sms';

    if (!phoneE164 || !otp) {
      throw new HookHttpError(
        400,
        'missing_otp_payload',
        'Hook payload must include user.phone (or user.new_phone) and sms.otp.'
      );
    }

    const result = await dispatchOtp(phoneE164, otp, channel);
    console.info(
      `[send-sms-otp] Dispatched ${result.channel} OTP via ${result.provider} to ${maskPhone(phoneE164)}`
    );

    return jsonResponse(
      {
        success: true,
        provider: result.provider,
        channel: result.channel,
        ...(result.messageId ? { message_id: result.messageId } : {}),
      },
      200
    );
  } catch (err: unknown) {
    if (err instanceof HookHttpError) {
      console.error(`[send-sms-otp] ${err.code} (${err.status}): ${err.message}`);
      return errorResponse(err.status, err.code, err.message);
    }
    const message = err instanceof Error ? err.message : 'Unexpected Send SMS Hook error.';
    console.error('[send-sms-otp] Unexpected error:', message);
    return errorResponse(500, 'internal_error', message);
  }
};

// Start Deno HTTP server
if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve(handler);
} else {
  serve(handler);
}
