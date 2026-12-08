# Project Roadmap — Real Estate Monorepo

This document tracks **what is already built**, **completed stabilization**, **remaining feature work**, and **production launch readiness** (cross-referenced with the [MVP Quotation PDF](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf)).

---

## Completed Milestones

### Phase 1: Luxury Property Details (`apps/user-app`) — DONE
- [x] Parallax hero carousel & glassmorphic sticky navigation bar (`PropertyHeroParallaxCarousel.tsx`)
- [x] Full-screen OLED black photo lightbox with pinch/double-tap zoom & room category pills (`FullScreenPhotoGalleryModal.tsx`)
- [x] Dual-mode (Sale Mortgage / Rental Breakdown) interactive SVG calculator (`InteractiveMortgageCalculator.tsx`)
- [x] Segmented `Photos | Floor Plan | 3D Tour` media viewer (`TabbedMediaViewer.tsx`)
- [x] Neighborhood Walk/Transit/Bike scores & GreatSchools cards (`NeighborhoodScoresSection.tsx`)
- [x] 7-day Tour Booking bottom sheet synced to Supabase `enquiries` (`TourBookingModal.tsx`)

### Phase 2: Saved Searches, Boundary Alerts & Saved Portal (`apps/user-app`, `supabase/`) — DONE
- [x] Migration `00000000000009` (`saved_searches`, `notifications` with RLS & Realtime)
- [x] Apple FormSheet Save Search modal with frequency pills & active filter/polygon HUD (`MobileSaveSearchModal.tsx`)
- [x] Segmented `Saved Homes | Saved Searches` portal with Undo Toast & one-tap "Run on Map" (`app/(tabs)/saved.tsx`)
- [x] Deno Edge Function `match-saved-searches` with Jordan-curve point-in-polygon matching & Expo push dispatch

### Phase 3: Owner Application Harmonization (`apps/owner-app`) — DONE
- [x] Interactive Mapbox pin-dropper & building footprint polygon drawer (`OwnerMapPinPickerModal.tsx`)
- [x] Migration `00000000000010` & Multi-Unit Complex / Tower Manager (`app/complex/[id].tsx`)
- [x] Real-time Live Chats & Tour Requests inbox with delivery/read ticks (`enquiries.tsx`, `OwnerChatSheetModal.tsx`)

### Phase 4: Admin Panel, Dynamic Regions & CI/CD (`apps/admin-panel`, `.github/`) — DONE
- [x] Migration `00000000000011` (`search_regions` table, deed verification fields, 6 seeded regions)
- [x] Listing moderation & ownership deed verification queue (`ModerationQueue.tsx`)
- [x] Mapbox City Boundary Polygon Manager with live GIS telemetry & ray-casting tester (`CityBoundaryManager.tsx`)
- [x] Role-guarded admin sidebar & Super Admin user/role management (`AdminAuthGuard.tsx`, `users/page.tsx`)
- [x] EAS build profiles (`apps/*/eas.json`) & GitHub Actions workflow (`.github/workflows/ci.yml`)

### Phase 5: Analytics, AI Discovery, Web Parity & India Localization — DONE
- [x] **Owner Analytics Dashboard** (`00000000000012`, `get_owner_dashboard_stats`, `OwnerAnalyticsChart`, `ConversionFunnel`, `MarketPriceComparisonCard`, `TopPerformingProperties`)
- [x] **AI Recommendations Discovery Tab** (`00000000000013`, `get_property_recommendations`, `foryou.tsx`, `RecommendationEditorialCard`)
- [x] **Customer Web Luxury Parity** (Mapbox GL JS v3, `TabbedMediaViewer`, SVG `InteractiveMortgageCalculator`, `TourBookingWidget`, `NeighborhoodScores`, view telemetry)
- [x] **India & INR (`₹`) Localization** (120 synchronized luxury demo listings across Mumbai, Bangalore, New Delhi, Ranchi, and Goa; `en-IN` Cr/L/k formatters across all 4 apps)
- [x] **Zillow Gesture Handoff Engine** (`MobileTriStateBottomSheet` refactored to `react-native-reanimated` + `Gesture.Simultaneous`, inverted polygon focus mask, zero-bleed PEEK mode)
- [x] **Expo SDK 58 Upgrade & Publishable Key Fallback** (`c529857`, `734b2db`)

