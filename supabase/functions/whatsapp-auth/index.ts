// Supabase Edge Function: whatsapp-auth
// Issues single-use reverse WhatsApp verification challenges (`start`) and
// exchanges Meta-webhook-verified challenges for a Supabase session or phone update (`complete`).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';

type VerificationMode = 'signin' | 'phone_change';

interface StartRequestBody {
  action: 'start';
  mode?: VerificationMode;
  expectedPhoneE164?: string | null;
}

interface CompleteRequestBody {
  action: 'complete';
  challengeId?: string;
  pollSecret?: string;
}

type RequestBody = StartRequestBody | CompleteRequestBody;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const CHALLENGE_TTL_SECONDS = 300;
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INTERNAL_PHONE_EMAIL_DOMAIN = 'phone.abodeme.internal';
const textEncoder = new TextEncoder();

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomCodeSegment(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return out;
}

function generateVerificationCode(): string {
  return `ABODE-${randomCodeSegment(4)}-${randomCodeSegment(4)}`;
}

function generatePollSecret(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizePhoneE164(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  const e164 = `+${digits}`;
  return /^\+[1-9]\d{6,14}$/.test(e164) ? e164 : null;
}

function getBusinessPhoneConfig() {
  const raw = (Deno.env.get('META_WHATSAPP_BUSINESS_PHONE') ?? '+919709688237').trim();
  const digits = raw.replace(/\D/g, '') || '919709688237';
  const display =
    digits === '919709688237' ? '+91 97096 88237' : `+${digits}`;
  return { digits, e164: `+${digits}`, display };
}

function createClients() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey;
  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    throw new Error('Missing Supabase environment configuration');
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return { admin, anon };
}

function extractBearerJwt(req: Request): string | null {
  const authHeader = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

async function findAuthUserByPhone(
  admin: ReturnType<typeof createClient>,
  phoneE164: string,
): Promise<{ id: string; phone: string | null; email: string | null } | null> {
  const { data, error } = await admin.rpc('find_auth_user_by_phone', {
    p_phone: phoneE164,
  });
  if (error) {
    console.error('[whatsapp-auth] find_auth_user_by_phone error', error);
    throw new Error('Failed to query user by phone');
  }
  if (!Array.isArray(data) || data.length === 0) return null;
  return data[0] as { id: string; phone: string | null; email: string | null };
}

async function handleStart(
  req: Request,
  body: StartRequestBody,
  admin: ReturnType<typeof createClient>,
): Promise<Response> {
  const mode: VerificationMode = body.mode === 'phone_change' ? 'phone_change' : 'signin';
  const expectedPhone = normalizePhoneE164(body.expectedPhoneE164);
  if (body.expectedPhoneE164 && !expectedPhone) {
    return jsonResponse(400, { error: 'invalid_phone_format' });
  }

  let userId: string | null = null;
  if (mode === 'phone_change') {
    const jwt = extractBearerJwt(req);
    if (!jwt) {
      return jsonResponse(401, { error: 'unauthorized' });
    }
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user) {
      return jsonResponse(401, { error: 'invalid_session' });
    }
    userId = userData.user.id;

    if (expectedPhone) {
      const existingOwner = await findAuthUserByPhone(admin, expectedPhone);
      if (existingOwner && existingOwner.id !== userId) {
        return jsonResponse(409, { error: 'phone_already_in_use' });
      }
    }
  }

  const verificationCode = generateVerificationCode();
  const pollSecret = generatePollSecret();
  const [tokenHash, pollSecretHash] = await Promise.all([
    sha256Hex(verificationCode),
    sha256Hex(pollSecret),
  ]);
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_SECONDS * 1000).toISOString();

  const { data: inserted, error: insertError } = await admin
    .from('whatsapp_auth_challenges')
    .insert({
      token_hash: tokenHash,
      poll_secret_hash: pollSecretHash,
      mode,
      expected_phone_e164: expectedPhone,
      user_id: userId,
      status: 'pending',
      expires_at: expiresAt,
    })
    .select('id, expires_at')
    .single();

  if (insertError || !inserted) {
    console.error('[whatsapp-auth] Failed to create challenge', insertError);
    return jsonResponse(500, { error: 'challenge_create_failed' });
  }

  const biz = getBusinessPhoneConfig();
  const prefillText = `Verify my AbodeMe account: ${verificationCode}`;
  const whatsappUrl = `https://wa.me/${biz.digits}?text=${encodeURIComponent(prefillText)}`;

  return jsonResponse(200, {
    challengeId: inserted.id,
    pollSecret,
    verificationCode,
    whatsappUrl,
    businessPhone: biz.display,
    expiresAt: inserted.expires_at,
    expiresInSeconds: CHALLENGE_TTL_SECONDS,
  });
}

