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
- [x] **Fixed Expo 58 / React Native 0.88.1 TypeScript errors in `apps/user-app` & `apps/owner-app`**: Narrowed `ColorValue`, updated `StatusBar`, `ComponentRef`, `<Stack id={undefined}>` / `<Tabs id={undefined}>`, and `<WebView<{}>>` typings.
- [x] **Eliminated hardcoded secrets & credentials**: Migrated `apps/user-app/app.json` to `apps/user-app/app.config.ts`, updated `scripts/*.mjs` to read env vars, and cleared pre-filled credentials from `apps/admin-panel/src/app/login/page.tsx`.
- [x] **Wired real monorepo `type-check` & verified green builds**: Added `type-check` to `turbo.json`, root `package.json`, and workspace `package.json` files.

### Phase 5.8: Rich Media Chat, Fluid UI/UX Waves, Adriatic Atelier & 5-Tab IA Overhaul — DONE (Nov 22 – Dec 12, 2026)
- [x] **Rich Media Chat**:
  - [x] Upgraded `messages` schema (`00000000000014_rich_media_chat.sql`) + private `chat_attachments` Supabase Storage bucket, participant RLS, and cached batch signed URLs.
  - [x] Added photo/image attachments (compressed 1600px + 360px thumbnails, grid bubbles, OLED/keyboard lightbox), `expo-audio` & Web voice notes, and PDF/Office doc sharing in `OwnerChatSheetModal.tsx`, `apps/user-app/app/(tabs)/messages.tsx`, and `apps/customer-web/src/app/messages/page.tsx`.
- [x] **User App Mobile UI/UX Polish (`apps/user-app`)**:
  - [x] **Docked Bottom Navigation Bar & Instant Tabs (`b68baa9`, `9c8cbb2`)**: Redesigned `PremiumTabBar.tsx` with `colors.brandPrimary` sliding accent, single-spring icon elevation, haptics, `99+` unread badges, zero-relayout `expo-router/ui` keep-alive `TabSlot`, UI-thread `Gesture.Tap` buttons, `LazyTabScreen.tsx`, and tailored tab skeletons.
  - [x] **Property Details Polish, INR Localization & 5G Loader (`0b4b939`, `ed19f8b`, `3ed640b`, `57154d7`)**: Shared `currency.ts` & `haptics.ts`, `propertyPreviewCache.ts` Frame-1 priming, `PropertyFluidLoader.tsx` cross-fade + bento arc, synchronous `dispatchSync` tap-to-open, and `ContactAgentModal.tsx`.
  - [x] **Wave 0 & Wave 1 — Motion Foundation & `For You` Redesign (`4057cf6`..`4ba4ce1`)**: `theme/tokens.ts`, `FloatingCollapsibleHeader.tsx`, `SwipeableCardPhotoCarousel.tsx`, `SpringHeartButton.tsx`, `ShimmerCanvas.tsx`, `TactilePressable.tsx`, `utils/navigation.ts`, and `foryou.tsx` / `RecommendationEditorialCard.tsx`.
  - [x] **Wave 2 — `Saved` Portal Redesign (`e61a93f`, `28c68a4`)**: `saved.tsx` multi-photo cards, `AnimatedSegmentedControl`, luminous frosted header, Indian search seeds, and `SavedSkeleton`.
  - [x] **Wave 3 — Concierge `Messages` Inbox, Dedicated Chat & Persistent Auth (`91ba193`..`7389c23`)**: `bootstrapAuthStorage.ts`, `localPersistence.ts`, `AuthSheetModal.tsx`, `MessagesSkeleton`, live inbox preview hydration, `chatThreadCache.ts` prefetch, steady Person-First header + Property Drawer collapse, 4-theme wallpapers, `ChatTemplatesSheet.tsx`, in-tree popovers, zero-`Intl` `fastDateFormat.ts`, and windowed Frame-1 messages.
  - [x] **Android Chat Open-Transition Latency Follow-Up (`970e3f6`, `dbb0958`, `0a4e337`)**: Pre-warmed `PersistentChatOverlay` + `ChatThreadCanvas`, unified `@repo/api` `chatStore` + `00000000000015_fast_inbox_bootstrap_rpc.sql`, pre-baked WebP wallpapers, and 60/120Hz iOS ProMotion `-24%` parallax with full-width swipe-back.
  - [x] **Cross-Client Chat UX Polish, WhatsApp Formatting & iOS Launch & Glide (`cbc6700`)**: Zero-delay post-back re-tap (`energyThreshold: 2e-5`), scroll-safe Obsidian Ink Wash press feedback, permanently mounted disabled WhatsApp/phone tooltips, dynamic `onLayout` dock spacing, `@repo/api` `textFormatting.ts`, upward-arrow Launch & Glide animations, and inverted `FlatList` push-up fix across `user-app`, `owner-app`, and `customer-web`.
