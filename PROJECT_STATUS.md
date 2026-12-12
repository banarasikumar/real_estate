# Real Estate Monorepo — Project Status & Brain Memory

> **Last Updated**: December 12, 2026  
> **Repository**: `banarasikumar/real_estate`  
> **Active Branch**: `main` (Waves `M0`–`M5` + **Adriatic Atelier** `294a28a` + **5-Tab IA Redesign, Saved Collections & Messages Navigation** `c97dbe2`)  
> **Stack**: Turborepo `2.11.13` (`npm@10.8.1`) | Expo SDK `~58.0.0` (React Native `0.88.1` / React `19.3.1`) | Next.js `16.4.6` | Supabase | Mapbox GL JS v3  
> **Related Docs**: [README](./README.md) · [ROADMAP](./ROADMAP.md) · [Known Issues](./docs/KNOWN_ISSUES.md) · [Architecture](./docs/system_architecture.md) · [Database Schema](./docs/database_schema.md)

---

## 1. Executive Summary

This monorepo implements a multi-role luxury real estate platform localized for India (strict `₹` INR formatting across all clients and **120** synchronized demo listings across Mumbai, Bangalore, New Delhi, Ranchi, and Goa).

- **Adriatic Atelier 4-Role Theme & Solid Signature Map Pins (`a791086`, `294a28a` on `main`)**:
  - Following color-science research and multi-theme prototyping (with 5 alternate theme prototypes archived locally under `archive/themes/*`), standardized all 4 client apps and shared packages onto the **Adriatic Atelier** design system in [`@real-estate/theme`](./packages/theme/src/palettes.ts) and [`tokens.css`](./packages/theme/styles/tokens.css):
    - **Surfaces**: Warm Travertine canvas (`#FAF7F2`) / Pure Plaster cards (`#FFFFFF`) in Light Mode; Deep Basalt (`#0E1417`) / Basalt Slate (`#151E22`) in Dark Mode.
    - **Role 1 (Primary Action & Nav)**: Basalt Lagoon (`#0D6E7A`, white text) in Light Mode; Luminous Sea-Glass Cyan (`#38BAC8`, `#0B1618` ink at 7.90:1 AAA contrast, `#289CA9` pressed/hover) in Dark Mode. Outgoing chat bubbles intentionally retain `#0D6E7A` (`text-white`) across both modes for comfortable reading and tick visibility.
    - **Role 2 (Interactive Hearts & Map Pins)**: Terracotta Coral (`#CA452E` light / `#E86A54` dark) for saved property hearts and **Solid Signature Map Pins** (unselected `#CA452E` on street/satellite tiles, `#38BAC8` with `#0B1618` text on dark night maps, `#0D6E7A` selected state across all maps).
    - **Role 3 (Luxury / Editorial / Super Admin)**: Champagne Brass (`#946526` on `#FAF2E6` light / `#D9A760` on `#272015` dark).
    - **Role 4 (RERA Verified & Approvals)**: Botanical Pine (`#1F6B52` on `#EBF5F0` light / `#3AC494` on `#122B22` dark).
