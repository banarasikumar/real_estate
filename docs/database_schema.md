# Database Schema & Backend Reference (Supabase / PostgreSQL)

> **Last Updated**: December 25, 2026  
> **Source of Truth**: `supabase/migrations/00000000000000` through `00000000000023`  
> **Related Docs**: [System Architecture](./system_architecture.md) · [PROJECT_STATUS](../PROJECT_STATUS.md)

The backend uses Supabase (PostgreSQL + Auth + Storage + Realtime + Deno Edge Functions) with Row Level Security (RLS) enforced at the database layer across all roles (`USER`, `OWNER`, `ADMIN`, `SUPER_ADMIN`).

---

## 1. Migration Index (24 Migrations)

| Migration File | Summary of Changes |
|---|---|
| `00000000000000_initial_schema.sql` | Enums, `profiles` (+ `handle_new_user()` trigger), `properties`, `property_media`, `enquiries`, `saved_properties`, `property_images` storage bucket, initial RLS |
| `00000000000001_realtime_chat.sql` | `conversations` & `messages` tables, indexes, RLS, and `supabase_realtime` publication |
| `00000000000002_property_lifecycle.sql` | Adds `properties.is_approved` (`BOOLEAN`), sets `true` for published rows, ensures `property_images` bucket & storage policies |
| `00000000000003_admin_roles_rls.sql` | `is_admin()`, `is_super_admin()` helpers + Admin/Super Admin RLS across `properties`, `property_media`, `profiles` |
| `00000000000004_enquiries_fix.sql` | Makes `enquiries.user_id` nullable for guest leads; `set_enquiry_owner_id()` trigger; updated `enquiries` RLS |
| `00000000000005_soft_delete_and_owner_delete.sql` | Adds `properties.deleted_at`, soft-delete indexes, and owner `DELETE` RLS policy |
| `00000000000006_realtime_notifications_and_badges.sql` | Adds `profiles.push_token`, `messages.read_at`, `REPLICA IDENTITY FULL`, message update RLS, adds `enquiries` to `supabase_realtime` |
| `00000000000007_message_delivered_status.sql` | Adds `messages.delivered_at`, delivery index, and participant update RLS for delivery/read status |
| `00000000000008_property_coordinates_index.sql` | Composite spatial B-Tree indexes `idx_properties_coordinates` & `idx_properties_status_coordinates` |
| `00000000000009_saved_searches_and_alerts.sql` | Creates `saved_searches` & `notifications` tables, RLS, `REPLICA IDENTITY FULL`, adds both to `supabase_realtime` |
| `00000000000010_multi_unit_complexes.sql` | Adds complex/unit columns to `properties`, `is_complex_owner()` / `is_parent_published()` helpers, updated RLS |
| `00000000000011_search_regions.sql` | Creates `search_regions` (Realtime + Admin RLS), adds `is_verified`, `deed_url`, `verification_notes` to `properties`, seeds 6 regions |
| `00000000000012_property_analytics.sql` | Creates `property_views` table + RLS and `get_owner_dashboard_stats(UUID, INT)` RPC |
| `00000000000013_property_recommendations.sql` | Helper indexes + `get_property_recommendations(UUID, INT, TEXT)` hybrid recommendation RPC |
| `00000000000014_rich_media_chat.sql` | Rich media `messages` columns (`message_type`, `attachments` JSONB, `client_temp_id`), constraints, `is_conversation_participant_text()`, private `chat_attachments` bucket & Storage RLS |
| `00000000000015_fast_inbox_bootstrap_rpc.sql` | Adds composite `idx_messages_conv_created_desc` + partial `idx_messages_conv_unread_fast` indexes and single-round-trip `get_inbox_bootstrap(INT)` RPC |
| `00000000000016_property_rich_media_and_pdp_v2.sql` | Wave M0: adds 4-tier `property_media` columns (`media_kind`, `thumbnail_url`, `room_category`, `duration_sec`, `caption`), India PDP v2 `properties` columns (`virtual_tour_url`, `floor_plan_url`, `rera_id`, `carpet_area_sqft`, `facing`, `possession_status`, `total_floors`, `ownership_type`, `hoa_monthly`), public `50 MB` `property_videos` bucket & Storage RLS |
| `00000000000017_saved_collections.sql` | Creates `saved_collections` & `saved_collection_items` (`property_id TEXT` supporting live UUID and curated listings), user-scoped indexes, and owner RLS policies |
| `00000000000018_phone_auth_profile_sync.sql` | Updates `public.handle_new_user()` trigger to sync `auth.users.phone` into `profiles.phone_number` on signup with idempotent `ON CONFLICT (id) DO UPDATE` |
| `00000000000019_phone_change_profile_sync.sql` | Adds `public.handle_user_phone_updated()` `AFTER UPDATE OF phone` trigger on `auth.users` to keep `profiles.phone_number` synced on `phone_change` OTP, plus self-`INSERT` RLS policy on `profiles` |
| `00000000000020_property_filter_attributes.sql` | Adds structured Rent & Sale Pro Filter columns on `properties` (`amenities`, `pet_policy`, `space_type`, `available_from`, `parking_spaces`, `year_built`, `zero_brokerage`, `short_term_lease`, `special_offer`), check constraints, and GIN/B-tree filter indexes |
| `00000000000021_phone_email_verification_bridge.sql` | Adds `public.phone_email_consumed_tokens` replay-protection table (`service_role` only) and `public.find_auth_user_by_phone(TEXT)` `SECURITY DEFINER` lookup RPC for `verify-phone-email-otp` |
| `00000000000022_whatsapp_webhook_messages.sql` | Creates `public.whatsapp_webhook_events` storing inbound Meta WhatsApp Cloud API messages (deduplicated on `meta_message_id`) and delivery status updates pushed to `whatsapp-webhook` |
| `00000000000023_whatsapp_auth_challenges.sql` | Creates `service_role`-only `public.whatsapp_auth_challenges` table supporting reverse WhatsApp token verification (`signin`, `phone_change`) with status & expiry indexes |