- [x] **Master UI/UX & Media Architecture Overhaul (Waves `M0`–`M5`)**:
  - [x] **Wave `M0` (`b57d49f`)**: Created `@real-estate/theme` (`packages/theme`), migration `00000000000016_property_rich_media_and_pdp_v2.sql` (`property_videos` bucket, `media_kind`, `room_category`, `duration_sec`, Indian RERA/luxury specs), and `@repo/api` 4-tier media helpers + `42703` fallback.
  - [x] **Wave `M1` (`83506ba`)**: Shipped Flagship Buyer PDP v2 (`apps/user-app`) with 4-tier media viewer (Photos, Walkthrough Video `<= 90s`, 360° Panorama, CAD Floor Plan, HTTPS 3D Embed), NRI currency switcher, Stamp Duty + Female Rebate calculator, RERA modal, Valuation History, Rarity Callout, Recently Viewed compare, and Advisor Trust card.
  - [x] **Wave `M2` (`bbebf42`, `d2f4ef4`)**: Overhauled Explore Map & Discovery Sheet (`apps/user-app`) with live Dark Mode Mapbox `lightPreset`, high-contrast map pin upgrades, and `Video Tour` / `RERA` quick filters.
  - [x] **Wave `M3` (`4c499b4`)**: Delivered full Light/Dark/System theme parity across all `user-app` tabs (`ThemeProvider.tsx`), Profile appearance switcher, Enquiries INR 4-step stepper, Notifications, and 120Hz Chat harmonization.
  - [x] **Wave `M4` (`2825746`)**: Overhauled `@real-estate/ui` and `apps/customer-web` with Tailwind v4 Dark Mode (`WebThemeProvider`), Editorial Desktop PDP v2 (`PropertyDetailClientShell.tsx`), Explore Map dark mode, Saved, Enquiries, Profile, and Messages.
  - [x] **Wave `M5` (`7906abe`)**: Built Owner 4-Tier `<PropertyMediaUploader>` studio, fixed legacy `$` INR regressions, harmonized Owner Analytics Dashboard & chat/map modals, and overhauled `apps/admin-panel` (`AdminAuthGuard`, `ModerationQueue` rich-media & RERA badges, `CityBoundaryManager`, `ApprovalDashboard` INR fix).
- [x] **Adriatic Atelier 4-Role Design System & Solid Signature Map Pins (`a791086`, `294a28a` — Merged & Pushed to `origin/main` Dec 11, 2026)**:
  - [x] Standardized `@real-estate/theme`, `@real-estate/ui`, `apps/user-app` (`tokens.ts` consolidated to import from `@real-estate/theme`), `apps/owner-app`, `customer-web`, and `apps/admin-panel` onto Warm Travertine / Deep Basalt surfaces, Basalt Lagoon primary (`#0D6E7A` light / `#38BAC8` dark + `#0B1618` ink), Terracotta Coral hearts & map pins (`#CA452E` / `#E86A54`), Champagne Brass luxury/Super Admin (`#946526` / `#D9A760`), Botanical Pine approvals/verified (`#1F6B52` / `#3AC494`), and high-contrast Solid Signature Map Pins.
  - [x] Verified **6/6** Turbo `type-check` passes, **2/2** Next.js production builds, `0` token leaks, and `0` contrast regressions; archived 5 alternate theme experiments locally under `archive/themes/*`.
