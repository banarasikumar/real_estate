-- ==============================================================================
-- Migration 00000000000022: Meta WhatsApp Cloud API Webhook Events
-- Stores inbound WhatsApp user messages and outbound delivery status updates
-- pushed by Meta to the `whatsapp-webhook` Supabase Edge Function.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (event_type IN ('message', 'status', 'other')),
  meta_message_id TEXT NULL,
  waba_id TEXT NULL,
  phone_number_id TEXT NULL,
  display_phone_number TEXT NULL,
  direction TEXT NOT NULL DEFAULT 'inbound' CHECK (direction IN ('inbound', 'outbound', 'status')),
  from_phone TEXT NULL,
  to_phone TEXT NULL,
  contact_name TEXT NULL,
  message_type TEXT NULL,
  message_text TEXT NULL,
  delivery_status TEXT NULL,
  meta_timestamp TIMESTAMPTZ NULL,
  raw_payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Deduplicate Meta webhook retries for the same inbound message ID.
CREATE UNIQUE INDEX IF NOT EXISTS idx_whatsapp_webhook_events_inbound_dedupe
  ON public.whatsapp_webhook_events (meta_message_id)
  WHERE event_type = 'message' AND meta_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_whatsapp_webhook_events_received_at
  ON public.whatsapp_webhook_events (received_at DESC);

CREATE INDEX IF NOT EXISTS idx_whatsapp_webhook_events_from_phone
  ON public.whatsapp_webhook_events (from_phone, received_at DESC);

ALTER TABLE public.whatsapp_webhook_events ENABLE ROW LEVEL SECURITY;

-- Service-role only table: revoke public/client access so user phone numbers
-- and message payloads are never exposed via anon or authenticated API roles.
REVOKE ALL ON TABLE public.whatsapp_webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.whatsapp_webhook_events TO service_role;
