# System Architecture

> **Last Updated**: December 25, 2026  
> **Related Docs**: [README](../README.md) · [PROJECT_STATUS](../PROJECT_STATUS.md) · [Database Schema](./database_schema.md) · [Known Issues](./KNOWN_ISSUES.md)

This document maps the real monorepo architecture, client applications, route structure, shared `@repo/api` and `@real-estate/theme` modules, utility scripts, and deployment pipelines.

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
        THEME["packages/theme (@real-estate/theme)"]
        TYPES["packages/types (@real-estate/types)"]
        UI["packages/ui (@real-estate/ui)"]
    end

    subgraph Backend["Supabase & External Services"]
        AUTH["Supabase Auth (JWT + Roles)"]
        PG["PostgreSQL + RLS + RPCs"]
        RT["Supabase Realtime"]
        STOR["Supabase Storage (property_images, property_videos, chat_attachments)"]
        EDGE["Deno Edge Function\nmatch-saved-searches"]
        MAP["Mapbox GL JS v3\n(3D Map + Polygons)"]
        EXPO["Expo Push Service"]
    end

    UA --> API
    OA --> API
    CW --> API
    AP --> API

    UA --> THEME
    OA --> THEME
    CW --> THEME
    AP --> THEME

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
│   ├── api/                        # @repo/api — Supabase client, queries, mutations, 4-tier storage, analytics, demo data
│   ├── theme/                      # @real-estate/theme — Adriatic Atelier 4-role Light/Dark palettes, Solid Signature Pins, CSS tokens & springs
│   ├── types/                      # @real-estate/types — Shared TS types
│   └── ui/                         # @real-estate/ui — Shared cross-app Tailwind v4 UI components
├── scripts/                        # DB push, super-admin seeding, coordinate backfill, wallpaper baker & E2E verification
├── supabase/
│   ├── config.toml                 # Supabase CLI config
│   ├── functions/
│   │   ├── match-saved-searches/   # Deno Edge Function (saved search filter + polygon matching)
│   │   ├── send-sms-otp/           # Deno Send SMS Hook (HMAC-verified StartMessaging/Twilio/MSG91/Fast2SMS SMS, Meta Cloud API/Twilio WhatsApp, Voice OTP)
│   │   ├── whatsapp-auth/          # Deno Reverse WhatsApp challenge issuer & Supabase session/phone-change exchanger
│   │   └── whatsapp-webhook/       # Deno Meta WhatsApp Cloud API webhook receiver (GET verification + POST inbound messages/auth challenges -> whatsapp_webhook_events)
│   └── migrations/                 # 24 SQL migrations (00000000000000 .. 00000000000023)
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
  - `_layout.tsx` — Root Stack + `SplashContext` provider hosting the 120Hz Skia + Reanimated `AbodeMeSplashScreen` (`components/splash/AbodeMeSplashScreen.tsx`, `splashEmblemGeometry.ts`) with `expo-splash-screen` `#06242B` cold-boot handoff, background screen warm-up (`markInitialScreenReady`), and unified whole-screen elastic spring bloom (`0.84 → 1.0`, `borderRadius: 42 → 0`)
  - `index.tsx` — Entry / compulsory session auth redirect (`/(tabs)` or `/login`) with async bypass hydration guard (`hydrateAuthSessionStoreAsync`, `hydrateDevUiTestBypassAsync`)
  - `login.tsx` — Compulsory launch authentication (`welcome` → `phone` → `otp` → `name` pre-mounted `StepTransitionLayer` push/pop stack over the 120Hz `@shopify/react-native-skia` Living Luxury Riviera hero `LivingGlassVillaHero.tsx` + `coastalWorldShader.ts`; Pure-SkSL pixel-rippled optical water reflections + single-pass GPU iOS 27 Liquid Glass dock lens synced to `LiquidGlassDock`; Balanced Crystal high-contrast inner input wells, frameless `3.5px` white sky progress pips, pre-recorded bilingual AbodeMe voiceovers `assets/audio/login/*.mp3` with `1000ms` post-splash welcome delay, `+91`/35-country SMS & WhatsApp/Call OTP, single-shot post-slide keyboard focus, and `name` → `phone` system back gesture)
  - `notifications.tsx` — Notifications screen wrapping `AlertsFeedSection` (reached via the top-right bell icon in `Messages` and push deep-links)
  - `partner-portal.tsx` — Dedicated Partner & Owner App showcase screen (reached via expanded-only `List Property` header pill when `ownerapp://` is not installed, linking to `EXPO_PUBLIC_OWNER_DOWNLOAD_URL`)
  - `(tabs)/index.tsx` — Map Discovery + Mapbox GL JS v3 (`lightPreset` Light/Dark, Solid Signature Map Pins, `Video Tour` / `RERA` quick filters, Google Maps-style 60fps FOV heading beam & auto-hiding compass) + `MobileSearchModal` (`For sale | For rent`) + Zillow tri-state bottom sheet + Lasso Draw
  - `(tabs)/foryou.tsx` — **`For You`** hub (single-title `FloatingCollapsibleHeader` `"Curated for You"`; activity-inferred market with `MarketPickerModal` override, `RecommendationEditorialCard` carousels, and inline `SavedSearchesFeedSection` live polygon/filter match carousels between *Matched to Your Taste* and *High-Demand*)
  - `(tabs)/saved.tsx` — **`Saved`** hub (single-title `FloatingCollapsibleHeader` with uppercase `eyebrow`, `CollectionsStrip` combining `+ Collection`, `All`, **`Recently Viewed`**, and custom shortlist folders + assign sheet, 2–4 home **Compare** selection dock + `SavedCompareSheetModal`, 1-tap Save & Clear on Recently Viewed, `SavedSkeleton`)
  - `(tabs)/enquiries.tsx` — Compatibility forwarding shim redirecting legacy `/enquiries` links into `Messages`
  - `(tabs)/messages.tsx` — Unified **`Messages`** hub (`Messages` label + `chatbubbles` icon + `totalUnreadCount` badge in `PremiumTabBar.tsx`; single-title `FloatingCollapsibleHeader` with uppercase `eyebrow` and top-right Notifications Bell + unread badge routing to `/notifications`; Search pill paired with `⋮` options button; `All | Unread | Tours` filter pills unifying advisor chats, `inboxEnquiryUtils.ts` tour previews/status badges & pending enquiries with `ResidenceCard` + `MessagesSkeleton`)
  - `(tabs)/profile.tsx` — Pure-settings **`Account`** Hub (`Account` label + YouTube-style circular avatar in `PremiumTabBar.tsx`, `FloatingCollapsibleHeader` with expanded-only `List Property` pill + smart `ownerapp://` launch, `AccountIdentityCard` + `EditProfileModal` with dedicated in-modal `phone_change` OTP verification & `__DEV__` bypass local avatar/profile persistence, 2 pure-settings groups with Appearance/Currency, wired Push/Price/Haptics toggles, `HiddenBlockedChatsModal`, `SupportLegalModal` + `onCacheCleared` & phone-aware deletion request, Light/Dark/System `ThemeProvider.tsx`)
  - `chat/[id].tsx` + `components/chat/PersistentChatOverlay.tsx` + `components/chat/ChatThreadCanvas.tsx` — Pre-warmed persistent overlay + deep-link route featuring 60/120Hz iOS ProMotion `-24%` parallax & full-width swipe-back, Person-First steady header + zero-gap collapsible Property Drawer, pre-baked multi-DPI WebP doodle wallpapers, in-tree attachment/template popovers, dynamic `onLayout` dock spacing, live WhatsApp text formatting (`FormattedChatText.tsx`), inverted virtualized `Animated.FlatList`, iOS Launch & Glide send/receive animations, and dual-sender default timestamps
  - `property/[id].tsx` — Flagship Property Details v2 (edge-to-edge hero, `PropertyStickyNavBar`, `PropertyFluidLoader` 5G cross-fade + bento Basalt Lagoon arc, 4-tier media pipeline with **4K 60/120Hz WebGL 3D sphere `Panorama360ViewerModal`** + hybrid `expo-sensors` gyroscope + floor portals & **full-bleed Ambient YouTube Shorts `FullScreenVideoTourModal`**, `GestureHandlerRootView` lightbox, `Gesture.Pan` INR + NRI currency mortgage & Stamp Duty calculator, RERA verification modal, Valuation History, Rarity Callout, Recently Viewed compare, tour booking modal, view telemetry)
