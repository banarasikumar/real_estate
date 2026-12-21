-- ==============================================================================
-- Migration 00000000000023: Reverse WhatsApp Verification Challenges
-- Supports inbound WhatsApp token verification ("Tap -> Send Code -> Verified")
-- for sign-in, sign-up, and verified phone number changes.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_auth_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  poll_secret_hash TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('signin', 'phone_change')),
  expected_phone_e164 TEXT NULL,
  verified_phone_e164 TEXT NULL,
  user_id UUID NULL,
  meta_message_id TEXT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'consumed', 'mismatch', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ NULL,
  consumed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_auth_challenges_status_expires
  ON public.whatsapp_auth_challenges (status, expires_at);

CREATE INDEX IF NOT EXISTS idx_whatsapp_auth_challenges_created_at
  ON public.whatsapp_auth_challenges (created_at DESC);

ALTER TABLE public.whatsapp_auth_challenges ENABLE ROW LEVEL SECURITY;

-- Service-role only table: revoke all access from client roles.
REVOKE ALL ON TABLE public.whatsapp_auth_challenges FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.whatsapp_auth_challenges TO service_role;