---

## 2. Enums

- `user_role`: `'USER'`, `'OWNER'`, `'ADMIN'`, `'SUPER_ADMIN'`
- `subscription_tier`: `'FREE'`, `'PRO'`, `'ENTERPRISE'`
- `property_type`: `'APARTMENT'`, `'HOUSE'`, `'VILLA'`, `'COMMERCIAL'`
- `listing_type`: `'SALE'`, `'RENT'`
- `furnishing_status`: `'FURNISHED'`, `'SEMI_FURNISHED'`, `'UNFURNISHED'`
- `property_status`: `'DRAFT'`, `'PENDING_APPROVAL'`, `'PUBLISHED'`, `'PAUSED'`, `'REJECTED'`, `'SOLD_RENTED'`
- `media_type`: `'IMAGE'`, `'VIDEO'`
- `enquiry_status`: `'NEW'`, `'READ'`, `'RESPONDED'`, `'CLOSED'`

---

## 3. Tables Reference

### `profiles`
Extends `auth.users(id)` (auto-created via `on_auth_user_created` -> `handle_new_user()` trigger).
- **Columns**: `id` (UUID PK), `full_name`, `phone_number`, `role` (`user_role`, default `'USER'`), `subscription` (`subscription_tier`, default `'FREE'`), `company_name`, `avatar_url`, `push_token` (added in `000006`), `created_at`, `updated_at`.