- **Master UI/UX & Media Overhaul (Waves `M0`–`M5`)** — now promoted cleanly into `main`:
  - **Wave `M0` (`b57d49f`)**: Created `@real-estate/theme` (`packages/theme`), SQL migration `00000000000016_property_rich_media_and_pdp_v2.sql` (Indian luxury & RERA columns, `property_videos` bucket, `media_kind` + `room_category` + `duration_sec`), and `@repo/api` video upload/delete & URL-domain allowlist helpers.
  - **Wave `M1` (`83506ba`)**: Shipped `apps/user-app` Flagship PDP v2 with the 4-tier media pipeline (Photos with room tags, Native Video Walkthroughs `<= 90s / 50MB`, Interactive 360° Panorama + CAD Floor Plan, Optional HTTPS 3D/VR embed URL), NRI multi-currency switcher (`INR`, `USD`, `AED`, `GBP`, `EUR`, `SGD`), Indian Stamp Duty + Female Buyer Rebate calculator, RERA verification modal, Valuation History, Recently Viewed compare bar, and Advisor Trust card.
  - **Wave `M2` (`bbebf42` + `d2f4ef4`)**: Overhauled `apps/user-app` Explore Mapbox WebGL discovery & tri-state bottom sheet with live Dark Mode `lightPreset`, Solid Signature marker pins, and `Video Tour` / `RERA` quick filters.
  - **Wave `M3` (`4c499b4`)**: Delivered full Light/Dark/System theme parity across `apps/user-app` (`Profile` theme switcher via `ThemeProvider.tsx`, `Enquiries` INR 4-step stepper + 1-tap Open Chat, `Notifications`, chrome, and 120Hz Chat harmonization).
  - **Wave `M4` (`2825746`)**: Overhauled `@real-estate/ui` (`packages/ui`) and `apps/customer-web` with Tailwind v4 `@custom-variant dark` + `WebThemeProvider.tsx`, Desktop PDP v2 (`PropertyDetailClientShell.tsx`), Mapbox dark mode, and cohesive theme styling across Saved, Enquiries, Profile, and Messages.
  - **Wave `M5` (`7906abe`)**: Upgraded `apps/owner-app` with the 4-tier `<PropertyMediaUploader>`, RERA & luxury spec forms, INR currency fixes (`₹`), Executive Obsidian KPI dashboard/charts, and harmonized chat/map modals; overhauled `apps/admin-panel` (`AdminAuthGuard`, `ModerationQueue` with 4-tier media/RERA pills, `CityBoundaryManager`, `ApprovalDashboard` INR fix, `login`, `users`) onto Executive Obsidian (`#161A1B` / `#0E1417`); added PostgreSQL `42703` backward-compatibility column fallback in `packages/api/src/properties.ts`.
  - **Monorepo Consolidation (`a791086`, `294a28a`)**: Migrated `user-app/theme/tokens.ts` to re-export directly from `@real-estate/theme` and completed Adriatic Atelier + Solid Signature Pins across `packages/theme`, `packages/ui`, `user-app`, `owner-app`, `customer-web`, and `admin-panel`, verified with `0` token leaks and `0` contrast issues.
- **Health Gate**: `npm run type-check` passes cleanly (**6/6 workspace `type-check` targets across all 8 Turbo packages, 0 errors**), both Next.js `16.4.6` production builds (`customer-web`, `admin-panel`) pass (**2/2**), and automated monorepo token/contrast audits pass (`hexLeaks: 0`, `contrastIssues: 0`).
- **Pending Production DB Step**: Apply `supabase/migrations/00000000000016_property_rich_media_and_pdp_v2.sql`, `supabase/migrations/00000000000017_saved_collections.sql`, and `supabase/migrations/00000000000018_phone_auth_profile_sync.sql` to the target Supabase project (`npm run db:push`) and configure Supabase Phone/WhatsApp Auth (or Test Phone Numbers for development) before enabling 4-tier video/360° uploads, new PDP v2 columns, cloud-synced saved collections, and mobile Phone/WhatsApp OTP sign-in in production.
- **Next Priority**: Apply pending migrations (`000016`, `000017`) on target Supabase, Deep Linking & Universal Links, and Automated E2E Testing — see [ROADMAP.md](./ROADMAP.md).

---

## 2. Live Workspace Health (`npm run type-check` Verified Dec 12, 2026; Web Builds Verified Dec 11, 2026)