### Phase 5.5: Stabilization & Build Health — DONE (Nov 21, 2026)
- [x] **Restored workspace dependencies & `package-lock.json`**: Repaired missing `next` packages and truncated Windows native binaries (`@turbo/windows-64`, `@next/swc-win32-x64-msvc`, `@img/sharp-win32-x64`), and regenerated `package-lock.json` for `.github/workflows/ci.yml`.
- [x] **Fixed Expo 58 / React Native 0.88.1 TypeScript errors in `apps/user-app`**:
  - Narrowed `ColorValue` for `<Ionicons>` in `apps/user-app/app/(tabs)/_layout.tsx`.
  - Removed deprecated `<StatusBar backgroundColor / translucent>` props in `foryou.tsx`, `index.tsx`, and `FullScreenPhotoGalleryModal.tsx`.
  - Updated `ScrollView` refs to `ComponentRef<typeof ScrollView>` in `messages.tsx` & `PropertyHeroParallaxCarousel.tsx`, and updated `WebView<{}>` typing in `MobileMapboxView.tsx`.
- [x] **Fixed Expo 58 / React Native 0.88.1 TypeScript errors in `apps/owner-app`**:
  - Added `id={undefined}` to `<Stack>` & `<Tabs>` and narrowed `ColorValue` in `_layout.tsx` & `(tabs)/_layout.tsx`.
  - Updated `ComponentRef<typeof View>` / `ComponentRef<typeof ScrollView>` refs in `ImageCropperModal.tsx` & `OwnerChatSheetModal.tsx`, and updated `WebView<{}>` typing in `OwnerMapPinPickerModal.tsx`.
- [x] **Eliminated hardcoded secrets & credentials**:
  - Migrated `apps/user-app/app.json` to `apps/user-app/app.config.ts` reading `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` from env.
  - Updated all 5 `scripts/*.mjs` files to require Supabase/admin env vars instead of hardcoded URLs, keys, project refs, or passwords.
  - Cleared pre-filled Super Admin credentials from `apps/admin-panel/src/app/login/page.tsx`.
- [x] **Wired real monorepo `type-check` & verified green builds**: Added `type-check` to `turbo.json`, root `package.json`, and all 5 workspace `package.json` files; verified `npm run type-check` passes **5/5** and Next.js 16.4.6 builds pass **2/2**.

---

## Phase 6: Remaining Product Features (NEXT PRIORITY)

- [ ] **Deep Linking & Universal Links**:
  - Configure iOS Universal Links (`associatedDomains` + `apple-app-site-association`) and Android App Links (`intentFilters` + `assetlinks.json`) for schemes `userapp://` and `ownerapp://`.
  - Route shared property URLs, saved-search push notifications, and enquiry alerts directly into `/property/[id]`, `/enquiries`, or chat threads.
- [x] **Rich Media Chat**:
  - [x] Upgrade `messages` schema (`00000000000014_rich_media_chat.sql`) + private `chat_attachments` Supabase Storage bucket, participant RLS, and cached batch signed URLs.
  - [x] Add photo/image attachments (compressed 1600px + 360px thumbnails, grid bubbles, OLED/keyboard lightbox), `expo-audio` & cross-platform Web voice note recording/playback, and PDF/Office brochure/floor-plan sharing in `OwnerChatSheetModal.tsx`, `apps/user-app/app/(tabs)/messages.tsx`, and `apps/customer-web/src/app/messages/page.tsx`.