### `properties`
Core listings table (supports standalone listings, multi-unit towers, child units, soft delete, admin deed verification, and India PDP v2 specs).
- **Base Columns**: `id` (UUID PK), `owner_id` (FK -> `profiles.id`), `title`, `description`, `prop_type` (`property_type`), `list_type` (`listing_type`), `price`, `area_sqft`, `bedrooms`, `bathrooms`, `furnishing` (`furnishing_status`), `address`, `city`, `state`, `zip_code`, `latitude`, `longitude`, `status` (`property_status`, default `'DRAFT'`), `created_at`, `updated_at`.
- **Lifecycle & Verification (`000002`, `000005`, `000011`)**: `is_approved` (`BOOLEAN`), `deleted_at` (`TIMESTAMPTZ`), `is_verified` (`BOOLEAN`), `deed_url` (`TEXT`), `verification_notes` (`TEXT`).
- **Multi-Unit Complexes (`000010`)**: `parent_property_id` (self-FK -> `properties.id`), `is_complex` (`BOOLEAN`), `complex_name` (`TEXT`), `total_units` (`INT`), `footprint_polygon` (`JSONB`), `unit_number` (`TEXT`), `floor_number` (`INT`), `availability_status` (`'AVAILABLE' | 'RESERVED' | 'SOLD' | 'RENTED'`).
- **India PDP v2 & Rich Media URLs (`000016`)**: `virtual_tour_url` (`TEXT`), `floor_plan_url` (`TEXT`), `rera_id` (`TEXT`), `carpet_area_sqft` (`NUMERIC`), `facing` (`TEXT`), `possession_status` (`TEXT`), `total_floors` (`INT`), `ownership_type` (`TEXT`), `hoa_monthly` (`NUMERIC`). *(Note: `packages/api/src/properties.ts` handles PostgreSQL `42703` undefined-column fallback if querying an un-migrated target instance.)*
- **Structured Rent & Sale Pro Filter Attributes (`000020`)**: `amenities` (`TEXT[]` + GIN index), `pet_policy` (`'ALLOWED' | 'NO_PETS'`), `space_type` (`'ENTIRE_HOME' | 'PRIVATE_ROOM'`), `available_from` (`DATE`), `parking_spaces` (`INT`), `year_built` (`INT`), `zero_brokerage` (`BOOLEAN`), `short_term_lease` (`BOOLEAN`), `special_offer` (`TEXT`), plus B-tree indexes on `furnishing`, `possession_status`, `hoa_monthly`, and `area_sqft`.

### `property_media`
- **Columns**: `id` (UUID PK), `property_id` (FK -> `properties.id`), `url`, `type` (`media_type`), `is_featured`, `display_order`, `created_at`.
- **Wave M0 Rich Media (`000016`)**: `media_kind` (`'PHOTO' | 'VIDEO' | 'PANORAMA_360' | 'FLOOR_PLAN'`, default `'PHOTO'`), `thumbnail_url` (`TEXT`), `room_category` (`TEXT`), `duration_sec` (`INT`), `caption` (`TEXT`). *(Note: `VIDEO` rows also store canonical YouTube Shorts URLs `https://www.youtube.com/shorts/<id>` directly from `owner-app` without requiring Storage upload.)*

### `enquiries`
- **Columns**: `id` (UUID PK), `property_id` (FK -> `properties.id`), `user_id` (nullable FK -> `profiles.id` for guest leads; auto-populated by `trg_set_enquiry_owner_id`), `owner_id` (FK -> `profiles.id`), `message`, `status` (`enquiry_status`), `created_at`, `updated_at`.

### `saved_properties`
- **Columns**: `id` (UUID PK), `user_id` (FK -> `profiles.id`), `property_id` (FK -> `properties.id`), `created_at`. Unique `(user_id, property_id)`.

### `saved_collections` & `saved_collection_items` (`000017`)
- **`saved_collections`**: `id` (UUID PK), `user_id` (FK -> `profiles.id`), `name` (`TEXT`), `accent_color` (`TEXT`, nullable), `created_at`, `updated_at`.
- **`saved_collection_items`**: `id` (UUID PK), `collection_id` (FK -> `saved_collections.id`), `user_id` (FK -> `profiles.id`), `property_id` (`TEXT` supporting both UUID database listings and curated listings), `created_at`. Unique `(collection_id, property_id)`. *(Client wrapper [`collections.ts`](../packages/api/src/collections.ts) surfaces `tableUnavailable` on `42P01`/`PGRST205` so `user-app` transparently falls back to device persistence until migration `000017` is applied.)*

### `conversations` & `messages` (Realtime Chat)
- **`conversations`**: `id` (UUID PK), `property_id` (FK -> `properties.id`), `buyer_id` (FK -> `profiles.id`), `owner_id` (FK -> `profiles.id`), `last_message`, `last_message_at`, `created_at`, `updated_at`. Unique `(property_id, buyer_id)`.
- **`messages`**: `id` (UUID PK), `conversation_id` (FK -> `conversations.id`), `sender_id` (FK -> `profiles.id`), `text` (`TEXT NOT NULL DEFAULT ''`), `message_type` (`'TEXT' | 'IMAGE' | 'AUDIO' | 'DOCUMENT' | 'MIXED'`, `000014`), `attachments` (`JSONB NOT NULL DEFAULT '[]'`, `000014`), `client_temp_id` (`TEXT`, `000014`), `is_read`, `read_at` (`000006`), `delivered_at` (`000007`), `created_at`. (`REPLICA IDENTITY FULL`, check enforces non-empty `text` or non-empty `attachments`).