| Workspace / Check | Status | Verification Command & Notes | Details |
|---|---|---|---|
| `packages/theme` (`@real-estate/theme`) | **PASS (0 errors)** | `npm run type-check`; Adriatic Atelier Light & Deep Basalt Dark tokens, tonal ramps, Solid Signature Map Pins, `tokens.css` | [palettes.ts](./packages/theme/src/palettes.ts) · [tokens.css](./packages/theme/styles/tokens.css) |
| `packages/ui` (`@real-estate/ui`) | **PASS** | Compiled & verified via Next.js builds (`customer-web`, `admin-panel`); Adriatic Atelier styles + `#0B1618` dark primary ink | [PropertyCard.tsx](./packages/ui/src/components/PropertyCard.tsx) |
| `packages/api` (`@repo/api`) | **PASS (0 errors)** | `npm run type-check` via Turbo (`tsc --noEmit`); 4-tier video helpers, `chatStore`, profile/avatar helpers, `collections.ts`, `42703`/`42P01` fallbacks | [properties.ts](./packages/api/src/properties.ts) · [auth.ts](./packages/api/src/auth.ts) · [collections.ts](./packages/api/src/collections.ts) |
| `apps/user-app` | **PASS (0 errors)** | `npm run type-check`; PDP v2, 4-tier media viewer, Solid Signature Pins, Light/Dark/System `ThemeProvider` | [tokens.ts](./apps/user-app/theme/tokens.ts) · [app/property/\[id\].tsx](./apps/user-app/app/property/[id].tsx) |
| `apps/owner-app` | **PASS (0 errors)** | `npm run type-check`; 4-tier `<PropertyMediaUploader>`, RERA specs, Executive Obsidian + Adriatic Atelier analytics & chat | [tokens.ts](./apps/owner-app/theme/tokens.ts) · [PropertyMediaUploader.tsx](./apps/owner-app/components/PropertyMediaUploader.tsx) |
| `apps/customer-web` | **PASS (0 errors)** | `npm run type-check` + Next.js `16.4.6` Turbopack production build (`10/10` routes) **PASS** + `WebThemeProvider` | [globals.css](./apps/customer-web/src/app/globals.css) · [PropertyDetailClientShell.tsx](./apps/customer-web/src/components/property/PropertyDetailClientShell.tsx) |
| `apps/admin-panel` | **PASS (0 errors)** | `npm run type-check` + Next.js `16.4.6` Turbopack production build (`8/8` routes) **PASS** + Executive Obsidian overhaul | [AdminAuthGuard.tsx](./apps/admin-panel/src/components/AdminAuthGuard.tsx) · [ModerationQueue.tsx](./apps/admin-panel/src/components/ModerationQueue.tsx) |
| CI (`.github/workflows/ci.yml`) | **READY / PASS** | `turbo.json` + `6/6` workspace `type-check` targets (`8` packages in scope) + `2/2` Next.js production builds verified locally | [ci.yml](./.github/workflows/ci.yml) |

---

## 3. Delivered Capabilities by Application

Full historical feature checklists live in [ROADMAP.md](./ROADMAP.md); code/route maps live in [docs/system_architecture.md](./docs/system_architecture.md).

