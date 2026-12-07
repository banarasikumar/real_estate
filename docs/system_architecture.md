# System Architecture

> **Last Updated**: December 7, 2026  
> **Related Docs**: [README](../README.md) · [PROJECT_STATUS](../PROJECT_STATUS.md) · [Database Schema](./database_schema.md) · [Known Issues](./KNOWN_ISSUES.md)

This document maps the real monorepo architecture, client applications, route structure, shared `@repo/api` modules, utility scripts, and deployment pipelines.

---

## 1. High-Level Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Applications"]
        UA["apps/user-app\nExpo 58 / RN 0.88.1 (Port 8081)"]
        OA["apps/owner-app\nExpo 58 / RN 0.88.1 (Port 8082)"]
        CW["apps/customer-web\nNext.js 16.4.6 (Port 3000)"]
        AP["apps/admin-panel\nNext.js 16.4.6 (Port 3001)"]
    end

    subgraph Shared["Shared Workspace Packages"]
        API["packages/api (@repo/api)"]
        TYPES["packages/types (@real-estate/types)"]
        UI["packages/ui (@real-estate/ui)"]
    end

    subgraph Backend["Supabase & External Services"]
        AUTH["Supabase Auth (JWT + Roles)"]
        PG["PostgreSQL + RLS + RPCs"]
        RT["Supabase Realtime"]
        STOR["Supabase Storage (property_images, chat_attachments)"]
        EDGE["Deno Edge Function\nmatch-saved-searches"]
        MAP["Mapbox GL JS v3\n(3D Map + Polygons)"]
        EXPO["Expo Push Service"]
    end

    UA --> API
    OA --> API
    CW --> API
    AP --> API

    UA --> TYPES
    OA --> TYPES
    CW --> TYPES
    AP --> TYPES

    UA --> UI
    OA --> UI
    CW --> UI
    AP --> UI

    UA --> MAP
    OA --> MAP
    CW --> MAP
    AP --> MAP

    API --> AUTH
    API --> PG
    API --> RT
    API --> STOR
    PG -->|Webhook INSERT/UPDATE| EDGE
    EDGE --> PG
    EDGE --> EXPO
