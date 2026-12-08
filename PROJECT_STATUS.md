# Real Estate Monorepo — Project Status & Brain Memory

> **Last Updated**: December 8, 2026  
> **Repository**: `banarasikumar/real_estate`  
> **Active Branch**: `feat/imperial-emerald-master-overhaul` (Waves `M0`–`M5` Complete — Unified **Imperial Emerald & Warm Limestone** Luxury Design System, Zero-API-Cost 4-Tier Rich Media Pipeline, Buyer PDP v2 + Full Dark Mode, Web Editorial Overhaul, Owner 4-Tier Media Studio, and Admin Executive Obsidian Overhaul)  
> **Stack**: Turborepo `2.11.13` (`npm@10.8.1`) | Expo SDK `~58.0.0` (React Native `0.88.1` / React `19.3.1`) | Next.js `16.4.6` | Supabase | Mapbox GL JS v3  
> **Related Docs**: [README](./README.md) · [ROADMAP](./ROADMAP.md) · [Known Issues](./docs/KNOWN_ISSUES.md) · [Architecture](./docs/system_architecture.md) · [Database Schema](./docs/database_schema.md)

---

## 1. Executive Summary

This monorepo implements a multi-role luxury real estate platform localized for India (strict `₹` INR formatting across all clients and **120** synchronized demo listings across Mumbai, Bangalore, New Delhi, Ranchi, and Goa).

- **Master UI/UX Overhaul (`feat/imperial-emerald-master-overhaul` — Waves `M0`–`M5`)** is complete locally following deep competitive research of Zillow, Airbnb, global, and Indian real estate apps:
  - **Wave `M0` (`b57d49f`)**: Created shared `@real-estate/theme` (`packages/theme`) implementing **Imperial Emerald & Warm Limestone** light tokens, **Executive Obsidian** dark tokens, CSS variables (`tokens.css`), tonal ramps, typography, radii, and motion constants; added SQL migration `00000000000016_property_rich_media_and_pdp_v2.sql` (Indian luxury & RERA columns, zero-cost `property_videos` bucket, `media_kind` + `room_category` + `duration_sec`); added `@repo/api` video validation/upload/delete & URL-domain allowlist helpers.
  - **Wave `M1` (`83506ba`)**: Shipped `apps/user-app` Flagship PDP v2 featuring the 4-tier media pipeline (Photos with room tags, Native Video Walkthroughs `<= 90s / 50MB`, Interactive 360° Panorama + CAD Floor Plan, Optional HTTPS 3D/VR embed URL), NRI multi-currency switcher (`INR`, `USD`, `AED`, `GBP`, `EUR`, `SGD`), Indian Stamp Duty + Female Buyer Rebate calculator, RERA verification modal, Valuation History, Recently Viewed compare bar, and Advisor Trust card.
  - **Wave `M2` (`bbebf42`)**: Overhauled `apps/user-app` Explore Mapbox WebGL discovery & tri-state bottom sheet with Imperial Emerald pins, live Dark Mode `lightPreset`, and `hasVideoTour` / `reraOnly` quick filters.
  - **Wave `M3` (`4c499b4`)**: Delivered full Light/Dark/System theme parity across `apps/user-app` (`Profile` theme switcher, `Enquiries` INR 4-step stepper + 1-tap Open Chat, `Notifications`, chrome, and 120Hz Chat harmonization).
  - **Wave `M4` (`2825746`)**: Overhauled `@repo/ui` (`packages/ui`) and `apps/customer-web` with Tailwind v4 `@custom-variant dark` + `WebThemeProvider`, Desktop PDP v2, Mapbox dark mode, and cohesive Imperial Emerald styling across Saved, Enquiries, Profile, and Messages.
  - **Wave `M5` (Current)**: Upgraded `apps/owner-app` with the 4-tier `<PropertyMediaUploader>`, RERA & luxury spec forms, INR currency fixes (`₹`), Executive Obsidian KPI dashboard/charts, and harmonized chat/map modals; overhauled `apps/admin-panel` (`AdminAuthGuard`, `ModerationQueue` with 4-tier media/RERA pills, `CityBoundaryManager`, `ApprovalDashboard` INR fix, `login`, `users`) onto Executive Obsidian & Imperial Emerald; added PostgreSQL `42703` backward-compatibility column fallback in `packages/api/src/properties.ts`.