### `apps/user-app` (Seeker Mobile App — Expo 58)
- **Instant Navigation, Motion Foundation & 4-Step iOS Liquid Glass Phone/WhatsApp Auth**: Compulsory launch authentication gate (`app/index.tsx` -> `app/login.tsx` / `app/_layout.tsx` + `AuthProvider.isLoading` hydration guard) with a **4-step iOS Liquid Glass × Adriatic Atelier login flow** (`'welcome' | 'phone' | 'otp' | 'name'` over drifting ambient `LinearGradient` orbs in `BlurTargetView` + `BlurView`, `190px` blank reserved animation stage, stacked `English` / `हिन्दी` cards, bilingual `expo-speech` voice guide toggle across steps via `utils/loginVoiceGuide.ts`, guarded `utils/phoneAutoDetect.ts`, editable dial box + 35-country picker + recursive autofill parsing in `@repo/api` `auth.ts` / `authLanguage.ts`, high-contrast frosted `OtpGlassCell` tiles + `Choose how to verify` sheet for SMS/WhatsApp/Call, first-time Full Name onboarding step, `__DEV__` UI bypass, and no unauthenticated guest fallback inside `Messages` or `Account`); `PremiumTabBar.tsx` with `colors.brandPrimary` Basalt Lagoon sliding accent, single-spring elevation, haptics & `99+` badges; zero-relayout `expo-router/ui` keep-alive `TabSlot` (`app/(tabs)/_layout.tsx`); `LazyTabScreen.tsx` + tailored `TabSkeletons.tsx` (`ForYouSkeleton`, `SavedSkeleton`, `MessagesSkeleton`, `ProfileSkeleton`); shared design/motion tokens (`theme/tokens.ts` re-exporting `@real-estate/theme`) + `ThemeProvider.tsx`; UI primitives (`FloatingCollapsibleHeader.tsx` single-title eyebrow morphing bar + 42px slim sticky header + 14px progressive mist feather, `AnimatedSegmentedControl.tsx`, `SwipeableCardPhotoCarousel.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`); synchronous root-stack navigation helpers (`utils/navigation.ts`); and persistent Expo Go auth + local chat preferences (`utils/bootstrapAuthStorage.ts`, `utils/localPersistence.ts`).
- **Map Discovery & Zillow Physics**: Mapbox GL JS v3 WebGL map (`MobileMapboxView.tsx`), live Light/Dark `lightPreset`, high-contrast Solid Signature Map Pins (`#CA452E` light / `#38BAC8` dark / `#0D6E7A` selected), inverted polygon boundary focus mask, zoom-dependent LOD clustering (`markerClustering.ts`), multi-unit building drawer (`MobileBuildingDrawer.tsx`), freehand lasso touch drawing (`MobileTouchDrawOverlay.tsx`), `hasVideoTour` / `reraOnly` quick filters, and Reanimated + `Gesture.Simultaneous` tri-state bottom sheet (`MobileTriStateBottomSheet.tsx`) with borderless search-bar fusion and zero-bleed PEEK mode.
- **Flagship Property Details v2, 4-Tier Media & Natural 5G Loader**: Edge-to-edge `320px` hero carousel + sibling `PropertyStickyTabBar`, 4-tier media pipeline (`TabbedMediaViewer`, `FullScreenPhotoGalleryModal`, `FullScreenVideoTourModal`, `Panorama360ViewerModal`, `VirtualTourEmbedModal`, `AmenitiesSheetModal`, `ReraVerificationModal`), modular PDP sections (`PropertyUnitsConfigTable`, `PropertyValuationHistoryCard`, `PropertyRarityCalloutCard`, `PropertyFactsAccordion`, `PropertyEmbeddedLocationCard`, `PropertyAdvisorTrustCard`, `PropertySimilarHomesRail`, `PropertyRecentlyViewedCompare`), NRI multi-currency switcher & INR precision (`utils/currency.ts`), Android-safe native haptics (`utils/haptics.ts`), `Gesture.Pan` dual-mode SVG mortgage calculator, `ContactAgentModal.tsx`, 7-day tour booking synced to `enquiries`, `propertyPreviewCache.ts` Frame-1 preview priming, and `PropertyFluidLoader.tsx` (5G cross-fade + bento-anchored Basalt Lagoon arc).
- **5-Tab IA Redesign — Discovery (`For You`), Watchlist (`Saved`), Unified `Messages` & Streamlined `Account` (`apps/user-app`)**:
  - **`For You` (`app/(tabs)/foryou.tsx`)**: Clean single-title `FloatingCollapsibleHeader` (`"Curated for You"` + date eyebrow + `"AI Curated"` pill), activity-inferred primary market with a compact `"<Market> · Auto"` `MarketPickerModal` override, and inline **`SavedSearchesFeedSection`** stacked live match carousels rendered directly below *Matched to Your Taste* and above *High-Demand* (`isPointInPolygon` + filter matching with `Mark viewed`, `Edit`, and `Run on Map`).
  - **`Saved` (`app/(tabs)/saved.tsx`)**: Single-title `FloatingCollapsibleHeader` (dynamic uppercase `eyebrow` kicker + `"Saved"` + `"Map"` pill) with **`CollectionsStrip.tsx`** placing **`Recently Viewed (<count>)`** right alongside `+ Collection`, `All (<count>)`, and custom shortlist folders (`saved_collections` / `localPersistence` via `savedCollectionsStore.ts`), 2–4 residence **Compare** selection mode opening `SavedCompareSheetModal.tsx` (using active NRI `DisplayCurrency`), and 1-tap Save + Clear actions on Recently Viewed residences.
  - **`Messages` (`app/(tabs)/messages.tsx`, `PremiumTabBar.tsx`)**: Tab 4 renamed to **`Messages`** (`chatbubbles` icons, bound to `totalUnreadCount`; no badge on Tab 5 `Account`); clean single-title `FloatingCollapsibleHeader` (uppercase `eyebrow` conversation counter + `"Messages"` + top-right circular **Notifications Bell** routing to `/notifications`), Search pill paired with an inline `⋮` options circle (`Mark all as read`, `Hidden & Blocked Chats`, `Safety Guidelines`), unified `All | Unread | Tours` chat list with `inboxEnquiryUtils.ts` (`parseTourRequestPreview`, subtle single status pills, merged pending enquiries), `PersistentChatOverlay.tsx`, standalone `app/notifications.tsx` (`AlertsFeedSection`), and `(tabs)/enquiries.tsx` forwarding shim.
  - **`Account` Hub (`app/(tabs)/profile.tsx`, `app/partner-portal.tsx`)**: Pure-settings identity + preferences hub (`Account` tab with YouTube-style `24×24` circular avatar/monogram in `PremiumTabBar.tsx`, `FloatingCollapsibleHeader` with expanded-only `List Property` header pill using smart `ownerapp://` detection + cross-fade `/partner-portal` minimal showcase linking to `EXPO_PUBLIC_OWNER_DOWNLOAD_URL`, `AccountIdentityCard` with `profiles.role` badges & `EditProfileModal` photo upload via `userProfileStore.ts` + `Verified Mobile` display, 2 consolidated pure-settings groups (`Preferences & Alerts` and `Support & Privacy`) for Light/Dark/System appearance, Valuation Currency, wired Push & Price Alert banner toggles, Tactile Haptics toggle, `HiddenBlockedChatsModal`, `SupportLegalModal` with `onCacheCleared`, and dynamic app version footer).