- **Key Modules**: `theme/tokens.ts` (re-exporting `@real-estate/theme` Adriatic Atelier tokens), `theme/ThemeProvider.tsx`, `components/auth/*` (`LivingGlassVillaHero.tsx`, `coastalWorldShader.ts`, `useLivingHeroController.ts`, `heroSceneTypes.ts`), `components/navigation/PremiumTabBar.tsx`, `components/navigation/LazyTabScreen.tsx`, `components/navigation/TabLoadingSkeleton.tsx`, `components/navigation/TabSkeletons.tsx`, `components/ui/*` (`FloatingCollapsibleHeader.tsx`, `AnimatedSegmentedControl.tsx`, `SwipeableCardPhotoCarousel.tsx`, `CardPhotoDotsOverlay.tsx`, `IOSZoomableImage.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`), `components/map/*` (`MapFloatingControls.tsx`, `MapFloatingActionButton.tsx`, `MapActionIcons.tsx`, `EmptyPropertyListState.tsx`), `components/filters/*` (`ActiveFilterChipsBar.tsx`, `QuickFilterBottomSheet.tsx`, `PriceHistogramSlider.tsx`, `FilterSectionCards.tsx`, `FilterIcons.tsx`), `components/foryou/*` (`MarketPickerModal.tsx`, `SavedSearchesFeedSection.tsx`), `components/saved/*` (`CollectionsStrip.tsx`, `CollectionDetailHeroCard.tsx`, `RecentlyViewedRail.tsx`, `SavedCollectionToast.tsx`, `SavedPropertyActionSheet.tsx`, `SavedCompareSheetModal.tsx`), `components/inbox/*` (`AlertsFeedSection.tsx`), `components/account/*` (`AccountIdentityCard.tsx`, `EditProfileModal.tsx`, `AccountPickerModals.tsx`), `components/MobileMapboxView.tsx`, `components/MobileTriStateBottomSheet.tsx`, `components/MobileTouchDrawOverlay.tsx`, `components/MobileBuildingDrawer.tsx`, `components/MobileSaveSearchModal.tsx`, `components/MobileSearchModal.tsx`, `components/MobileVoiceSearchModal.tsx`, `components/MobileFilterModal.tsx`, `components/RecommendationEditorialCard.tsx`, `components/chat/*`, `components/property/*` (`PropertyFluidLoader.tsx`, `PropertyOptimisticSnapshot.tsx`, `PropertyDetailsSkeleton.tsx`, `PropertyStickyTabBar.tsx`, `PropertyHeroParallaxCarousel.tsx`, `MediaUnavailableToast.tsx`, `PropertyUnitsConfigTable.tsx`, `PropertyValuationHistoryCard.tsx`, `PropertyRarityCalloutCard.tsx`, `PropertyFactsAccordion.tsx`, `PropertyEmbeddedLocationCard.tsx`, `PropertyAdvisorTrustCard.tsx`, `PropertySimilarHomesRail.tsx`, `PropertyRecentlyViewedCompare.tsx`, `TabbedMediaViewer.tsx`, `InteractiveMortgageCalculator.tsx`, `NeighborhoodScoresSection.tsx`, `FullScreenPhotoGalleryModal.tsx`, `FullScreenVideoTourModal.tsx`, `Panorama360ViewerModal.tsx`, `VirtualTourEmbedModal.tsx`, `AmenitiesSheetModal.tsx`, `ReraVerificationModal.tsx`, `ContactAgentModal.tsx`, `TourBookingModal.tsx`), `types/propertyDetails.ts`, `services/*` (`userProfileStore.ts`, `savedPropertiesStore.ts`, `savedSearchesStore.ts`, `savedCollectionsStore.ts`, `voiceSearchEngine.ts`, `propertyPreviewCache.ts`, `chatThreadCache.ts`, `chatOverlayController.ts`, `tabBarVisibilityStore.ts`), `assets/audio/login/*.mp3`, `assets/wallpapers/*.webp`, `utils/*` (`navigation.ts`, `ownerPortalLinks.ts`, `propertyFilters.ts`, `bootstrapAuthStorage.ts`, `localPersistence.ts` incl. persisted 360° hint flag, `fastDateFormat.ts`, `inboxEnquiryUtils.ts`, `loginVoiceGuide.ts`, `phoneAutoDetect.ts`, `perfTrace.ts`, `markerClustering.ts`, `currency.ts`, `haptics.ts`), `data/searchRegions.ts`, `data/mockProperties.ts`.