- **Health Gate**: `npm run type-check` passes (**6/6 workspaces, 0 errors** including `@real-estate/theme`), both Next.js 16.4.6 production builds (`customer-web`, `admin-panel`) pass (**2/2**), and legacy color/currency audits return **0 hits**.
- **Pending Production DB Step**: Apply `supabase/migrations/00000000000016_property_rich_media_and_pdp_v2.sql` to the target Supabase project before enabling 4-tier video/360° uploads and new PDP v2 columns in production.
- **Next Priority**: Apply migration `00000000000016` on target Supabase, Deep Linking & Universal Links, and Automated E2E Testing — see [ROADMAP.md](./ROADMAP.md).

---

## 2. Live Workspace Health (`npm run type-check` Verified Dec 8, 2026)

| Workspace / Check | Status | Verification Command & Notes | Details |
|---|---|---|---|
| `packages/theme` (`@real-estate/theme`) | **PASS (0 errors)** | Unified Imperial Emerald & Warm Limestone / Executive Obsidian tokens + CSS variables | [tokens.css](./packages/theme/styles/tokens.css) |
| `packages/api` (`@repo/api`) | **PASS (0 errors)** | `npm run type-check` via Turbo (`tsc --noEmit`); 4-tier video helpers & `42703` fallback | [properties.ts](./packages/api/src/properties.ts) |
| `apps/user-app` | **PASS (0 errors)** | PDP v2, 4-tier media viewer, Mapbox Dark Mode, Light/Dark/System ThemeContext | [app/property/\[id\].tsx](./apps/user-app/app/property/[id].tsx) |
| `apps/owner-app` | **PASS (0 errors)** | 4-tier `<PropertyMediaUploader>`, RERA specs, INR fixes, Executive Obsidian analytics & chat | [PropertyMediaUploader.tsx](./apps/owner-app/components/PropertyMediaUploader.tsx) |
| `apps/customer-web` | **PASS (0 errors)** | `npm run type-check` + Next.js `16.4.6` Turbopack production build **PASS** + `WebThemeProvider` | [globals.css](./apps/customer-web/src/app/globals.css) |
| `apps/admin-panel` | **PASS (0 errors)** | `npm run type-check` + Next.js `16.4.6` Turbopack production build **PASS** + Executive Obsidian overhaul | [ModerationQueue.tsx](./apps/admin-panel/src/components/ModerationQueue.tsx) |
| CI (`.github/workflows/ci.yml`) | **READY / PASS** | `package-lock.json` restored; `turbo.json` + 6/6 workspace `type-check` wired; builds verified locally | [ci.yml](./.github/workflows/ci.yml) |

---

## 3. Delivered Capabilities by Application

Full historical feature checklists live in [ROADMAP.md](./ROADMAP.md); code/route maps live in [docs/system_architecture.md](./docs/system_architecture.md).