async function handleComplete(
  req: Request,
  body: CompleteRequestBody,
  admin: ReturnType<typeof createClient>,
  anon: ReturnType<typeof createClient>,
): Promise<Response> {
  const challengeId = (body.challengeId ?? '').trim();
  const pollSecret = (body.pollSecret ?? '').trim();
  if (!challengeId || !pollSecret) {
    return jsonResponse(400, { error: 'missing_challenge_credentials' });
  }

  const { data: challenge, error: fetchError } = await admin
    .from('whatsapp_auth_challenges')
    .select('*')
    .eq('id', challengeId)
    .maybeSingle();

  if (fetchError || !challenge) {
    return jsonResponse(404, { error: 'challenge_not_found' });
  }

  const providedHash = await sha256Hex(pollSecret);
  if (!timingSafeEqual(providedHash, String(challenge.poll_secret_hash))) {
    return jsonResponse(403, { error: 'invalid_poll_secret' });
  }

  const nowMs = Date.now();
  const expiresMs = new Date(String(challenge.expires_at)).getTime();
  if (challenge.status === 'pending' && (!Number.isFinite(expiresMs) || expiresMs <= nowMs)) {
    await admin
      .from('whatsapp_auth_challenges')
      .update({ status: 'expired' })
      .eq('id', challengeId)
      .eq('status', 'pending');
    return jsonResponse(200, { status: 'expired' });
  }

  if (challenge.status !== 'verified') {
    return jsonResponse(200, {
      status: challenge.status,
      verifiedPhone: challenge.verified_phone_e164 ?? null,
    });
  }

  const verifiedPhone = normalizePhoneE164(challenge.verified_phone_e164);
  if (!verifiedPhone) {
    return jsonResponse(500, { error: 'missing_verified_phone' });
  }

  if (challenge.mode === 'phone_change') {
    const jwt = extractBearerJwt(req);
    if (!jwt) {
      return jsonResponse(401, { error: 'unauthorized' });
    }
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt);
    if (userErr || !userData.user || userData.user.id !== challenge.user_id) {
      return jsonResponse(401, { error: 'session_mismatch' });
    }

    const existingOwner = await findAuthUserByPhone(admin, verifiedPhone);
    if (existingOwner && existingOwner.id !== challenge.user_id) {
      await admin
        .from('whatsapp_auth_challenges')
        .update({ status: 'consumed', consumed_at: new Date().toISOString() })
        .eq('id', challengeId)
        .eq('status', 'verified');
      return jsonResponse(409, { error: 'phone_already_in_use' });
    }

    const { data: claimed } = await admin
      .from('whatsapp_auth_challenges')
      .update({ status: 'consumed', consumed_at: new Date().toISOString() })
      .eq('id', challengeId)
      .eq('status', 'verified')
      .select('id')
      .maybeSingle();

    if (!claimed) {
      return jsonResponse(200, { status: 'consumed' });
    }

    const { error: updateAuthErr } = await admin.auth.admin.updateUserById(
      String(challenge.user_id),
      { phone: verifiedPhone, phone_confirm: true },
    );
    if (updateAuthErr) {
      console.error('[whatsapp-auth] phone_change auth update failed', updateAuthErr);
      return jsonResponse(409, { error: updateAuthErr.message || 'phone_update_failed' });
    }

    await admin
      .from('profiles')
      .update({ phone_number: verifiedPhone, updated_at: new Date().toISOString() })
      .eq('id', String(challenge.user_id));

    return jsonResponse(200, {
      status: 'verified',
      mode: 'phone_change',
      verifiedPhone,
    });
  }

  // mode === 'signin': atomically claim challenge first
  const { data: claimed } = await admin
    .from('whatsapp_auth_challenges')
    .update({ status: 'consumed', consumed_at: new Date().toISOString() })
    .eq('id', challengeId)
    .eq('status', 'verified')
    .select('id')
    .maybeSingle();

  if (!claimed) {
    return jsonResponse(200, { status: 'consumed' });
  }

  const digits = verifiedPhone.replace(/\D/g, '');
  const fallbackBridgeEmail = `wa_${digits}@${INTERNAL_PHONE_EMAIL_DOMAIN}`;

  let existingUser = await findAuthUserByPhone(admin, verifiedPhone);
  let targetUserId: string;
  let sessionEmail: string;

  if (!existingUser) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      phone: verifiedPhone,
      phone_confirm: true,
      email: fallbackBridgeEmail,
      email_confirm: true,
      user_metadata: {
        auth_channel: 'whatsapp_reverse',
      },
    });
    if (createErr || !created.user) {
      console.error('[whatsapp-auth] createUser failed', createErr);
      return jsonResponse(500, { error: 'user_creation_failed' });
    }
    targetUserId = created.user.id;
    sessionEmail = created.user.email || fallbackBridgeEmail;
  } else {
    targetUserId = existingUser.id;
    sessionEmail = existingUser.email || fallbackBridgeEmail;
    const updatePayload: { phone_confirm: boolean; email?: string; email_confirm?: boolean } = {
      phone_confirm: true,
    };
    if (!existingUser.email) {
      updatePayload.email = fallbackBridgeEmail;
      updatePayload.email_confirm = true;
    }
    await admin.auth.admin.updateUserById(targetUserId, updatePayload);
  }

  const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: sessionEmail,
  });
  const hashedToken = linkData?.properties?.hashed_token;
  if (linkErr || !hashedToken) {
    console.error('[whatsapp-auth] generateLink failed', linkErr);
    return jsonResponse(500, { error: 'session_mint_failed' });
  }

  const { data: otpData, error: otpErr } = await anon.auth.verifyOtp({
    token_hash: hashedToken,
    type: 'magiclink',
  });
  if (otpErr || !otpData.session) {
    console.error('[whatsapp-auth] verifyOtp(magiclink) failed', otpErr);
    return jsonResponse(500, { error: 'session_exchange_failed' });
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('full_name')
    .eq('id', targetUserId)
    .maybeSingle();

  const isNewUser = !String(profile?.full_name ?? '').trim();

  return jsonResponse(200, {
    status: 'verified',
    mode: 'signin',
    verifiedPhone,
    isNewUser,
    session: {
      access_token: otpData.session.access_token,
      refresh_token: otpData.session.refresh_token,
    },
    user: otpData.user,
  });
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'method_not_allowed' });
  }

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return jsonResponse(400, { error: 'invalid_json' });
  }

  try {
    const { admin, anon } = createClients();
    if (body.action === 'start') {
      return await handleStart(req, body, admin);
    }
    if (body.action === 'complete') {
      return await handleComplete(req, body, admin, anon);
    }
    return jsonResponse(400, { error: 'unsupported_action' });
  } catch (err) {
    console.error('[whatsapp-auth] Unhandled error', err);
    return jsonResponse(500, { error: 'internal_error' });
  }
}

if (import.meta.main) {
  Deno.serve(handler);
}