- **Pre-Warmed Fluid Chat Engine (`perf/user-app-instant-fluid-chat` + `Wave 3`)**: Pre-warmed `PersistentChatOverlay.tsx` + `ChatThreadCanvas.tsx` (also wrapped by `app/chat/[id].tsx`) with Reanimated 4 60/120Hz iOS ProMotion `-24%` parallax & full-width swipe-back, zero-delay post-back re-taps, Obsidian Ink Wash press feedback (`55ms` scroll disambiguation), pre-baked multi-DPI WebP doodle wallpapers (`assets/wallpapers/*.webp`, `ChatWallpaper.tsx`), permanently mounted disabled WhatsApp tooltips (`zIndex: 60`, `elevation: 24`), dynamic `onLayout` dock padding + 5-line input cap + auto-hiding predictive pills, live WhatsApp text formatting (`FormattedChatText.tsx`, `*Property Name*` bold templates), upward-arrow iOS Launch & Glide send/receive animations, and inverted `FlatList` push-up scroll anchoring (without `maintainVisibleContentPosition`).

### `apps/owner-app` (Owner Mobile App — Expo 58)
- **Compulsory Auth Gate & Phone/WhatsApp OTP**: Persistent `expo-file-system` Supabase storage (`utils/bootstrapAuthStorage.ts`), compulsory launch gate (`app/index.tsx`, `app/_layout.tsx`), and editorial Executive Obsidian `+91` Mobile SMS & WhatsApp OTP login with first-time Full Name step (`app/login.tsx`, without guest explore bypass).
- **4-Tier Listing Studio & Location Tools**: `<PropertyMediaUploader>` for photos with room categories, native walkthrough videos (`<= 90s / 50MB`), 360° panoramas, floor plans, and HTTPS 3D tour embeds; interactive Mapbox pin-dropper and building footprint polygon drawer (`OwnerMapPinPickerModal.tsx` with Terracotta Coral pin & Lagoon Teal footprint); photo cropper (`ImageCropperModal.tsx`); RERA & luxury spec forms; and multi-unit tower toggle (`app/(tabs)/create-property.tsx`, `app/edit-property/[id].tsx`).
- **Multi-Unit Complex Manager**: Tower inventory screen (`app/complex/[id].tsx`) with floor/availability tabs (`All | Available | Reserved | Sold`) and unit management.
- **Real-Time Leads & Analytics**: Live Chats & Tour Requests inbox (`app/(tabs)/enquiries.tsx`, `OwnerChatSheetModal.tsx`) with `@repo/api` `chatStore` + `chatLocalCache.ts`, Obsidian Ink Wash row press & stripped formatting previews, live formatted `<TextInput>` children & bubbles, native-driver iOS Launch & Glide animations, delivery/read ticks (`MessageStatusTicks.tsx`), rich media attachments, and strict `₹` INR formatting (`theme/tokens.ts` Adriatic Atelier + Executive Obsidian `OWNER_COLORS` dashboard, cubic-bezier SVG trend chart, conversion funnel, market price comps, and leaderboard).