### `apps/user-app` (Seeker Mobile App — Expo 58)
- **Instant Navigation, Motion Foundation & Persistent Auth**: `PremiumTabBar.tsx` with Brand Rose sliding accent, single-spring elevation, haptics & `99+` badges; zero-relayout `expo-router/ui` keep-alive `TabSlot` (`app/(tabs)/_layout.tsx`); `LazyTabScreen.tsx` + tailored `TabSkeletons.tsx` (`ForYouSkeleton`, `SavedSkeleton`, `MessagesSkeleton`); shared design/motion tokens (`theme/tokens.ts`) and UI primitives (`FloatingCollapsibleHeader.tsx` 42px slim bar + 14px progressive mist feather, `AnimatedSegmentedControl.tsx`, `SwipeableCardPhotoCarousel.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`); synchronous root-stack navigation helpers (`utils/navigation.ts`); and persistent Expo Go auth + local chat preferences (`utils/bootstrapAuthStorage.ts`, `utils/localPersistence.ts`).
- **Map Discovery & Zillow Physics**: Mapbox GL JS v3 WebGL map (`MobileMapboxView.tsx`), inverted polygon boundary focus mask, zoom-dependent LOD clustering (`markerClustering.ts`), multi-unit building drawer (`MobileBuildingDrawer.tsx`), freehand lasso touch drawing (`MobileTouchDrawOverlay.tsx`), and Reanimated + `Gesture.Simultaneous` tri-state bottom sheet (`MobileTriStateBottomSheet.tsx`) with borderless search-bar fusion and zero-bleed PEEK mode.
- **Luxury Property Details & Natural 5G Loader**: Edge-to-edge `320px` hero carousel + sibling `PropertyStickyNavBar` with dynamic `StatusBar` contrast, full INR precision (`utils/currency.ts`), Android-safe native haptics (`utils/haptics.ts`), `<GestureHandlerRootView>` Android lightbox pinch/pan/dismiss (`FullScreenPhotoGalleryModal.tsx`), Reanimated sliding-pill `TabbedMediaViewer`, `Gesture.Pan` dual-mode SVG mortgage calculator, `ContactAgentModal.tsx` (Contact Agent & Check Availability), 7-day tour booking synced to `enquiries`, `propertyPreviewCache.ts` Frame-1 preview priming, and `PropertyFluidLoader.tsx` (natural 5G shimmer-to-real pure-opacity cross-fade + bento-anchored minimal Brand Rose arc + direct-sibling chunked below-fold mounting).
- **AI Discovery & Saved Alerts (Waves 1 & 2)**: Redesigned editorial "Curated for You" tab (`app/(tabs)/foryou.tsx`, `RecommendationEditorialCard.tsx`) backed by `get_property_recommendations`, FormSheet save-search modal (`MobileSaveSearchModal.tsx`), redesigned `Saved Homes | Saved Searches` portal (`app/(tabs)/saved.tsx`) with multi-photo carousels, persistent segmented control, Indian search seeds, Undo toast, and environment-driven `app.config.ts`.
- **Concierge Messages Inbox & Pre-Warmed Fluid Chat (`Wave 3` + `perf/user-app-instant-fluid-chat`)**: Redesigned editorial inbox (`app/(tabs)/messages.tsx`, `AuthSheetModal.tsx`) with memoised `ResidenceCard`s using UI-thread `Gesture.Tap()` Translucent Obsidian Ink Wash press feedback (`55ms` scroll disambiguation, swipe cancellation) and WhatsApp marker-stripped previews; pre-warmed `PersistentChatOverlay.tsx` + `ChatThreadCanvas.tsx` (also wrapped by `app/chat/[id].tsx`) with Reanimated 4 60/120Hz iOS ProMotion `-24%` parallax & full-width swipe-back, zero-delay post-back re-taps, pre-baked multi-DPI WebP doodle wallpapers (`assets/wallpapers/*.webp`, `ChatWallpaper.tsx`), permanently mounted disabled WhatsApp tooltips (`zIndex: 60`, `elevation: 24`), dynamic `onLayout` dock padding + 5-line input cap + auto-hiding predictive pills, live WhatsApp text formatting (`FormattedChatText.tsx`, `*Property Name*` bold templates), upward-arrow iOS Launch & Glide send/receive animations, and inverted `FlatList` push-up scroll anchoring (without `maintainVisibleContentPosition`).