### `saved_searches` & `notifications` (`000009`)
- **`saved_searches`**: `id` (UUID PK), `user_id` (FK -> `profiles.id`), `name`, `search_query`, `region_id`, `filters` (`JSONB`), `boundary` (`JSONB`), `notification_frequency` (`'INSTANT' | 'DAILY' | 'NEVER'`), `alert_new_listings`, `alert_price_drops`, `new_matches_count`, `created_at`, `updated_at`.
- **`notifications`**: `id` (UUID PK), `user_id` (FK -> `profiles.id`), `title`, `body`, `type` (`'NEW_MATCH' | 'PRICE_DROP' | 'TOUR_REQUEST' | 'MESSAGE' | 'SYSTEM'`), `property_id` (FK -> `properties.id`), `saved_search_id` (FK -> `saved_searches.id`), `is_read`, `data` (`JSONB`), `created_at`.

### `search_regions` (`000011`)
- **Columns**: `id` (UUID PK), `slug` (UNIQUE), `name`, `city`, `state`, `center_lat`, `center_lng`, `zoom`, `boundary_polygon` (`JSONB`), `is_active`, `created_at`, `updated_at`.
- **Seeded Slugs**: `los-angeles`, `new-york`, `mumbai`, `bangalore`, `delhi`, `goa` (Ranchi is additionally defined in client `searchRegions.ts` and can be managed via `admin-panel`).

### `property_views` (`000012`)
- **Columns**: `id` (UUID PK), `property_id` (FK -> `properties.id`), `viewer_id` (nullable FK -> `profiles.id`), `device_type` (default `'mobile'`), `source` (default `'organic_search'`), `created_at`.

---

## 4. Stored Functions (RPCs) & Edge Functions

### PostgreSQL Functions
| Function | Purpose |
|---|---|
| `public.handle_new_user()` | Trigger function creating/syncing `profiles` rows (`full_name`, `phone_number`, `avatar_url`, `role`) on `auth.users` insert |
| `public.handle_user_phone_updated()` | Trigger function syncing `profiles.phone_number` on `auth.users.phone` updates (`phone_change` OTP) |
| `public.is_admin()` / `public.is_super_admin()` | `SECURITY DEFINER` role checks for RLS |
| `public.set_enquiry_owner_id()` | Trigger auto-populating `owner_id` (from `properties`) and `user_id` (`auth.uid()`) on enquiry insert |
| `public.is_complex_owner(UUID)` / `public.is_parent_published(UUID)` | Non-recursive `SECURITY DEFINER` helpers for multi-unit complex child rows |
| `public.is_conversation_participant_text(TEXT)` | Regex-guarded `SECURITY DEFINER` Storage RLS helper checking whether `auth.uid()` is `buyer_id` or `owner_id` on the folder's `conversations.id` (`000014`) |
| `public.get_owner_dashboard_stats(p_owner_id UUID, p_days INT)` | Returns JSON KPIs (`total_views`, `unique_viewers`, `total_saves`, `total_enquiries`, `conversion_rate`, `views_change_pct`), daily `time_series`, 5-stage `funnel`, `top_properties`, and `market_comparison` |
| `public.get_property_recommendations(p_user_id UUID, p_limit INT, p_city TEXT)` | Hybrid recommender combining **40% Collaborative Filtering** (peer views), **40% Content Similarity** (price band, property type, city), and **20% Popularity** (or 70% Content / 30% Popularity when no peer history exists; popularity fallback for cold start) |
| `public.get_inbox_bootstrap(p_msg_limit INT)` | Single-round-trip `SECURITY INVOKER` RPC returning all participant conversations, unread counts, and the latest chronological message tails (`has_more`) |
| `public.find_auth_user_by_phone(p_phone TEXT)` | `SECURITY DEFINER` (`service_role` only) O(1) lookup of active `auth.users` rows by E.164 phone (with or without leading `+`) |

