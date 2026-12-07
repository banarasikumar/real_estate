-- ==============================================================================
-- 00000000000015_fast_inbox_bootstrap_rpc.sql
-- Single-round-trip inbox bootstrap RPC + descending message indexes
-- ==============================================================================

-- 1. Descending composite index for instant latest-N tail reads and upward pagination
CREATE INDEX IF NOT EXISTS idx_messages_conv_created_desc
  ON public.messages (conversation_id, created_at DESC);

-- 2. Partial index for instant per-conversation unread badge counts
CREATE INDEX IF NOT EXISTS idx_messages_conv_unread_fast
  ON public.messages (conversation_id, sender_id)
  WHERE is_read = false;

-- 3. Single-round-trip RPC returning all conversations, unread counts, and the
--    latest `p_msg_limit` chronological messages (with `has_more`) per thread.
CREATE OR REPLACE FUNCTION public.get_inbox_bootstrap(p_msg_limit integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_limit integer := LEAST(GREATEST(COALESCE(p_msg_limit, 30), 1), 100);
  v_result jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object(
      'conversations', '[]'::jsonb,
      'messages_by_conversation', '{}'::jsonb,
      'unread_counts', '{}'::jsonb
    );
  END IF;

  WITH user_convs AS (
    SELECT
      c.id,
      c.property_id,
      c.buyer_id,
      c.owner_id,
      c.last_message,
      c.last_message_at,
      c.created_at,
      c.updated_at
    FROM public.conversations c
    WHERE c.buyer_id = v_uid OR c.owner_id = v_uid
  ),
  conv_tails AS (
    SELECT
      uc.id AS conv_id,
      COALESCE(
        (
          SELECT jsonb_agg(to_jsonb(sub) ORDER BY sub.created_at ASC)
          FROM (
            SELECT
              m.id,
              m.conversation_id,
              m.sender_id,
              m.text,
              m.message_type,
              m.attachments,
              m.client_temp_id,
              m.is_read,
              m.read_at,
              m.delivered_at,
              m.created_at
            FROM public.messages m
            WHERE m.conversation_id = uc.id
            ORDER BY m.created_at DESC
            LIMIT v_limit
          ) sub
        ),
        '[]'::jsonb
      ) AS messages_json,
      EXISTS (
        SELECT 1
        FROM public.messages m2
        WHERE m2.conversation_id = uc.id
        ORDER BY m2.created_at DESC
        OFFSET v_limit
        LIMIT 1
      ) AS has_more,
      (
        SELECT COUNT(*)::integer
        FROM public.messages m3
        WHERE m3.conversation_id = uc.id
          AND m3.sender_id <> v_uid
          AND m3.is_read = false
      ) AS unread_count,
      (
        SELECT m4.created_at
        FROM public.messages m4
        WHERE m4.conversation_id = uc.id
        ORDER BY m4.created_at DESC
        LIMIT 1
      ) AS latest_msg_at
    FROM user_convs uc
  ),
  enriched_convs AS (
    SELECT
      uc.id,
      uc.property_id,
      uc.buyer_id,
      uc.owner_id,
      uc.last_message,
      COALESCE(ct.latest_msg_at, uc.last_message_at) AS effective_last_at,
      uc.created_at,
      uc.updated_at,
      ct.unread_count,
      CASE
        WHEN p.id IS NULL THEN NULL
        ELSE jsonb_build_object(
          'id', p.id,
          'title', p.title,
          'address', p.address,
          'price', p.price,
          'property_media', COALESCE(
            (
              SELECT jsonb_agg(jsonb_build_object('url', pm.url))
              FROM (
                SELECT pm_inner.url
                FROM public.property_media pm_inner
                WHERE pm_inner.property_id = p.id
                ORDER BY pm_inner.is_featured DESC NULLS LAST, pm_inner.display_order ASC NULLS LAST, pm_inner.created_at ASC
                LIMIT 1
              ) pm
            ),
            '[]'::jsonb
          )
        )
      END AS properties,
      CASE
        WHEN bp.id IS NULL THEN NULL
        ELSE jsonb_build_object(
          'id', bp.id,
          'full_name', bp.full_name,
          'avatar_url', bp.avatar_url,
          'phone_number', bp.phone_number
        )
      END AS buyer,
      CASE
        WHEN op.id IS NULL THEN NULL
        ELSE jsonb_build_object(
          'id', op.id,
          'full_name', op.full_name,
          'avatar_url', op.avatar_url,
          'phone_number', op.phone_number
        )
      END AS owner
    FROM user_convs uc
    JOIN conv_tails ct ON ct.conv_id = uc.id
    LEFT JOIN public.properties p ON p.id = uc.property_id
    LEFT JOIN public.profiles bp ON bp.id = uc.buyer_id
    LEFT JOIN public.profiles op ON op.id = uc.owner_id
  )
  SELECT jsonb_build_object(
    'conversations',
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', ec.id,
            'property_id', ec.property_id,
            'buyer_id', ec.buyer_id,
            'owner_id', ec.owner_id,
            'last_message', ec.last_message,
            'last_message_at', ec.effective_last_at,
            'created_at', ec.created_at,
            'updated_at', ec.updated_at,
            'properties', ec.properties,
            'buyer', ec.buyer,
            'owner', ec.owner
          )
          ORDER BY ec.effective_last_at DESC NULLS LAST, ec.created_at DESC
        )
        FROM enriched_convs ec
      ),
      '[]'::jsonb
    ),
    'messages_by_conversation',
    COALESCE(
      (
        SELECT jsonb_object_agg(
          ct.conv_id::text,
          jsonb_build_object(
            'messages', ct.messages_json,
            'has_more', ct.has_more
          )
        )
        FROM conv_tails ct
      ),
      '{}'::jsonb
    ),
    'unread_counts',
    COALESCE(
      (
        SELECT jsonb_object_agg(ct.conv_id::text, ct.unread_count)
        FROM conv_tails ct
      ),
      '{}'::jsonb
    )
  )
  INTO v_result;

  RETURN COALESCE(
    v_result,
    jsonb_build_object(
      'conversations', '[]'::jsonb,
      'messages_by_conversation', '{}'::jsonb,
      'unread_counts', '{}'::jsonb
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_inbox_bootstrap(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_inbox_bootstrap(integer) TO authenticated;
