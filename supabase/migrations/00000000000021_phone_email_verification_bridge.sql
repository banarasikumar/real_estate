-- ==============================================================================
-- Migration 00000000000021: Phone.Email Verification Bridge & Replay Guard
-- Supports server-side Phone.Email token/URL verification and O(1) lookup of
-- existing auth.users rows by E.164 phone (with or without leading '+').
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.phone_email_consumed_tokens (
  token_hash TEXT PRIMARY KEY,
  phone_e164 TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('signin', 'phone_change')),
  user_id UUID NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phone_email_consumed_tokens_consumed_at
  ON public.phone_email_consumed_tokens (consumed_at DESC);

ALTER TABLE public.phone_email_consumed_tokens ENABLE ROW LEVEL SECURITY;

-- Service-role only table: explicitly revoke access from public/anon/authenticated.
REVOKE ALL ON TABLE public.phone_email_consumed_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.phone_email_consumed_tokens TO service_role;

-- O(1) lookup helper for Edge Functions so Phone.Email sign-in & phone_change
-- never rely on paginated auth.admin.listUsers().
CREATE OR REPLACE FUNCTION public.find_auth_user_by_phone(p_phone TEXT)
RETURNS TABLE (
  id UUID,
  phone TEXT,
  email TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
DECLARE
  digits_only TEXT;
  e164_phone TEXT;
BEGIN
  digits_only := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  IF digits_only = '' THEN
    RETURN;
  END IF;

  e164_phone := '+' || digits_only;

  RETURN QUERY
  SELECT
    u.id,
    u.phone::TEXT,
    u.email::TEXT
  FROM auth.users AS u
  WHERE u.deleted_at IS NULL
    AND (
      u.phone = e164_phone
      OR u.phone = digits_only
    )
  ORDER BY u.created_at ASC
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.find_auth_user_by_phone(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_auth_user_by_phone(TEXT) TO service_role;