- [x] **Concierge Account Hub & Tab Avatar Redesign (`apps/user-app`, `@repo/api` — `c97dbe2`, Dec 12, 2026)**:
  - [x] Renamed the visible 5th tab label in `PremiumTabBar.tsx` to **`Account`** with a YouTube-style `24×24` circular avatar (uploaded photo / Basalt Lagoon monogram / guest fallback) and active ring, backed by Frame-1 disk-cached `userProfileStore.ts`.
  - [x] Upgraded `app/(tabs)/profile.tsx` onto `FloatingCollapsibleHeader` + `TactilePressable` with an expanded-only top-right **`List Property`** header pill (`hideRightActionOnCollapse`, smart `ownerapp://` detection + cross-fade minimal `/partner-portal` showcase screen linking to `EXPO_PUBLIC_OWNER_DOWNLOAD_URL` `https://abodeme.in/download/android`), `AccountIdentityCard` (signed-in & `__DEV__` bypass identity card + live `profiles.role` badges), `EditProfileModal` (full name, read-only Verified Mobile with dedicated in-modal 35-country + 6-digit `phone_change` OTP verification via SMS/WhatsApp/Call, compressed `512×512` avatar upload via `@repo/api` `uploadProfileAvatar` / `updateUserProfile` or on-device `dev-avatars` storage in `__DEV__` bypass, no unused email UI), 2 consolidated pure-settings groups (`Preferences & Alerts` and `Support & Privacy`) with Appearance, Currency, wired Push & Price Alert banner prefs in `NotificationContext`, Tactile Haptics switch, `HiddenBlockedChatsModal`, `SupportLegalModal` with `onCacheCleared` & phone-aware account deletion request, and dynamic app version footer.
  - [x] Enforced compulsory launch authentication across `user-app` and `owner-app` (`AuthProvider.isLoading` hydration guard, `_layout.tsx` auth gate + onboarding hold, `expo-file-system` session persistence in `owner-app`), removed unauthenticated guest onboarding cards (`AuthSheetModal.tsx` deleted, `messages.tsx` & `AccountIdentityCard.tsx` & `owner-app/profile.tsx` cleaned up), added `00000000000018_phone_auth_profile_sync.sql` + `supabase/functions/send-sms-otp`, built the editorial `+91` Mobile/WhatsApp OTP flow in `owner-app`, and shipped the **4-step iOS Liquid Glass × Adriatic Atelier login flow** in `user-app` (`app/login.tsx` pre-mounted in 4 `StepTransitionLayer` slots inside `stageViewport` with `1:1` non-overlapping `320ms` cubic push/pop slides and `headerFrostedStatic` cross-fades; `190px` blank animation stage, `"Choose your language"` card header, compact `54px` single-line `English` / `हिन्दी` rows with `34×34` frosted `Aa` / `अ` badges and no subtext, arrow-free Continue CTA; single-shot `360ms` post-slide keyboard focus via `focusFieldAfterSlide`; smartphone `BackHandler` back navigation `name` → `phone` without exposing a header back arrow on `welcome`/`name`; bilingual `expo-speech` voice guide toggle in `loginVoiceGuide.ts`; `@repo/api` `authLanguage.ts`; guarded `phoneAutoDetect.ts`; 35-country dial/autofill parsing; high-contrast frosted `OtpGlassCell` tiles; `Choose how to verify` SMS/WhatsApp/Call sheet; first-time Full Name capture; and `__DEV__` bypass).