### `apps/owner-app` (Owner Mobile — Expo Router)
- **Routes (`apps/owner-app/app/`)**:
  - `index.tsx` / `login.tsx` — Compulsory launch auth gate & Phone (`+91`) / WhatsApp OTP owner authentication with first-time name capture
  - `(tabs)/index.tsx` — Apple HIG Executive Obsidian Owner Analytics Dashboard (KPIs, SVG trend chart, funnel, market comps, top properties, strict INR formatting)
  - `(tabs)/properties.tsx` — Owner inventory list with multi-unit badges & edit/manage links
  - `(tabs)/create-property.tsx` — Property/Complex creation wizard with 4-tier `<PropertyMediaUploader>`, RERA & luxury spec forms, interactive mini-map & multi-unit toggle
  - `(tabs)/enquiries.tsx` — Segmented `Live Chats | Tour Requests` portal
  - `(tabs)/profile.tsx` — Owner profile & business details
  - `complex/[id].tsx` — Multi-unit tower inventory & unit availability manager
  - `edit-property/[id].tsx` — Edit existing listing & rich media
- **Key Modules**: `theme/tokens.ts` (`@real-estate/theme` + `OWNER_COLORS`), `components/PropertyMediaUploader.tsx` (Shorts-only oEmbed link input, up to 3 Shorts), `components/OwnerMapPinPickerModal.tsx`, `components/OwnerChatSheetModal.tsx`, `components/ImageCropperModal.tsx`, `components/MessageStatusTicks.tsx`, `components/chat/*`, `components/analytics/*`, `utils/chatLocalCache.ts`, `utils/bootstrapAuthStorage.ts`.