### `apps/owner-app` (Owner Mobile App — Expo 58)
- **Listing & Location Tools**: Interactive Mapbox pin-dropper and building footprint polygon drawer (`OwnerMapPinPickerModal.tsx`), photo cropper (`ImageCropperModal.tsx`), and multi-unit tower toggle (`app/(tabs)/create-property.tsx`).
- **Multi-Unit Complex Manager**: Tower inventory screen (`app/complex/[id].tsx`) with floor/availability tabs (`All | Available | Reserved | Sold`) and unit management.
- **Real-Time Leads & Analytics**: Live Chats & Tour Requests inbox (`app/(tabs)/enquiries.tsx`, `OwnerChatSheetModal.tsx`) with `@repo/api` `chatStore` + `chatLocalCache.ts`, Obsidian Ink Wash row press & stripped formatting previews, permanently mounted disabled phone tooltips, live formatted `<TextInput>` children & bubbles, native-driver iOS Launch & Glide message animations with upward-arrow launch feedback, inverted `FlatList` push-up scroll anchoring, delivery/read ticks (`MessageStatusTicks.tsx`), rich media attachments (camera/library compression, `expo-audio` voice notes, PDF/Office docs, 1-tap Share Listing Photo, OLED image lightbox, and `₹` INR snapshot formatting), plus Apple-HIG Owner Analytics Dashboard (`app/(tabs)/index.tsx`) with KPIs, cubic-bezier SVG trend chart, conversion funnel, market price comps, and top-performing leaderboard.

### `apps/customer-web` (Public Web Portal — Next.js 16)
- **Feature Parity**: Mapbox GL JS v3 discovery (`MapboxView.tsx`, `MapControlsOverlay.tsx`, `MapPropertyPopup.tsx`), tabbed media viewer + lightbox, interactive SVG mortgage/rental calculator, sticky tour booking widget with calendar export, neighborhood scores, and telemetry view tracking.
- **Rich Media Chat**: Unified `chatStore` + `localStorage` session cache (`app/messages/page.tsx`, `components/chat/*`), mobile `translate3d` push + `-24%` inbox parallax, Obsidian Ink Wash row press, WhatsApp formatting & stripped previews, GPU-composited `ios-msg-send`/`ios-msg-receive` CSS keyframes (`globals.css`), upward `ArrowUp` send button, smooth `scrollIntoView({ block: "end" })` anchoring, `useLayoutEffect` prepend scroll restore, photo grids (drag-and-drop, clipboard paste, `<canvas>` compression, lightbox), Web Audio voice notes (M4A/WAV fallback), PDF/Office docs with inline `<iframe>` preview, and read receipts.

### `apps/admin-panel` (Admin Console — Next.js 16)
- **Moderation & GIS**: Listing moderation queue (`ModerationQueue.tsx`) with deed verification, photo lightbox, and approval/rejection workflows; Mapbox polygon boundary manager (`CityBoundaryManager.tsx`) with GIS metrics and point-in-polygon tester; role-guarded admin & user management (`AdminAuthGuard.tsx`, `app/users/page.tsx`) with clean login form (`app/login/page.tsx`).

### `supabase/` & `@repo/api`
- **Database**: 16 SQL migrations (`00000000000000`–`00000000000015`) covering roles, RLS, Realtime chat/enquiries/notifications/regions, private `chat_attachments` bucket & participant-scoped Storage RLS, soft deletes, spatial indexes, multi-unit complexes, `search_regions`, `property_views` telemetry, hybrid AI recommendations, and single-round-trip `get_inbox_bootstrap(INT)` RPC + descending chat indexes (`00000000000015`).
- **Shared Store & Formatting (`@repo/api`)**: Atomic `chatStore.ts` + `useChatStore.ts` (`useSyncExternalStore`, `client_temp_id` reconciliation preservation, persistence bridges), `textFormatting.ts` (`parseWhatsAppFormatting`, `stripWhatsAppFormatting`), and `fastDateFormat.ts`.
- **Edge Function**: `match-saved-searches` (Deno) evaluating `INSERT`/`UPDATE` property webhooks against saved search filters and Jordan-curve boundary polygons to trigger DB notifications and Expo push alerts.