- [x] **Cross-Tab Information Architecture & Navigation Polish (`apps/user-app`, `@repo/api`, `supabase` — `c97dbe2`, Dec 12, 2026)**:
  - [x] Upgraded **`For You`** (`app/(tabs)/foryou.tsx`) onto single-title `FloatingCollapsibleHeader` (`"Curated for You"` + date eyebrow), activity-inferred primary market + `MarketPickerModal` override, and inline Zillow-style **`SavedSearchesFeedSection.tsx`** live match carousels placed between *Matched to Your Taste* and *High-Demand* (`isPointInPolygon` + filter matching, `Mark viewed`, `Edit`, and `Run on Map`).
  - [x] Upgraded **`Saved`** (`app/(tabs)/saved.tsx`) onto single-title `FloatingCollapsibleHeader` with an uppercase `eyebrow` kicker, moved **`Recently Viewed (<count>)`** directly into **`CollectionsStrip.tsx`** alongside `+ Collection`, `All (<count>)`, and custom **Collections** (`00000000000017_saved_collections.sql`, `@repo/api` `collections.ts`, `savedCollectionsStore.ts`), added 2–4 property **Compare** selection mode (`SavedCompareSheetModal.tsx`), and kept 1-tap Save + Clear actions on Recently Viewed residences.
  - [x] Consolidated **`Messages`** (`app/(tabs)/messages.tsx`, `PremiumTabBar.tsx`) by renaming Tab 4 to **`Messages`** (`chatbubbles` icon, bound to `totalUnreadCount`, keeping Tab 5 `Account` unbadged), restoring a clean single-title `FloatingCollapsibleHeader` with an uppercase `eyebrow` status kicker and **ONLY** the top-right Notifications Bell icon + unread badge routing to `/notifications` (`notifications.tsx` wrapping `AlertsFeedSection.tsx`), placing the `⋮` options button cleanly beside the Search bar, unifying `Enquiries` & tour requests directly into the chat feed (`All | Unread | Tours`, `inboxEnquiryUtils.ts` tour parsing & subtle single status pill, `(tabs)/enquiries.tsx` forwarding shim), and removing the 3-box stats strip from `AccountIdentityCard`.

### Phase 5.9: Discovery Pro Filters, Panoramic Media Physics & 120Hz Skia Living Riviera Login — DONE (Dec 13 – Dec 19, 2026)
- [x] **Account Hub & Saved Collections Hardening (`de9a887`, `985b6a8`, `6360981`)**:
  - [x] Hardened `EditProfileModal` phone-change OTP flow + Migration `00000000000019_phone_change_profile_sync.sql`, fixed store races (`savedPropertiesStore.ts`), upgraded pre-recorded bilingual AbodeMe login voiceovers (`assets/audio/login/*.mp3`), added `CollectionDetailHeroCard.tsx`, `RecentlyViewedRail.tsx`, `SavedCollectionToast.tsx`, `SavedPropertyActionSheet.tsx`, and fixed PDP sticky tab bar & StatusBar transitions.
- [x] **Panoramic Media Carousel, iOS Photos Zoom Physics & Owner Floor Plan (`81d0920`, `537a956`)**:
  - [x] Shipped continuous RTL panoramic hero carousel (`PropertyHeroParallaxCarousel.tsx`), native/web iOS Photos zoom physics (`IOSZoomableImage.tsx`, `IOSZoomableWebStage.tsx`), hero media pills with unavailable-media request toast (`MediaUnavailableToast.tsx`), Zillow card photo dots (`CardPhotoDotsOverlay.tsx`), and mandatory owner floor plan validation.
- [x] **Redesigned Map Controls, iOS Voice Search & Pro Filters (`ee3f9b0`, `cfd40eb`)**:
  - [x] Added Migration `00000000000020_property_filter_attributes.sql` (`amenities`, `pet_policy`, `space_type`, `available_from`, `parking_spaces`, `year_built`, `zero_brokerage`, `short_term_lease`, `special_offer` + GIN/B-tree indexes), redesigned floating map controls (`MapFloatingControls.tsx`, `MapFloatingActionButton.tsx`), iOS Voice Search (`MobileVoiceSearchModal.tsx`, `voiceSearchEngine.ts`), `PriceHistogramSlider.tsx`, `ActiveFilterChipsBar.tsx`, `QuickFilterBottomSheet.tsx`, and actionable `EmptyPropertyListState.tsx`.