### Deno Edge Function: `match-saved-searches`
- **Path**: [`supabase/functions/match-saved-searches/index.ts`](../supabase/functions/match-saved-searches/index.ts)
- **Trigger**: `properties` `INSERT` and `UPDATE` webhook payloads.
- **Behavior**: Evaluates listing attributes against saved `filters`, applies Jordan-curve ray-casting (`isPointInRing`) against GeoJSON / coordinate array boundaries, writes `notifications`, increments `new_matches_count`, and dispatches Expo Push notifications.

### Deno Edge Function: `send-sms-otp`
- **Path**: [`supabase/functions/send-sms-otp/index.ts`](../supabase/functions/send-sms-otp/index.ts)
- **Trigger**: Supabase Auth `[auth.hook.send_sms]` webhook (Standard Webhooks HMAC-SHA256 verified via `SEND_SMS_HOOK_SECRET`).
- **Behavior**: Dispatches 6-digit OTPs via StartMessaging (`POST https://api.startmessaging.com/otp/send`), MSG91, Twilio, or Fast2SMS for SMS, via Meta WhatsApp Cloud API (`sendViaMetaWhatsAppCloud`) or Twilio for WhatsApp (`channel: 'whatsapp'`), and via Twilio Voice for voice fallback.

### Deno Edge Function: `whatsapp-webhook`
- **Path**: [`supabase/functions/whatsapp-webhook/index.ts`](../supabase/functions/whatsapp-webhook/index.ts)
- **Trigger**: Meta WhatsApp Cloud API Webhook (`GET` `hub.challenge` verification via `META_WHATSAPP_WEBHOOK_VERIFY_TOKEN` and `POST` incoming `messages` / `statuses` events, verified via `META_APP_SECRET` / `X-Hub-Signature-256`).
- **Behavior**: Persists incoming WhatsApp user messages (deduplicated on `meta_message_id`) and delivery status updates into `public.whatsapp_webhook_events`, matches reverse WhatsApp verification tokens (`ABODE-...`) in `public.whatsapp_auth_challenges`, and sends a free 24h-window confirmation reply.

### Deno Edge Function: `whatsapp-auth`
- **Path**: [`supabase/functions/whatsapp-auth/index.ts`](../supabase/functions/whatsapp-auth/index.ts)
- **Trigger**: Client apps (`@repo/api` `startWhatsappVerification` / `pollWhatsappVerification`) for reverse WhatsApp sign-in and `phone_change` verification.
- **Behavior**: Issues single-use 5-minute `whatsapp_auth_challenges` (`wa.me` deep link) and exchanges Meta-webhook-verified challenges for a Supabase Auth session (`signin`) or verified phone update (`phone_change`).

---

## 5. RLS, Storage & Realtime Summary

- **Storage Buckets**:
  - `property_images` (public read, owner/admin write).
  - `property_videos` (`public = true`, `50 MB` / `52428800` bytes cap, explicit MIME allowlist for `video/mp4`, `video/quicktime`, `video/webm`; public `SELECT`, authenticated `INSERT` / `UPDATE` / `DELETE` RLS policies added in `000016`).
  - `chat_attachments` (`public = false`, `15 MB` file limit, explicit MIME allowlist for JPEG/PNG/WebP/HEIC, M4A/AAC/WAV/MP3/WebM/OGG, and PDF/DOC/DOCX/XLS/XLSX; `SELECT`/`INSERT` RLS scoped via `is_conversation_participant_text((storage.foldername(name))[1])`; `DELETE` allowed for uploader `owner = auth.uid()`).
- **Realtime Enabled Tables** (`supabase_realtime` publication): `conversations`, `messages`, `enquiries`, `saved_searches`, `notifications`, `search_regions`.
- **RLS Highlights**:
  - Public read on `PUBLISHED` properties (and child units of published complexes), `profiles`, and `search_regions`.
  - Owners manage only their own properties, complex child units, and received enquiries/views.
  - Admins (`ADMIN`, `SUPER_ADMIN`) can view/moderate all properties, media, and `search_regions`; `SUPER_ADMIN` can update user roles on `profiles`.
  - Authenticated/guest inserts allowed on `enquiries` and `property_views`; participants only on `conversations` and `messages`; owner-scoped on `saved_searches`, `notifications`, `saved_collections`, and `saved_collection_items`.
