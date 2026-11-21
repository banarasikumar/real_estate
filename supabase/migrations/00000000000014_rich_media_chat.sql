-- ==============================================================================
-- 00000000000014_rich_media_chat.sql
-- Phase 6: Rich Media Chat (Images, Voice Notes, PDF/Office Documents)
-- ==============================================================================

-- 1. Upgrade public.messages schema for rich media attachments
ALTER TABLE public.messages
  ALTER COLUMN text SET DEFAULT '';

ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'TEXT',
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS client_temp_id TEXT DEFAULT NULL;

-- Ensure existing rows adhere cleanly
UPDATE public.messages
SET text = ''
WHERE text IS NULL;

-- Drop constraints first for idempotent re-runs
ALTER TABLE public.messages
  DROP CONSTRAINT IF EXISTS messages_message_type_check,
  DROP CONSTRAINT IF EXISTS messages_attachments_is_array_check,
  DROP CONSTRAINT IF EXISTS messages_content_or_attachment_check;

ALTER TABLE public.messages
  ADD CONSTRAINT messages_message_type_check
    CHECK (message_type IN ('TEXT', 'IMAGE', 'AUDIO', 'DOCUMENT', 'MIXED')),
  ADD CONSTRAINT messages_attachments_is_array_check
    CHECK (jsonb_typeof(attachments) = 'array'),
  ADD CONSTRAINT messages_content_or_attachment_check
    CHECK (length(btrim(text)) > 0 OR jsonb_array_length(attachments) > 0);

-- Partial indexes for media filtering and optimistic reconciliation
CREATE INDEX IF NOT EXISTS idx_messages_has_attachments
  ON public.messages (conversation_id, created_at DESC)
  WHERE jsonb_array_length(attachments) > 0;

CREATE INDEX IF NOT EXISTS idx_messages_client_temp_id
  ON public.messages (conversation_id, client_temp_id)
  WHERE client_temp_id IS NOT NULL;

-- 2. Safe participant helper for Storage RLS (guards against malformed non-UUID folder names)
CREATE OR REPLACE FUNCTION public.is_conversation_participant_text(p_conv_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
BEGIN
  IF p_conv_id IS NULL OR NOT (p_conv_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.conversations c
    WHERE c.id = p_conv_id::uuid
      AND (c.buyer_id = auth.uid() OR c.owner_id = auth.uid())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_conversation_participant_text(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_conversation_participant_text(TEXT) TO authenticated;

-- 3. Private Storage Bucket 'chat_attachments' (15 MB limit, explicit allowlist)
DO $$
DECLARE
  v_allowed_mimes TEXT[] := ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif',
    'audio/mp4',
    'audio/x-m4a',
    'audio/m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/mpeg',
    'audio/webm',
    'audio/ogg',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets WHERE id = 'chat_attachments'
  ) THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('chat_attachments', 'chat_attachments', false, 15728640, v_allowed_mimes);
  ELSE
    UPDATE storage.buckets
    SET public = false,
        file_size_limit = 15728640,
        allowed_mime_types = v_allowed_mimes
    WHERE id = 'chat_attachments';
  END IF;
END $$;

-- 4. Storage RLS Policies scoped to conversation participants
DROP POLICY IF EXISTS "Conversation participants read chat attachments" ON storage.objects;
CREATE POLICY "Conversation participants read chat attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat_attachments'
  AND public.is_conversation_participant_text((storage.foldername(name))[1])
);

DROP POLICY IF EXISTS "Conversation participants upload chat attachments" ON storage.objects;
CREATE POLICY "Conversation participants upload chat attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'chat_attachments'
  AND public.is_conversation_participant_text((storage.foldername(name))[1])
);

DROP POLICY IF EXISTS "Uploaders delete own chat attachments" ON storage.objects;
CREATE POLICY "Uploaders delete own chat attachments"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'chat_attachments'
  AND owner = auth.uid()
  AND public.is_conversation_participant_text((storage.foldername(name))[1])
);