- [x] **120Hz Living Riviera Skia Login Hero & True GPU iOS 27 Liquid Glass (`9499e22`, `817e096`)**:
  - [x] Added `@shopify/react-native-skia@2.14.0` full-screen 4-Act adaptive Light/Dark coastal architectural world (`LivingGlassVillaHero.tsx`, `coastalWorldShader.ts`, `useLivingHeroController.ts`, `heroSceneTypes.ts`) with **Pure-SkSL 3-harmonic pixel-rippled optical water reflections** mirroring the villa, arched doorway, 6 live OTP windows (`otpDigitCountSV`), roof slabs, soffits, and locked swaying cypresses & curved palm at 120Hz with zero FBOs.
  - [x] Elevated atmosphere with drifting valley mist, backlit clouds, sunlit floating motes & non-flashing gliding seabirds (Light), carved crescent moon, twinkling stars, periodic shooting star, distant hillside resort lights, GPU fireflies & Step 3 Aurora Borealis (Dark), plus 2D drag parallax & dual-stroke touch ripples.
  - [x] Built a **single-pass GPU rounded-rect SDF iOS 27 Liquid Glass dock lens** (convex edge refraction + chromatic rim + frosted lagoon bokeh synced to `LiquidGlassDock` on both Android and iOS), Balanced Crystal high-contrast inner input wells (`>= 7:1`), frameless `3.5px` airy white floating sky progress pips, and zero React `<Canvas>` re-renders while typing across Phone, OTP, and Name.
  - [x] Preserved an isolated WhatsApp-style blooming Lottie login prototype locally on branch `feat/login-lottie-whatsapp` (port `8082`).
- [x] **120Hz Liquid Glass Physics Splash, Native App Icon & Google Maps FOV Compass (`4082718`–`9332e08`, Dec 19, 2026)**:
  - [x] Added Google Maps-style live location indicator with 60fps FOV heading beam, auto-hiding compass (`useUserLocationHeading.ts`), and graceful DNS/network error handling.
  - [x] Generated `1024×1024` `icon.png`, `adaptive-icon.png`, `splash-icon.png`, and `splash-emblem.png` assets, configured `expo-splash-screen` (`#06242B`) + `withAndroidStyles` transparent edge-to-edge system bars (`enforceNavigationBarContrast = false`), and built the 120Hz SkSL + Reanimated 4 **Liquid Glass Physics** splash (`AbodeMeSplashScreen.tsx`, `splashEmblemGeometry.ts`, `SplashContext.tsx`) with borderless squircle backlight bloom, elastic squash-and-stretch icon physics + crouch + two-stage haptics, background screen warm-up, and a unified whole-screen elastic spring bloom (`0.84 → 1.0`, `borderRadius: 42 → 0`) into both Home and Login.
  - [x] Hardened disk-persisted `__DEV__` auth bypass across app restarts (`localPersistence.ts`, `packages/api/src/auth.ts`), added a `1000ms` post-splash welcome/language voice delay in `login.tsx`, and streamlined `MobileSearchModal.tsx` to **For sale | For rent**.

### Phase 5.10: 4K 360° Sphere Tours, YouTube Shorts Ambient Player & Stability — DONE (Dec 25, 2026)
- [x] **Saved Portal Rules of Hooks Fix (`apps/user-app/app/(tabs)/saved.tsx`)**: Moved `visibleSavedCount` `useMemo` above early loading return to eliminate runtime render crash in Expo Go.
- [x] **4K CC0 360° Interior Panoramas & 60/120Hz WebGL Sphere Viewer (`packages/api`, `apps/user-app`, `apps/customer-web`, `apps/admin-panel`)**:
  - [x] Curated 6 verified Poly Haven CC0 4K (`4096×2048` progressive from `1600×800`) panoramas with calibrated floor `hotspot_anchors` and `initial_yaw`, attached across all 120 demo listings and live listings lacking 360° media (`getDemo360MediaForProperty`, `attachDemo360Panoramas`).
  - [x] Upgraded `Panorama360ViewerModal.tsx` and new `Panorama360Canvas.tsx` to a 64×32 UV-mapped 3D WebGL sphere mesh with Chrome/iOS inertial glide, fixed vertical drag, native 60Hz hybrid gyroscope (`expo-sensors`), Zillow/Street View floor chevron-ring portals with pitch-coupled perspective, and persisted one-time onboarding hint (`localPersistence.ts` / `localStorage`).