### `apps/customer-web` (Public Web Portal — Next.js 16)
- **Editorial Overhaul & Dark Mode Parity**: Tailwind v4 `@custom-variant dark` powered by `WebThemeProvider.tsx`, Warm Travertine / Deep Basalt theme polarity, Solid Signature Map Pins (`MapboxView.tsx`, `GoogleMapView.tsx`, `MapControlsOverlay.tsx`, `MapPropertyPopup.tsx`), Desktop PDP v2 (`PropertyDetailClientShell.tsx`) with 4-tier `TabbedMediaViewer`, SVG `InteractiveMortgageCalculator` (Adriatic Lagoon tonal donut), sticky `TourBookingWidget` with calendar export, `NeighborhoodScores`, Role 2 Terracotta Coral `SavePropertyButton.tsx`, and view telemetry.
- **Rich Media Chat**: Unified `chatStore` + `localStorage` session cache (`app/messages/page.tsx`, `components/chat/*`), mobile `translate3d` push + `-24%` inbox parallax, Obsidian Ink Wash row press, WhatsApp formatting & stripped previews, GPU-composited `ios-msg-send`/`ios-msg-receive` CSS keyframes (`globals.css`), upward `ArrowUp` send button, `#0D6E7A` (`text-white`) outgoing chat bubbles across light/dark modes, smooth `scrollIntoView({ block: "end" })` anchoring, photo grids (drag-and-drop, clipboard paste, `<canvas>` compression, lightbox), Web Audio voice notes (M4A/WAV fallback), PDF/Office docs with inline `<iframe>` preview, and Champagne read receipts (`MessageStatusTicks.tsx`).

### `apps/admin-panel` (Admin Console — Next.js 16)
- **Executive Obsidian Console, Moderation & GIS**: Executive Obsidian navigation shell (`AdminAuthGuard.tsx` `#161A1B` / `#0E1417`) with Basalt Lagoon active states and Champagne Brass Super Admin indicators; `ModerationQueue.tsx` with 4-tier media/RERA inspection pills, deed verification, photo lightbox, and Botanical Pine approval/rejection workflows; Mapbox `CityBoundaryManager.tsx` (`#0D6E7A` / `#38BAC8` boundary polygons, GIS telemetry, ray-casting tester); `ApprovalDashboard.tsx` (strict INR formatting); and Super Admin RBAC (`app/users/page.tsx`, `app/login/page.tsx`).

### `supabase/` & `@repo/api`
- **Database**: 19 SQL migrations (`00000000000000`–`00000000000018`) covering roles, RLS, Realtime chat/enquiries/notifications/regions, private `chat_attachments` bucket & participant-scoped Storage RLS, soft deletes, spatial indexes, multi-unit complexes, `search_regions`, `property_views` telemetry, hybrid AI recommendations, single-round-trip `get_inbox_bootstrap(INT)` RPC + descending chat indexes (`00000000000015`), Wave M0 4-tier rich media (`property_videos` bucket + PDP v2 columns in `00000000000016`), buyer wishlist `saved_collections` + `saved_collection_items` (`00000000000017`), and `handle_new_user()` Phone/WhatsApp `profiles.phone_number` sync (`00000000000018`).
- **Shared Store, Media & Formatting (`@repo/api`)**: Atomic `chatStore.ts` + `useChatStore.ts` (`useSyncExternalStore`, `client_temp_id` reconciliation preservation, persistence bridges), `collections.ts` (shortlist CRUD with `42P01`/`PGRST205` missing-table detection), `textFormatting.ts`, `fastDateFormat.ts`, `storage.ts` (video upload/delete + 3D tour domain allowlist), and `properties.ts` (PostgreSQL `42703` backward-compatibility column fallback).
- **Edge Functions**: `match-saved-searches` (Deno) evaluating `INSERT`/`UPDATE` property webhooks against saved search filters and Jordan-curve boundary polygons to trigger DB notifications and Expo push alerts; and `send-sms-otp` (Deno Send SMS Hook) verifying HMAC signatures and routing OTP codes via SMS, WhatsApp, or Twilio Voice Call.

