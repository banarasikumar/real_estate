-- ==============================================================================
-- Migration 00000000000018: Phone / WhatsApp OTP Profile Phone Sync
-- Ensures new accounts created via Supabase Phone / WhatsApp OTP automatically
-- persist `new.phone` into `public.profiles.phone_number` on user creation.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone_number, avatar_url)
  VALUES (
    new.id,
    NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(TRIM(COALESCE(new.phone, new.raw_user_meta_data->>'phone_number', '')), ''),
    NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'avatar_url', '')), '')
  )
  ON CONFLICT (id) DO UPDATE
  SET
    full_name = COALESCE(NULLIF(TRIM(public.profiles.full_name), ''), EXCLUDED.full_name),
    phone_number = COALESCE(NULLIF(TRIM(public.profiles.phone_number), ''), EXCLUDED.phone_number),
    avatar_url = COALESCE(NULLIF(TRIM(public.profiles.avatar_url), ''), EXCLUDED.avatar_url),
    updated_at = NOW();
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
