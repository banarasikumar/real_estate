# Project Roadmap — Real Estate Monorepo

This document tracks **what is already built**, **immediate stabilization debt**, **remaining feature work**, and **production launch readiness** (cross-referenced with the [MVP Quotation PDF](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf)).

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

---

## Phase 5.5: Immediate Stabilization & Build Health (NEXT PRIORITY)

> [!IMPORTANT]
> Complete these items first so every workspace builds cleanly and `tsc --noEmit` returns 0 errors across the monorepo. Full diagnostics are in [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md).

- [ ] **Repair workspace dependencies & `package-lock.json`**: Reinstall cleanly from root so `apps/customer-web` and `apps/admin-panel` resolve `next/*`, and restore `package-lock.json` so `.github/workflows/ci.yml` (`npm ci`) works again.
- [ ] **Fix Expo 58 / React Native 0.88 TypeScript errors in `apps/user-app`**:
  - Fix `ColorValue` typing on `<Ionicons color={...} />` in `apps/user-app/app/(tabs)/_layout.tsx`.
  - Remove/guard deprecated `backgroundColor` prop on `<StatusBar>` in `apps/user-app/app/(tabs)/foryou.tsx` and `apps/user-app/app/(tabs)/index.tsx`.
- [ ] **Fix Expo 58 / React Native 0.88 TypeScript errors in `apps/owner-app`**:
  - Fix `Tabs` / `Stack` `id` prop & `ColorValue` errors in `apps/owner-app/app/_layout.tsx` and `apps/owner-app/app/(tabs)/_layout.tsx`.
  - Update `useRef` types (`ComponentRef<typeof View>` / `ComponentRef<typeof ScrollView>`) in `apps/owner-app/components/ImageCropperModal.tsx` and `apps/owner-app/components/OwnerChatSheetModal.tsx`.
- [ ] **Remove hardcoded Google Maps API key**: Move `android.config.googleMaps.apiKey` out of `apps/user-app/app.json` into environment-driven config (`app.config.ts` / `.env`) and audit `scripts/verify-map-bounds-search.mjs` for hardcoded keys.
- [ ] **Verify full monorepo green gate**: Pass `tsc --noEmit` across all 5 TypeScript projects (`packages/api`, `user-app`, `owner-app`, `customer-web`, `admin-panel`) and pass `npm run build` for both web apps.

---

## Phase 6: Remaining Product Features

- [ ] **Deep Linking & Universal Links**:
  - Configure iOS Universal Links (`associatedDomains` + `apple-app-site-association`) and Android App Links (`intentFilters` + `assetlinks.json`) for schemes `userapp://` and `ownerapp://`.
  - Route shared property URLs, saved-search push notifications, and enquiry alerts directly into `/property/[id]`, `/enquiries`, or chat threads.
- [ ] **Rich Media Chat**:
  - Upgrade `messages` schema + Supabase Storage bucket/policies for media attachments.
  - Add photo/image attachments, voice note recording/playback, and PDF brochure/floor-plan sharing in `OwnerChatSheetModal.tsx`, `apps/user-app/app/(tabs)/messages.tsx`, and `apps/customer-web/src/app/messages/page.tsx`.
- [ ] **Automated End-to-End (E2E) Testing**:
  - Add Playwright E2E test suite for `customer-web` (search, map, property details, tour request) and `admin-panel` (login, moderation approval, region boundary CRUD).
  - Add Maestro mobile UI flows for `user-app` (map discovery, bottom sheet gestures, save search, property details) and `owner-app` (create listing, complex units, chat reply).

---

## Phase 7: Production Launch & Commercial Handover

Aligned with the [Real Estate App MVP Quotation (16 Aug 2026)](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf):

- [ ] **Role & Permission Alignment**: Confirm with stakeholder whether the quotation's `STAFF / MODERATOR` role needs to be added to `user_role` enum and `admin-panel` permission checks (currently `USER`, `OWNER`, `ADMIN`, `SUPER_ADMIN`).
- [ ] **Backend & Edge Function Deployment**: Verify all 14 migrations (`00000000000000`–`00000000000013`) and `match-saved-searches` webhook/push secrets are live on the target production Supabase instance.
- [ ] **Production Builds & Hosting**: Build Android AAB / iOS IPA via EAS (`eas.json` `production` profile) for `user-app` and `owner-app`; deploy `customer-web` and `admin-panel` with production env vars & SSL.
- [ ] **UAT & Final Handover**: Run `npm run test:e2e`, full manual UAT across all 4 roles, final documentation sync, and source-code delivery.