- [ ] **User App Mobile UI/UX Polish (`apps/user-app`)**:
  - [x] **iOS / Zillow-Inspired Docked Bottom Navigation Bar**: Redesigned `PremiumTabBar.tsx` with Brand Rose (`#e11d48`) sliding top accent, single-spring icon elevation (`1.0 <-> 1.06`), native haptics, `99+` unread badges, frosted iOS `BlurView`, and elevated Android surface.
  - [x] **Instant Zero-Relayout Tab Switching & UI-Thread Gestures**: Replaced `BottomTabView` with a zero-relayout `expo-router/ui` keep-alive `TabSlot`, native UI-thread `Gesture.Tap` buttons (quick tap & long-hold release, `> 12px` swipe cancel), `React.memo` screen isolation, Android Mapbox `WebView` isolation, `For You` `FlatList` virtualization, and Frame-1 shimmer → Frame-2 lazy mount → `140ms` dissolve (`LazyTabScreen.tsx`, `TabLoadingSkeleton.tsx`).
  - [x] **Luxury Property Details Polish, INR Localization & Android Gestures (`0b4b939`)**: Added shared `currency.ts` (full INR/compact/per-sq.ft. + EMI) and Android-safe `haptics.ts`, city-aware Indian profiles & complete `findDemoPropertyById`, edge-to-edge `320px` hero + sibling `PropertyStickyNavBar`, `<GestureHandlerRootView>` Android lightbox gestures, Reanimated `TabbedMediaViewer` sliding pill + `Gesture.Pan` mortgage sliders, and `ContactAgentModal.tsx` (Contact Agent & Check Availability).
  - [x] **Natural 5G Fluid Loader, Explore Card Fixes & Instant `dispatchSync` Tap-to-Open (`ed19f8b`, `3ed640b`, `57154d7`)**: Added `propertyPreviewCache.ts` Frame-1 preview priming, `PropertyFluidLoader.tsx` (shimmer-to-real pure-opacity cross-fade on Hero/Price/Title + bento-anchored minimal Brand Rose arc + direct-sibling chunked below-fold reveals), synchronous root-stack `dispatchSync` navigation, and UI-thread `Gesture.Tap()` cards (`80ms` hold delay for zero swipe flash, `10dp` cancel slop, stationary long-press open, quick-tap micro-dip, guarded `listPanGesture`).
  - [x] **Wave 0 & Wave 1 — Shared Motion Foundation & `For You` Flagship Redesign (`4057cf6`..`4ba4ce1`)**: Added `theme/tokens.ts`, single-element `FloatingCollapsibleHeader.tsx` (`42px` slim bar + `14px` frosted progressive mist feather), `SwipeableCardPhotoCarousel.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`, `utils/navigation.ts`, redesigned `foryou.tsx` / `RecommendationEditorialCard.tsx`, and tailored `ForYouSkeleton`.
  - [x] **Wave 2 — `Saved` Portal Redesign (`e61a93f`, `28c68a4`)**: Redesigned `saved.tsx` with multi-photo cards, persistent UI-thread `AnimatedSegmentedControl`, luminous frosted header, Indian search seeds, and tailored `SavedSkeleton`.
  - [x] **Wave 3 — Concierge `Messages` Inbox, Dedicated `app/chat/[id].tsx` & Persistent Auth (`91ba193`..`7389c23`)**: Added persistent Expo Go session & chat prefs storage (`bootstrapAuthStorage.ts`, `localPersistence.ts`), `AuthSheetModal.tsx`, `MessagesSkeleton`, live inbox preview hydration (`hydrateLatestConversationPreviews`), `chatThreadCache.ts` top-6 prefetch, memoised native-`Pressable` `ResidenceCard`s, dedicated full-screen `app/chat/[id].tsx` with Person-First steady header + 120fps zero-gap Property Drawer collapse, 4-theme SVG doodle wallpapers (`ChatWallpaper.tsx`) & mini-card theme picker (`ChatOptionsModal.tsx`), seeker autofill templates (`chatTemplates.ts`, `ChatTemplatesSheet.tsx`), in-tree popovers + Android keyboard guard, pausable voice recorder, zero-`Intl` `fastDateFormat.ts`, dev `perfTrace.ts`, instant Frame-1 windowed text (`15` + `30`) with media-only lazy loading (`LazyChatImageTile`, `VoiceNotePlaceholder`), and dual-sender default timestamps with independent per-bubble toggles.
  - [x] **Wave 4 — Remaining Tab Polish, INR Enquiries Stepper & Full Dark Mode (`4c499b4`)**: Redesigned `Profile` (with `Light | Dark | System` switcher via `ThemeContext`), `Enquiries` (INR pricing, 4-step tour status stepper, 1-tap Open Chat), and `Notifications` onto the unified Warm Limestone / Executive Obsidian palette.
  - [x] **Master UI/UX Overhaul — Imperial Emerald & Warm Limestone (Waves `M0`–`M5`)**:
    - [x] **Wave `M0` (`b57d49f`)**: Created `@real-estate/theme` (`packages/theme`), migration `00000000000016_property_rich_media_and_pdp_v2.sql` (`property_videos` bucket, `media_kind`, `room_category`, `duration_sec`, Indian RERA/luxury specs), and `@repo/api` 4-tier media helpers.
    - [x] **Wave `M1` (`83506ba`)**: Shipped Flagship Buyer PDP v2 (`apps/user-app`) with 4-tier media viewer (Photos, Walkthrough Video `<= 90s`, 360° Panorama, CAD Floor Plan, HTTPS 3D Embed), NRI currency switcher, Stamp Duty + Female Rebate calculator, RERA modal, and Advisor Trust card.
    - [x] **Wave `M2` (`bbebf42`)**: Overhauled Explore Map & Discovery Sheet (`apps/user-app`) with Imperial Emerald pins, live Dark Mode Mapbox `lightPreset`, and `Video Tour` / `RERA` quick filters.
    - [x] **Wave `M3` (`4c499b4`)**: Delivered full Dark Mode parity across all `user-app` tabs, Profile theme switcher, Enquiries, Notifications, and 120Hz Chat harmonization.
    - [x] **Wave `M4` (`2825746`)**: Overhauled `@repo/ui` and `apps/customer-web` with Tailwind v4 Dark Mode (`WebThemeProvider`), Editorial Desktop PDP v2, Explore Map dark mode, Saved, Enquiries, Profile, and Messages.
    - [x] **Wave `M5`**: Built Owner 4-Tier `<PropertyMediaUploader>` studio, fixed legacy `$` INR regressions, harmonized Owner Analytics Dashboard & chat/map modals, and overhauled `apps/admin-panel` (`AdminAuthGuard`, `ModerationQueue` rich-media & RERA badges, `CityBoundaryManager`, `ApprovalDashboard` INR fix) onto Executive Obsidian & Imperial Emerald with zero legacy color accents.
  - [x] **Android Chat Open-Transition Latency Follow-Up (`970e3f6`, `dbb0958`, `0a4e337`)**: Eliminated stack-push delay via pre-warmed `PersistentChatOverlay` + `ChatThreadCanvas`, unified `@repo/api` `chatStore` (`useSyncExternalStore`) + single-round-trip `00000000000015_fast_inbox_bootstrap_rpc.sql`, pre-baked multi-DPI WebP wallpapers (`bake-chat-wallpapers.mjs`), and 60/120Hz iOS ProMotion `-24%` parallax with full-width swipe-back.
  - [x] **Cross-Client Chat UX Polish, WhatsApp Formatting & iOS Launch & Glide (`cbc6700`)**: Added zero-delay post-back re-tap (`energyThreshold: 2e-5` + `markWarmChatClosing`), scroll-safe Translucent Obsidian Ink Wash inbox press feedback, permanently mounted disabled WhatsApp/phone tooltips (`zIndex: 60`, `elevation: 24`), dynamic `onLayout` dock spacing + 5-line input cap + auto-hiding predictive pills, shared `@repo/api` WhatsApp formatting (`textFormatting.ts`, `FormattedChatText.tsx`, live formatted `<TextInput>` children, `*Property Name*` bold templates, stripped previews), upward-arrow iOS Launch & Glide outgoing/incoming message animations, and inverted `FlatList` push-up fix (removing `maintainVisibleContentPosition`) across `user-app`, `owner-app`, and `customer-web`.