---

## 4. Recent Git History

| Commit | Date | Summary | Scope |
|---|---|---|---|
| `2825746` | Dec 08, 2026 | Wave M4: `@repo/ui` & `apps/customer-web` Editorial Desktop Overhaul, Tailwind v4 `WebThemeProvider` & Dark Mode, Desktop PDP v2, Mapbox Dark Mode | `packages/ui`, `customer-web` |
| `4c499b4` | Dec 08, 2026 | Wave M3: `apps/user-app` Full Dark Mode Parity, Profile Theme Switcher, Enquiries INR Stepper + 1-Tap Open Chat, Notifications & 120Hz Chat Harmonization | `user-app` |
| `bbebf42` | Dec 08, 2026 | Wave M2: `apps/user-app` Explore Map & Tri-State Discovery Sheet Overhaul (Imperial Emerald pins, live Dark Mode, Video Tour & RERA filters) | `user-app` |
| `83506ba` | Dec 08, 2026 | Wave M1: `apps/user-app` Flagship PDP v2 (4-Tier Media Pipeline, NRI Currency Switcher, Stamp Duty + Female Rebate, RERA Modal, Advisor Card) | `user-app` |
| `b57d49f` | Dec 08, 2026 | Wave M0: `@real-estate/theme` Imperial Emerald & Executive Obsidian Tokens, Migration `00000000000016`, `@repo/api` Video Upload & Media Helpers | `packages/theme`, `@repo/api`, `supabase` |
| `cbc6700` | Dec 07, 2026 | iOS `-24%` parallax & swipe-back, zero-delay re-taps, Obsidian Ink Wash press feedback, disabled phone/WhatsApp tooltips, dynamic dock spacing, WhatsApp formatting (`textFormatting.ts`, `FormattedChatText.tsx`), iOS Launch & Glide animations, and inverted `FlatList` push-up scroll fix | `user-app`, `owner-app`, `customer-web`, `@repo/api` |
| `0a4e337` | Dec 06, 2026 | Instant fluid chat canvas (`ChatThreadCanvas.tsx`), unified `@repo/api` `chatStore` + `00000000000015_fast_inbox_bootstrap_rpc.sql`, pre-baked multi-DPI WebP wallpapers, and 60/120Hz transitions | Monorepo-wide |
| `dbb0958` | Dec 06, 2026 | Pre-warm RAM chat canvas (`PersistentChatOverlay.tsx`) with 8-msg first paint and delayed shimmer | `user-app` |
| `970e3f6` | Dec 06, 2026 | Instant Frame-1 chat shell, disk/parallel cache, and iOS-fluid opaque transitions | `user-app`, `@repo/api` |
| `e621364` | Dec 05, 2026 | Sync `PROJECT_STATUS`, `ROADMAP`, `README`, architecture, and known issues with Wave 0–3 `main` | Docs |
| `7389c23` | Dec 05, 2026 | Merge Wave 0–3 (`feat/user-app-tab-polish-wave3-v10`) cleanly into local `main` (reverted `73b916c` overlay experiment via `e6c21fc` back to `2abfb49`) | `user-app`, `@repo/api` |
| `2abfb49` | Dec 05, 2026 | Show latest timestamp/status for both senders by default and toggle each chat bubble's metadata independently | `user-app` |
| `9edd438` | Dec 05, 2026 | Instant Frame-1 chat text (0 skeletons, 0 static worklets), media-only lazy loading (`LazyChatImageTile` / `VoiceNotePlaceholder`), deferred `KeyboardSyncBridge`, and native-`Pressable` inbox cards | `user-app` |
| `235c3b1` | Dec 05, 2026 | Zero-`Intl` `fastDateFormat.ts`, dev-only `perfTrace.ts`, windowed chat pagination (`15` + `30`), and memoised `ResidenceCard` | `user-app` |
| `7877b78` | Dec 05, 2026 | Option 2 `transparentModal` + 120fps Reanimated `chatSlideX` slide transition | `user-app` |
| `4fe06d9` | Dec 05, 2026 | Message/signed-URL cache (`chatThreadCache.ts`), quiet inbox prefetch, `popRouteSync`, and live `hydrateLatestConversationPreviews` | `user-app`, `@repo/api` |
| `1d35115` | Dec 05, 2026 | Solid Person-First steady chat header with pure-GPU 120fps zero-gap Property Drawer collapse | `user-app` |
| `9ae531b` | Dec 04, 2026 | In-tree Attachment/Templates popovers, `forceHiddenSV` Android keyboard guard, and header role deduplication | `user-app` |
| `df0c9d0` | Dec 04, 2026 | Solid chat header, synced avatar-property morph, 100% Seeker templates, and mini-card theme picker with `Default` badge | `user-app` |
| `a05e00b` | Dec 04, 2026 | Persistent Expo Go auth storage (`bootstrapAuthStorage.ts`, `localPersistence.ts`), dedicated `app/chat/[id].tsx`, 4-theme SVG doodle art, and editorial inbox | `user-app`, `@repo/api` |
| `91ba193`..`bd304eb` | Dec 04, 2026 | Wave 3 Messages concierge inbox, `AuthSheetModal`, `MessagesSkeleton`, liquid-glass chat dock, pausable voice recorder, hybrid templates, and safety guide | `user-app` |
| `e61a93f`..`28c68a4` | Dec 03, 2026 | Wave 2 `Saved` portal redesign (multi-photo cards, UI-thread segmented control, Indian search seeds, `SavedSkeleton`, frosted header) | `user-app` |
| `4057cf6`..`4ba4ce1` | Dec 03, 2026 | Wave 0 motion/design foundation (`tokens.ts`, `FloatingCollapsibleHeader` 42px + 14px mist feather) & Wave 1 `For You` flagship redesign + `ForYouSkeleton` | `user-app` |
| `8a8e108` | Dec 02, 2026 | Sync `PROJECT_STATUS`, `ROADMAP`, `README`, `system_architecture`, and `KNOWN_ISSUES` with `main` | Docs |
| `57154d7` | Dec 02, 2026 | Speed up property card tap-to-open with `dispatchSync`, UI-thread `Gesture.Tap`, `80ms` swipe-safe hold delay, and lighter Frame-1 loader | `user-app` |
| `3ed640b` | Dec 02, 2026 | Add natural 5G cross-fade `PropertyFluidLoader` and bento-anchored Brand Rose arc for Property Details | `user-app` |
| `ed19f8b` | Dec 02, 2026 | Fix Explore card photo tap & Check Availability modal, add `propertyPreviewCache`, and backup hybrid hero loader | `user-app` |
| `0b4b939` | Dec 02, 2026 | Polish Property Details UI/UX, full INR localization (`currency.ts`), Android haptics & lightbox gestures, and `ContactAgentModal` | `user-app` |
| `196795d` | Nov 22, 2026 | Record `user-app` instant tab UX polish in `ROADMAP.md` and add tailored shimmer skeleton task | Docs |
| `9c8cbb2` | Nov 22, 2026 | Implement zero-relayout instant tabs (`expo-router/ui` `TabSlot`), UI-thread tab gestures, and `LazyTabScreen` shimmer loading | `user-app` |
| `b68baa9` | Nov 22, 2026 | Redesign bottom navigation bar with iOS-inspired `PremiumTabBar` | `user-app` |
| `010c81a` | Nov 22, 2026 | Scope Metro `watchFolders` and `blockList` for Windows Expo Go | `user-app` |
| `ac7332b` | Nov 21, 2026 | Implement Phase 6 Rich Media Chat (photos + thumbnails + lightbox, `expo-audio` & Web voice notes, PDF/Office docs, `chat_attachments` bucket + signed URLs) | `supabase`, `@repo/api`, `@real-estate/types`, `user-app`, `owner-app`, `customer-web` |
| `441fe07` | Nov 21, 2026 | Restore lockfile & native binaries, fix Expo 58 / RN 0.88 TS errors, clean hardcoded secrets, wire Turbo `type-check` | Monorepo-wide |
| `b918f40` | Nov 21, 2026 | Overhaul project docs (`README.md`, `ROADMAP.md`, `KNOWN_ISSUES.md`, synced architecture & schema) | Docs |
| `734b2db` | Nov 21, 2026 | Add publishable key fallback in `packages/api/src/client.ts` & add `.agent/` GSD tooling | `packages/api`, `.agent` |
| `c529857` | Nov 21, 2026 | Upgrade Expo mobile apps to SDK 58 / RN 0.88.1 / React 19.3.1 | `user-app`, `owner-app`, `ui` |
| `141fd6f` | Sep 20, 2026 | Refactor `MobileTriStateBottomSheet` to `Gesture.Simultaneous` for seamless Zillow handoff | `user-app` |
| `25c644e` | Sep 20, 2026 | Make bottom sheet gestures interruptible during mode transitions | `user-app` |
| `bcf8170` | Sep 20, 2026 | Ensure instant response on floating Map button in FULL view mode | `user-app` |
| `7461837` | Sep 20, 2026 | Isolate feed scrolling to settled FULL mode & fix rapid-gesture bounce | `user-app` |
| `8792166` | Sep 20, 2026 | Single-sheet expansion, 28px borders, search bar layering, in-place map button | `user-app`, docs |
| `03d8580` | Sep 20, 2026 | Migrate explore bottom sheet animations to `react-native-reanimated` | `user-app` |
| `30c21d2` | Sep 20, 2026 | Redesign bottom sheet subheader and zero-bleed PEEK mode | `user-app`, data |
| `bcbe4c7` | Sep 19, 2026 | Localize platform to India (strict INR `₹`) & expand Ranchi dataset | All apps, `@repo/api` |
| `fd2b37e` | Sep 18, 2026 | Implement AI property recommendations & `foryou.tsx` tab | `user-app`, `@repo/api`, DB |
| `eb05382` | Sep 18, 2026 | Implement `customer-web` luxury details, SVG mortgage calc, tour booking | `customer-web`, `@repo/api` |
| `2c28b48` | Sep 18, 2026 | Implement `owner-app` analytics dashboard, funnel, and view telemetry | `owner-app`, `user-app`, `@repo/api`, DB |
| `a5bc4feb` | Sep 18, 2026 | Implement `admin-panel` moderation queue, city boundary manager, CI/CD | `admin-panel`, `@repo/api`, DB, CI |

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

1. **Remote Git Push Disabled**: Keep all git commits 100% local on `main`; never run `git push` unless explicitly instructed.
2. **Secret Hygiene**: Never commit Mapbox tokens, Supabase keys, Google Maps keys, or admin credentials. Store credentials only in gitignored `.env` / `.env.local` files (UTF-8 without BOM).
3. **TypeScript Gate**: Run `npm run type-check` (which runs `turbo run type-check` across all 5 TypeScript workspaces) before declaring code work complete.
4. **Design Standard**: Maintain Apple HIG / iOS 18 fidelity (frosted glass surfaces, tactile Reanimated/RNGH physics, clean typography, strict INR `₹` formatting).
5. **Keep Docs Synchronized**: At the end of any feature, bugfix, migration, or dependency upgrade, update:
   - `PROJECT_STATUS.md` (health table, commit summary, stack versions)
   - [ROADMAP.md](./ROADMAP.md) (check off completed items / add new backlog items)
   - [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md) (close fixed issues / log new ones)
   - [docs/database_schema.md](./docs/database_schema.md) or [docs/system_architecture.md](./docs/system_architecture.md) if routes, modules, or tables changed.