---

## 4. Recent Git History (`main`)

| Commit | Date | Summary | Scope |
|---|---|---|---|
| `c97dbe2` | Dec 12, 2026 | Redesign 5-Tab IA (`Curated for You` + inline Saved Searches, `Saved` Collections & Compare + `Recent` pill, Unified `Messages` + `/notifications` bell, Streamlined `Account` + Avatar Upload), uppercase `eyebrow` headers, Migration `000017` | `user-app`, `@repo/api`, `supabase`, Docs |
| `6b4031d` | Dec 11, 2026 | Avoid updating `PersistentChatOverlay` during `Messages` render | `user-app` |
| `294a28a` | Dec 11, 2026 | Implement **Adriatic Atelier** 4-role theme with **Solid Signature Pins** across all apps & packages; merge to `main`, push `origin/main`, archive experimental themes locally | Monorepo-wide |
| `a791086` | Dec 09, 2026 | Implement Adriatic Atelier 4-role theme & Solid Signature Pins in `apps/user-app` | `user-app` |
| `b9c210a` | Dec 08, 2026 | Explore Velvet Rose & Warm Vanilla theme with solid Mapbox pins across monorepo (superseded by Adriatic Atelier) | Monorepo-wide |
| `d2f4ef4` | Dec 08, 2026 | Upgrade map markers to high-contrast Solid/Porcelain pin experiment | Map markers |
| `7906abe` | Dec 08, 2026 | Wave M5: Owner 4-tier media studio, executive owner & admin overhaul, `42703` fallback, docs sync | `owner-app`, `admin-panel`, `@repo/api`, Docs |
| `2825746` | Dec 08, 2026 | Wave M4: `@real-estate/ui` & `apps/customer-web` Editorial Desktop Overhaul, Tailwind v4 `WebThemeProvider` & Dark Mode, Desktop PDP v2, Mapbox Dark Mode | `packages/ui`, `customer-web` |
| `4c499b4` | Dec 08, 2026 | Wave M3: `apps/user-app` Full Dark Mode Parity, Profile Theme Switcher, Enquiries INR Stepper + 1-Tap Open Chat, Notifications & 120Hz Chat Harmonization | `user-app` |
| `bbebf42` | Dec 08, 2026 | Wave M2: `apps/user-app` Explore Map & Tri-State Discovery Sheet Overhaul (Dark Mode `lightPreset`, Video Tour & RERA filters) | `user-app` |
| `83506ba` | Dec 08, 2026 | Wave M1: `apps/user-app` Flagship PDP v2 (4-Tier Media Pipeline, NRI Currency Switcher, Stamp Duty + Female Rebate, RERA Modal, Advisor Card) | `user-app` |
| `b57d49f` | Dec 08, 2026 | Wave M0: `@real-estate/theme` shared tokens package, Migration `00000000000016`, `@repo/api` Video Upload & Media Helpers | `packages/theme`, `@repo/api`, `supabase` |
| `cbc6700` | Dec 07, 2026 | iOS `-24%` parallax & swipe-back, zero-delay re-taps, Obsidian Ink Wash press feedback, disabled phone/WhatsApp tooltips, dynamic dock spacing, WhatsApp formatting (`textFormatting.ts`, `FormattedChatText.tsx`), iOS Launch & Glide animations, and inverted `FlatList` push-up scroll fix | `user-app`, `owner-app`, `customer-web`, `@repo/api` |
| `0a4e337` | Dec 06, 2026 | Instant fluid chat canvas (`ChatThreadCanvas.tsx`), unified `@repo/api` `chatStore` + `00000000000015_fast_inbox_bootstrap_rpc.sql`, pre-baked multi-DPI WebP wallpapers, and 60/120Hz transitions | Monorepo-wide |
| `dbb0958`..`970e3f6` | Dec 06, 2026 | Pre-warm RAM chat canvas (`PersistentChatOverlay.tsx`), Frame-1 chat shell, disk/parallel cache | `user-app`, `@repo/api` |
| `7389c23` | Dec 05, 2026 | Merge Wave 0–3 (`feat/user-app-tab-polish-wave3-v10`) into local `main` (instant tabs, For You, Saved, Concierge Messages) | `user-app`, `@repo/api` |
| `57154d7`..`0b4b939` | Dec 02, 2026 | Property Details UI/UX polish, full INR localization (`currency.ts`), `PropertyFluidLoader`, Frame-1 cache, `dispatchSync` tap-to-open | `user-app` |
| `9c8cbb2`..`010c81a` | Nov 22, 2026 | Instant zero-relayout tabs (`expo-router/ui` `TabSlot`), UI-thread tab gestures, `PremiumTabBar`, Windows Metro scoping | `user-app` |
| `ac7332b`..`c529857` | Nov 21, 2026 | Rich Media Chat (`00000000000014`), Expo 58 / RN `0.88.1` / React `19.3.1` upgrade, lockfile & native binaries restored, hardcoded secrets removed | Monorepo-wide |
| `141fd6f`..`a5bc4feb` | Sep 18–20, 2026 | Zillow `Gesture.Simultaneous` bottom sheet, India/INR dataset (`120` listings), AI recommendations (`00000000000013`), Owner analytics (`00000000000012`), Admin Moderation & GIS (`00000000000011`) | Monorepo-wide |