- [ ] **Automated End-to-End (E2E) Testing**:
  - Add Playwright E2E test suite for `customer-web` (search, map, property details, tour request) and `admin-panel` (login, moderation approval, region boundary CRUD).
  - Add Maestro mobile UI flows for `user-app` (map discovery, bottom sheet gestures, save search, property details) and `owner-app` (create listing, complex units, chat reply).

---

## Phase 7: Production Launch & Commercial Handover

Aligned with the [Real Estate App MVP Quotation (16 Aug 2026)](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf):

- [ ] **Rotate Previously Exposed Credentials**: Rotate Supabase `service_role` / `anon` keys, Google Maps API key, and Super Admin password that were present in pre-Phase 5.5 commits/history.
- [ ] **Role & Permission Alignment**: Confirm with stakeholder whether the quotation's `STAFF / MODERATOR` role needs to be added to `user_role` enum and `admin-panel` permission checks (currently `USER`, `OWNER`, `ADMIN`, `SUPER_ADMIN`).
- [ ] **Backend & Edge Function Deployment**: Verify all 17 migrations (`00000000000000`–`00000000000016`, including `00000000000016_property_rich_media_and_pdp_v2.sql`) and `match-saved-searches` webhook/push secrets are live on the target production Supabase instance.
- [ ] **Production Builds & Hosting**: Build Android AAB / iOS IPA via EAS (`eas.json` `production` profile) for `user-app` and `owner-app`; deploy `customer-web` and `admin-panel` with production env vars & SSL.
- [ ] **UAT & Final Handover**: Run `npm run test:e2e`, full manual UAT across all 4 roles, final documentation sync, and source-code delivery.