- [x] **YouTube Shorts Walkthrough Videos & Full-Bleed Ambient Player (`packages/api`, `apps/owner-app`, `apps/user-app`, `apps/customer-web`, `apps/admin-panel`)**:
  - [x] Added Shorts-only URL helpers + async oEmbed validation (`extractYouTubeShortId`, `normalizeYouTubeShortUrl`, `getYouTubeShortThumbnailUrl`, `getYouTubeShortEmbedUrl`, `isYouTubeShortUrl`, `verifyYouTubeShortUrl`) in `packages/api/src/storage.ts`.
  - [x] Updated `apps/owner-app` (`PropertyMediaUploader.tsx`, `create-property.tsx`, `edit-property/[id].tsx`) to accept up to 3 verified YouTube Shorts links directly into `property_media` (zero Storage upload).
  - [x] Attached 3 verified embeddable YouTube Shorts (`yhtNL21s4gI`, `8cumXFw9TlY`, `SD11w8w4OwE`) across demo listings and video-less live listings (real owner uploads take priority).
  - [x] Built full-bleed Ambient YouTube-style Shorts players (`FullScreenVideoTourModal.tsx` and new `AmbientShortsPlayer.tsx`) with `controls: 0`, `disablekb: 1`, `vq: 'hd1080'` hints, `APP_EMBED_ORIGIN` Error 153 fix, unmuted start + `1.3s` fallback, double-tap `±10s` skip, first-tap wake without pausing, playback-gated `4s` solid-opaque `#0D6E7A` → soft ambient teal transition resetting on pause & loop, Unified Segmented Capsule Short switcher, minimal auto-collapsing sound button, raised minimal `2px` ambient → vibrant `#38BAC8` accent scrubber on pause/drag, and removed center resume play pulse while keeping initial `"Loading Short..."` spinner.
  - [x] Updated `ModerationQueue.tsx` with case-insensitive `media_kind` badges and demo 360°/Shorts thumbnails; filtered non-photo media out of property card carousels.

---

## Phase 6: Remaining Product Features (NEXT PRIORITY)

- [ ] **Deep Linking & Universal Links**:
  - Configure iOS Universal Links (`associatedDomains` + `apple-app-site-association`) and Android App Links (`intentFilters` + `assetlinks.json`) for schemes `userapp://` and `ownerapp://`.
  - Route shared universal/app links cleanly alongside push notifications (`/property/[id]`, `/(tabs)/foryou`, `/(tabs)/messages`, `/notifications`, `/chat/[id]`).
- [ ] **Automated End-to-End (E2E) Testing**:
  - Add Playwright E2E test suite for `customer-web` (search, map, property details, tour request) and `admin-panel` (login, moderation approval, region boundary CRUD).
  - Add Maestro mobile UI flows for `user-app` (map discovery, bottom sheet gestures, save search, property details) and `owner-app` (create listing, complex units, chat reply).

---

## Phase 7: Production Launch & Commercial Handover

Aligned with the [Real Estate App MVP Quotation (16 Aug 2026)](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf):

- [ ] **Rotate Previously Exposed Credentials**: Rotate Supabase `service_role` / `anon` keys, Google Maps API key, and Super Admin password that were present in pre-Phase 5.5 commits/history.
- [ ] **Role & Permission Alignment**: Confirm with stakeholder whether the quotation's `STAFF / MODERATOR` role needs to be added to `user_role` enum and `admin-panel` permission checks (currently `USER`, `OWNER`, `ADMIN`, `SUPER_ADMIN`).
- [ ] **Backend & Edge Function Deployment**: Verify all 24 migrations (`00000000000000`–`00000000000023`, including `000016`–`000023` for rich media, saved collections, phone/WhatsApp auth & webhooks, and Pro Filters), Supabase Phone/WhatsApp Auth provider secrets, and `match-saved-searches` webhook/push secrets are live on the target production Supabase instance.
- [ ] **Direct MP4 Walkthrough Video Evaluation (Store Compliance)**: Prior to public Google Play / Apple App Store launch, evaluate migrating Shorts walkthrough playback from YouTube embeds to direct HD vertical MP4 hosting (existing `property_videos` bucket / CDN) to eliminate YouTube embed branding & overlay-policy risks.
- [ ] **Production Builds & Hosting**: Build Android AAB / iOS IPA via EAS (`eas.json` `production` profile) for `user-app` and `owner-app`; deploy `customer-web` and `admin-panel` with production env vars & SSL.
- [ ] **UAT & Final Handover**: Run `npm run test:e2e`, full manual UAT across all 4 roles, final documentation sync, and source-code delivery.