---

## 5. Ports & Cloud Configuration

| Service | Local Port | Command | Replit External Mapping |
|---|---|---|---|
| `customer-web` | `3000` | `npm run dev --workspace=customer-web` | Port `80` (`.replit`) |
| `admin-panel` | `3001` | `npm run dev --workspace=admin-panel` | Port `3001` |
| `user-app` (Expo) | `8081` | `npm run dev --workspace=user-app` | Port `8081` |
| `owner-app` (Expo) | `8082` | `npm run dev --workspace=owner-app` | Port `8082` |

- Replit runtime uses Node.js 20 (`stable-24_05` in [`replit.nix`](./replit.nix)) and `npm run dev` ([`.replit`](./.replit)).

---

## 6. Non-Negotiable Operational Rules & Session Handover

1. **Deliberate Remote Pushes**: Keep experimental branches/tags (`archive/themes/*`) local unless explicitly instructed; never push unrequested branches, tags, or local `.env` files to remote `origin`.
2. **Secret Hygiene**: Never commit Mapbox tokens, Supabase keys, Google Maps keys, or admin credentials. Store credentials only in gitignored `.env` / `.env.local` files (UTF-8 without BOM).
3. **TypeScript & Color Contrast Gate**: Run `npm run type-check` (covering all 6 TypeScript workspaces across 8 Turbo packages) before declaring code work complete, and keep `#38BAC8` dark-primary surfaces paired with `#0B1618` ink (never white text on `#38BAC8`).
4. **Design Standard**: Preserve the **Adriatic Atelier** 4-role palette + **Solid Signature Map Pins**, tactile Reanimated/RNGH physics, frosted glass overlays, and strict INR `₹` formatting.
5. **Keep Docs Synchronized**: At the end of any feature, bugfix, migration, or dependency upgrade, update:
   - `PROJECT_STATUS.md` (health table, commit summary, stack versions)
   - [ROADMAP.md](./ROADMAP.md) (check off completed items / add new backlog items)
   - [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md) (close fixed issues / log new ones)
   - [docs/database_schema.md](./docs/database_schema.md) or [docs/system_architecture.md](./docs/system_architecture.md) if routes, modules, or tables changed.