### `apps/customer-web` (Public Discovery Web — Next.js App Router)
- **Routes (`apps/customer-web/src/app/`)**:
  - `page.tsx` — Landing / featured properties
  - `(auth)/login/page.tsx` & `(auth)/signup/page.tsx` — Authentication
  - `search/page.tsx` — Interactive Mapbox 3D / Google Maps fallback discovery & filters with Solid Signature Map Pins
  - `property/[id]/page.tsx` — Editorial Luxury Property Detail (`PropertyDetailClientShell.tsx`, `TabbedMediaViewer`, SVG `InteractiveMortgageCalculator`, `TourBookingWidget`, `NeighborhoodScores`, `SavePropertyButton`, view telemetry)
  - `saved/page.tsx`, `enquiries/page.tsx`, `messages/page.tsx`, `profile/page.tsx` — Authenticated seeker workflows
- **Key Modules**: `src/app/globals.css` (`@custom-variant dark` + `@real-estate/theme/styles/tokens.css`), `src/components/WebThemeProvider.tsx`, `src/components/Navbar.tsx`, `src/components/BottomNav.tsx`, `src/components/SavePropertyButton.tsx`, `src/components/MapboxView.tsx`, `src/components/GoogleMapView.tsx`, `src/components/map/*`, `src/components/property/*` (incl. `Panorama360Canvas.tsx`, `AmbientShortsPlayer.tsx`, `TabbedMediaViewer.tsx`), `src/components/ui/IOSZoomableWebStage.tsx`, `src/components/chat/*`, `src/utils/formatters.ts`.

### `apps/admin-panel` (Admin Dashboard — Next.js App Router)
- **Routes (`apps/admin-panel/src/app/`)**:
  - `login/page.tsx` — Admin authentication
  - `page.tsx` — Executive Obsidian overview & quick `ApprovalDashboard` (strict INR formatting)
  - `properties/page.tsx` — Full `ModerationQueue` (filters, 4-tier media/RERA pills, photo lightbox, deed verification, approve/reject)
  - `properties/pending/page.tsx` — Pending approval queue view
  - `regions/page.tsx` — `CityBoundaryManager` (Mapbox GL JS v3 Basalt Lagoon polygon drawing, GIS stats, ray-casting tester)
  - `users/page.tsx` — Super Admin user & role management
- **Key Modules**: `src/app/globals.css`, `src/components/AdminAuthGuard.tsx`, `src/components/ModerationQueue.tsx`, `src/components/CityBoundaryManager.tsx`, `src/components/ApprovalDashboard.tsx`.

---

## 4. Shared `@repo/api` & `@real-estate/theme` Modules

### `packages/theme/src/` & `styles/`
| Artifact | Responsibility |
|---|---|
| `src/palettes.ts` | `ADRIATIC_ATELIER_LIGHT`, `ADRIATIC_ATELIER_DARK` (including `#0B1618` dark primary ink on `#38BAC8`), `ADRIATIC_ATELIER_TONAL_RAMP`, `ADRIATIC_ATELIER_MAP_PINS` (`THEME_PALETTES`, plus backward-compat aliases) |
| `src/tokens.ts` | Shared `RADII`, `SPACING`, `TIMINGS`, and Reanimated `SPRINGS` (`iosPush`, `iosMessage`, `iosMessageGlide`, `iosButtonPress`) |
| `styles/tokens.css` | Light (`:root`) & Dark (`.dark`) CSS custom properties consumed by Next.js Tailwind v4 web apps |

