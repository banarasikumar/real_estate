-- ==============================================================================
-- Migration 00000000000019: Phone Change Profile Sync & Self-Insert RLS
-- Keeps public.profiles.phone_number atomically synced when auth.users.phone
-- changes via phone_change OTP verification, and allows users to insert their
-- own missing profile row safely under RLS.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.handle_user_phone_updated()
RETURNS trigger AS $$
DECLARE
  normalized_phone TEXT;
BEGIN
  IF NEW.phone IS DISTINCT FROM OLD.phone THEN
    normalized_phone := NULLIF(TRIM(COALESCE(NEW.phone, '')), '');

    INSERT INTO public.profiles (id, full_name, phone_number, avatar_url)
    VALUES (
      NEW.id,
      NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
      normalized_phone,
      NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')), '')
    )
    ON CONFLICT (id) DO UPDATE
    SET
      phone_number = COALESCE(normalized_phone, public.profiles.phone_number),
      updated_at = NOW();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_phone_updated ON auth.users;
CREATE TRIGGER on_auth_user_phone_updated
  AFTER UPDATE OF phone ON auth.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.handle_user_phone_updated();

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);