```

---

## 2. Monorepo Structure

```text
real_estate/
├── .github/workflows/ci.yml        # GitHub Actions CI (typecheck + Next.js builds)
├── apps/
│   ├── user-app/                   # Seeker mobile app (Expo SDK 58 / React Native 0.88.1)
│   ├── owner-app/                  # Owner mobile app (Expo SDK 58 / React Native 0.88.1)
│   ├── customer-web/               # Public SEO-friendly discovery portal (Next.js 16.4.6)
│   └── admin-panel/                # Moderation, region polygons & RBAC dashboard (Next.js 16.4.6)
├── packages/
│   ├── api/                        # @repo/api — Supabase client, queries, mutations, analytics, demo data
│   ├── types/                      # @real-estate/types — Shared TS types
│   └── ui/                         # @real-estate/ui — Shared cross-platform UI components
├── scripts/                        # DB push, super-admin seeding, coordinate backfill & E2E verification
├── supabase/
│   ├── config.toml                 # Supabase CLI config
│   ├── functions/
│   │   └── match-saved-searches/   # Deno Edge Function (saved search filter + polygon matching)
│   └── migrations/                 # 16 SQL migrations (00000000000000 .. 00000000000015)
├── docs/                           # Architecture, DB schema, known issues, quotation PDF
├── .replit / replit.nix            # Replit multi-port dev runtime (Node.js 20)
├── turbo.json                      # Turborepo task graph (build, type-check, lint, dev)
├── README.md                       # Repository entry point & quick start
├── PROJECT_STATUS.md               # Live health dashboard & session handover
└── ROADMAP.md                      # Completed phases, stabilization & future features
```

---

## 3. Application Route & Component Maps

### `apps/user-app` (Seeker Mobile — Expo Router)
- **Routes (`apps/user-app/app/`)**:
  - `index.tsx` — Entry / auth redirect
  - `notifications.tsx` — Real-time notifications feed
  - `(tabs)/index.tsx` — Map Discovery + Mapbox GL JS v3 + Zillow tri-state bottom sheet + Lasso Draw
  - `(tabs)/foryou.tsx` — Redesigned "Curated for You" AI Recommendations feed (collapsible mist-feathered header, multi-photo editorial cards, `ForYouSkeleton`)
  - `(tabs)/saved.tsx` — Redesigned `Saved Homes | Saved Searches` portal (`AnimatedSegmentedControl`, multi-photo cards, Indian search seeds, `SavedSkeleton`)
  - `(tabs)/enquiries.tsx` — Sent enquiries & scheduled tours
  - `(tabs)/messages.tsx` — Concierge seeker ↔ owner inbox (memoised `ResidenceCard` with UI-thread `Gesture.Tap()` Obsidian Ink Wash press feedback, `AuthSheetModal`, `MessagesSkeleton`, quiet top-6 prefetch, live stripped preview sync)
  - `(tabs)/profile.tsx` — User profile & settings
  - `chat/[id].tsx` + `components/chat/PersistentChatOverlay.tsx` + `components/chat/ChatThreadCanvas.tsx` — Pre-warmed persistent overlay + deep-link route featuring 60/120Hz iOS ProMotion `-24%` parallax & full-width swipe-back, Person-First steady header + zero-gap collapsible Property Drawer, pre-baked multi-DPI WebP doodle wallpapers, in-tree attachment/template popovers, dynamic `onLayout` dock spacing, live WhatsApp text formatting (`FormattedChatText.tsx`), inverted virtualized `Animated.FlatList`, iOS Launch & Glide send/receive animations, and dual-sender default timestamps
  - `property/[id].tsx` — Luxury Property Details (edge-to-edge hero, `PropertyFluidLoader` 5G cross-fade + bento arc, `GestureHandlerRootView` lightbox, `Gesture.Pan` INR mortgage calc, floor plan/3D tour, scores, `ContactAgentModal`, tour modal, view telemetry)
- **Key Modules**: `theme/tokens.ts`, `components/navigation/PremiumTabBar.tsx`, `components/navigation/LazyTabScreen.tsx`, `components/navigation/TabLoadingSkeleton.tsx`, `components/navigation/TabSkeletons.tsx`, `components/ui/*` (`FloatingCollapsibleHeader.tsx`, `AnimatedSegmentedControl.tsx`, `SwipeableCardPhotoCarousel.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`), `components/auth/AuthSheetModal.tsx`, `components/MobileMapboxView.tsx`, `components/MobileTriStateBottomSheet.tsx`, `components/MobileTouchDrawOverlay.tsx`, `components/MobileBuildingDrawer.tsx`, `components/MobileSaveSearchModal.tsx`, `components/MobileSearchModal.tsx`, `components/MobileFilterModal.tsx`, `components/RecommendationEditorialCard.tsx`, `components/chat/*` (`PersistentChatOverlay.tsx`, `ChatThreadCanvas.tsx`, `FormattedChatText.tsx`, `ChatWallpaper.tsx`, `ChatOptionsModal.tsx`, `ChatTemplatesSheet.tsx`, `chatTemplates.ts`, `ChatAttachmentSheet.tsx`, `ChatMediaBubble.tsx`, `VoiceNoteRecorderBar.tsx`, `VoiceNoteBubble.tsx`, `ChatImageLightboxModal.tsx`, `StagedAttachmentsTray.tsx`), `components/property/*` (`PropertyFluidLoader.tsx`, `PropertyOptimisticSnapshot.tsx`, `PropertyDetailsSkeleton.tsx`, `ContactAgentModal.tsx`), `services/chatOverlayController.ts`, `services/savedSearchesStore.ts`, `services/propertyPreviewCache.ts`, `services/chatThreadCache.ts`, `assets/wallpapers/*.webp`, `utils/navigation.ts`, `utils/bootstrapAuthStorage.ts`, `utils/localPersistence.ts`, `utils/fastDateFormat.ts`, `utils/perfTrace.ts`, `utils/markerClustering.ts`, `utils/currency.ts`, `utils/haptics.ts`, `data/searchRegions.ts`, `data/mockProperties.ts`.

### `apps/owner-app` (Owner Mobile — Expo Router)
- **Routes (`apps/owner-app/app/`)**:
  - `index.tsx` / `login.tsx` — Entry & owner authentication
  - `(tabs)/index.tsx` — Apple HIG Owner Analytics Dashboard (KPIs, SVG trend chart, funnel, market comps, top properties)
  - `(tabs)/properties.tsx` — Owner inventory list with multi-unit badges & edit/manage links
  - `(tabs)/create-property.tsx` — Property/Complex creation wizard with interactive mini-map & multi-unit toggle
  - `(tabs)/enquiries.tsx` — Segmented `Live Chats | Tour Requests` portal
  - `(tabs)/profile.tsx` — Owner profile & business details
  - `complex/[id].tsx` — Multi-unit tower inventory & unit availability manager
  - `edit-property/[id].tsx` — Edit existing listing
- **Key Modules**: `components/OwnerMapPinPickerModal.tsx`, `components/OwnerChatSheetModal.tsx`, `components/ImageCropperModal.tsx`, `components/MessageStatusTicks.tsx`, `components/chat/*`, `components/analytics/*`, `utils/chatLocalCache.ts`.

### `apps/customer-web` (Public Discovery Web — Next.js App Router)
- **Routes (`apps/customer-web/src/app/`)**:
  - `page.tsx` — Landing / featured properties
  - `(auth)/login/page.tsx` & `(auth)/signup/page.tsx` — Authentication
  - `search/page.tsx` — Interactive Mapbox 3D discovery & filters
  - `property/[id]/page.tsx` — Luxury property detail (TabbedMediaViewer, SVG mortgage calculator, TourBookingWidget, NeighborhoodScores, view telemetry)
  - `saved/page.tsx`, `enquiries/page.tsx`, `messages/page.tsx`, `profile/page.tsx` — Authenticated seeker workflows
- **Key Modules**: `src/components/MapboxView.tsx`, `src/components/map/*`, `src/components/property/*`, `src/components/chat/*`, `src/utils/formatters.ts`.

### `apps/admin-panel` (Admin Dashboard — Next.js App Router)
- **Routes (`apps/admin-panel/src/app/`)**:
  - `login/page.tsx` — Admin authentication
  - `page.tsx` — Overview & quick `ApprovalDashboard`
  - `properties/page.tsx` — Full `ModerationQueue` (filters, photo lightbox, deed verification, approve/reject)
  - `properties/pending/page.tsx` — Pending approval queue view
  - `regions/page.tsx` — `CityBoundaryManager` (Mapbox GL JS v3 polygon drawing, GIS stats, ray-casting tester)
  - `users/page.tsx` — Super Admin user & role management
- **Key Modules**: `src/components/AdminAuthGuard.tsx`, `src/components/ModerationQueue.tsx`, `src/components/CityBoundaryManager.tsx`, `src/components/ApprovalDashboard.tsx`.

---

## 4. Shared `@repo/api` Modules (`packages/api/src/`)

| Module | Responsibility |
|---|---|
| `client.ts` | Singleton `createClient` reading `NEXT_PUBLIC_SUPABASE_*` / `EXPO_PUBLIC_SUPABASE_*` (including `PUBLISHABLE_KEY` fallback) with pluggable persistent storage adapter (`registerAuthStorage` / `AuthStorageAdapter`) |
| `auth.ts` / `AuthProvider.tsx` | Auth helpers, role resolution, and React `AuthProvider` context |
| `database.types.ts` | TypeScript interfaces matching Supabase tables, enums, `SearchRegion`, etc. |
| `properties.ts` | Listing queries (including spatial bounds, complex units), creation, edits, soft delete, admin moderation & deed verification |
| `storage.ts` | Image & attachment upload/management against Supabase `property_images` and private `chat_attachments` (signed URL cache) buckets |
| `enquiries.ts` | Tour bookings & lead enquiries queries/status updates |
| `chat.ts` | Conversations & real-time messages CRUD (text + rich media attachments), `getInboxBootstrap`, `hydrateLatestConversationPreviews`, and delivery/read status updates |
| `chatStore.ts` / `useChatStore.ts` | Atomic `useSyncExternalStore` chat inbox & thread store with LRU caching, persistence bridges, and `client_temp_id` reconciliation preservation |
| `textFormatting.ts` | Shared zero-dependency WhatsApp text formatter (`parseWhatsAppFormatting`, `stripWhatsAppFormatting`) supporting bold, italic, strikethrough, monospace, and fenced code blocks |
| `fastDateFormat.ts` | Zero-`Intl` Hermes-safe timestamp & relative date formatters |
| `notifications.ts` | User notifications & push token registration |
| `saved_searches.ts` | Saved search filters + polygon boundaries CRUD |
| `regions.ts` | `search_regions` CRUD & active-region queries |
| `analytics.ts` | `trackPropertyView`, `getOwnerAnalytics` (`get_owner_dashboard_stats` RPC), and demo analytics fallback |
| `recommendations.ts` | `getPersonalizedRecommendations` (`get_property_recommendations` RPC), `getRecommendationRails`, and demo fallback |
| `demoProperties.ts` | 120 localized Indian luxury demo properties (26 Bangalore, 25 New Delhi, 25 Mumbai, 42 Ranchi, 2 Goa) |
| `index.ts` | Barrel re-export for all client apps |

---

## 5. Utility Scripts, Build & CI/CD

### `scripts/`
| Script | Purpose |
|---|---|
| `db-push.mjs` | Pushes local SQL migrations via `npm run db:push` |
| `seed-super-admin.mjs` | Seeds/promotes a `SUPER_ADMIN` user using `SUPABASE_ACCESS_TOKEN` |
| `backfill-property-coordinates.mjs` | Backfills missing latitude/longitude values on existing `properties` |
| `bake-chat-wallpapers.mjs` | Pre-renders 4-theme seamless SVG doodle wallpaper tiles into `@1x`–`@4x` WebP assets for `user-app` |
| `generate-qr.cjs` | Generates QR code assets (`qrcode_*.png` / `.svg`) for Expo LAN testing |
| `verify-e2e-publishing.mjs` | Runs E2E publishing, approval, discovery & realtime delivery checks (`npm run test:e2e`) |
| `verify-map-bounds-search.mjs` | Verifies bounding-box coordinate queries |
| `verify-phase2-saved-searches.mjs` | Verifies Phase 2 saved searches & alert files/schema |

### Build & Deployment
- **Turborepo ([`turbo.json`](../turbo.json))**: Tasks `build` (`dependsOn: ["^build"]`), `type-check`, `lint`, and `dev` (`persistent: true`, uncached).
- **Mobile Builds**: EAS profiles (`development`, `preview`, `production`) configured in `apps/user-app/eas.json` and `apps/owner-app/eas.json`.
- **CI (`.github/workflows/ci.yml`)**: Runs on `main` push/PR (`npm ci`, `npm run type-check`, and `npx turbo run build --filter=admin-panel --filter=customer-web`); verified passing (`5/5` type-checks + `2/2` Next.js production builds).