### `packages/api/src/` (`@repo/api`)
| Module | Responsibility |
|---|---|
| `client.ts` | Singleton `createClient` reading `NEXT_PUBLIC_SUPABASE_*` / `EXPO_PUBLIC_SUPABASE_*` (including `PUBLISHABLE_KEY` fallback) with pluggable persistent storage adapter (`registerAuthStorage` / `AuthStorageAdapter`) |
| `auth.ts` / `AuthProvider.tsx` | Phone (`+91`) & WhatsApp OTP auth helpers (`signInWithPhoneOtp`, `verifyPhoneOtp`, `requestPhoneChangeOtp`, `verifyPhoneChangeOtp`, `parseE164ToCountryAndLocal`, `PHONE_COUNTRY_CODES`, onboarding hold flags), role resolution, `updateUserProfile`, `requestPasswordReset`, and React `AuthProvider` context with `isLoading` hydration state |
| `database.types.ts` | TypeScript interfaces matching Supabase tables, enums, `MediaKind`, `SearchRegion`, `SavedCollection`, PDP v2 columns |
| `properties.ts` | Listing queries (including spatial bounds, complex units), creation, edits, soft delete, admin moderation, deed verification, and PostgreSQL `42703` missing-column backward-compatibility fallback |
| `storage.ts` | Image, attachment, profile avatar (`uploadProfileAvatar` / `deleteProfileAvatar`), YouTube Shorts helpers (`extractYouTubeShortId`, `normalizeYouTubeShortUrl`, `getYouTubeShortThumbnailUrl`, `getYouTubeShortEmbedUrl`, `isYouTubeShortUrl`, `verifyYouTubeShortUrl`), & 4-tier walkthrough video upload/management against `property_images`, `property_videos`, and private `chat_attachments` (signed URL cache) + 3D tour HTTPS domain allowlist |
| `enquiries.ts` | Tour bookings & lead enquiries queries/status updates |
| `chat.ts` | Conversations & real-time messages CRUD (text + rich media attachments), `getInboxBootstrap`, `hydrateLatestConversationPreviews`, and delivery/read status updates |
| `chatStore.ts` / `useChatStore.ts` | Atomic `useSyncExternalStore` chat inbox & thread store with LRU caching, persistence bridges, and `client_temp_id` reconciliation preservation |
| `textFormatting.ts` | Shared zero-dependency WhatsApp text formatter (`parseWhatsAppFormatting`, `stripWhatsAppFormatting`) supporting bold, italic, strikethrough, monospace, and fenced code blocks |
| `fastDateFormat.ts` | Zero-`Intl` Hermes-safe timestamp & relative date formatters |
| `notifications.ts` | User notifications & push token registration |
| `saved_searches.ts` | Saved search filters + polygon boundaries CRUD |
| `collections.ts` | Saved shortlist folders & property membership CRUD (`getUserCollectionsWithItems`, `createSavedCollection`, `renameSavedCollection`, `deleteSavedCollection`, `setPropertyCollections`) with `42P01`/`PGRST205` missing-table detection |
| `regions.ts` | `search_regions` CRUD & active-region queries |
| `analytics.ts` | `trackPropertyView`, `getOwnerAnalytics` (`get_owner_dashboard_stats` RPC), and demo analytics fallback |
| `recommendations.ts` | `getPersonalizedRecommendations` (`get_property_recommendations` RPC), `getRecommendationRails`, and demo fallback |
| `demoProperties.ts` | 120 localized Indian luxury demo properties (26 Bangalore, 25 New Delhi, 25 Mumbai, 42 Ranchi, 2 Goa) + `DEMO_360_PANORAMAS` (6 Poly Haven CC0 4K panoramas with calibrated `hotspot_anchors`) & `DEMO_YOUTUBE_SHORTS` (3 verified Shorts) builders (`getDemo360MediaForProperty`, `getDemoVideoMediaForProperty`, `attachDemo360Panoramas`) |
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
- **CI (`.github/workflows/ci.yml`)**: Runs on `main` push/PR (`npm ci`, `npm run type-check --if-present`, and `npx turbo run build --filter=admin-panel --filter=customer-web`); verified passing (**6/6** `type-check` targets across 8 workspace packages + **2/2** Next.js production builds).
