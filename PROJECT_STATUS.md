# Real Estate Monorepo — Project Status & Brain Memory

> **Last Updated**: November 21, 2026  
> **Repository**: `banarasikumar/real_estate`  
> **Active Branch**: `main` (HEAD `734b2db`)  
> **Stack**: Turborepo (`npm@10.8.1`) | Expo SDK `~58.0.0` (React Native `0.88.1` / React `19.3.1`) | Next.js `^16.3.3` | Supabase | Mapbox GL JS v3  
> **Related Docs**: [README](./README.md) · [ROADMAP](./ROADMAP.md) · [Known Issues](./docs/KNOWN_ISSUES.md) · [Architecture](./docs/system_architecture.md) · [Database Schema](./docs/database_schema.md)

---

## 1. Executive Summary

This monorepo implements a multi-role luxury real estate platform localized for India (strict `₹` INR formatting across all clients and **120** synchronized demo listings across Mumbai, Bangalore, New Delhi, Ranchi, and Goa).

- **Phases 1–4** and most of **Phase 5** are implemented across all 4 applications (`user-app`, `owner-app`, `customer-web`, `admin-panel`), `@repo/api`, and 14 Supabase migrations + 1 Edge Function.
- **Recent infrastructure shift (Nov 21, 2026)**: Both mobile apps were upgraded from Expo SDK 57 to **Expo SDK 58 / React Native 0.88.1 / React 19.3.1** (`c529857`), and Supabase publishable-key fallbacks + `.env` keys were updated (`734b2db`), along with installing local `.agent/` GSD planning tooling.
- **Current priority**: Resolve the post-upgrade TypeScript & workspace dependency regressions listed below before building Phase 6 features.

---

## 2. Live Workspace Health (`tsc --noEmit` Verified Nov 21, 2026)

| Workspace | Status | Summary of Findings | Details |
|---|---|---|---|
| `packages/api` (`@repo/api`) | **PASS (0 errors)** | Compiles cleanly. | [client.ts](./packages/api/src/client.ts) |
| `apps/user-app` | **FAIL** | RN 0.88 / Expo 58 strict typing errors (`ColorValue` in tab icons, `StatusBar` `backgroundColor` removed). | [Known Issues §2](./docs/KNOWN_ISSUES.md#2-mobile-apps-failing-tsc---noemit-after-expo-sdk-58--rn-0881-upgrade) |
| `apps/owner-app` | **FAIL** | Expo Router `Tabs`/`Stack` `id` prop, `ColorValue`, and RN 0.88 function-component `useRef` errors. | [Known Issues §2](./docs/KNOWN_ISSUES.md#2-mobile-apps-failing-tsc---noemit-after-expo-sdk-58--rn-0881-upgrade) |
| `apps/customer-web` | **FAIL** | `Cannot find module 'next/link'`, `'next/navigation'`, `'next/types.js'` (`node_modules/next` incomplete/corrupt). | [Known Issues §1](./docs/KNOWN_ISSUES.md#1-web-apps-failing-tsc---noemit-missing-next-modules) |
| `apps/admin-panel` | **FAIL** | `Cannot find module 'next/navigation'`, `'next/dynamic'` (`apps/admin-panel/node_modules/next` missing). | [Known Issues §1](./docs/KNOWN_ISSUES.md#1-web-apps-failing-tsc---noemit-missing-next-modules) |
| CI (`.github/workflows/ci.yml`) | **AT RISK** | `npm ci` requires `package-lock.json`, which was deleted in `c529857`. | [Known Issues §3](./docs/KNOWN_ISSUES.md#3-deleted-package-lockjson-breaks-github-actions-ci) |

---

## 3. Delivered Capabilities by Application

Full historical feature checklists live in [ROADMAP.md](./ROADMAP.md); code/route maps live in [docs/system_architecture.md](./docs/system_architecture.md).

### `apps/user-app` (Seeker Mobile App — Expo 58)
- **Map Discovery & Zillow Physics**: Mapbox GL JS v3 WebGL map (`MobileMapboxView.tsx`), inverted polygon boundary focus mask, zoom-dependent LOD clustering (`markerClustering.ts`), multi-unit building drawer (`MobileBuildingDrawer.tsx`), freehand lasso touch drawing (`MobileTouchDrawOverlay.tsx`), and Reanimated + `Gesture.Simultaneous` tri-state bottom sheet (`MobileTriStateBottomSheet.tsx`) with borderless search-bar fusion and zero-bleed PEEK mode.
- **Luxury Property Details**: Parallax hero carousel, OLED black lightbox with room filters & pinch-zoom, dual-mode Sale/Rent SVG mortgage calculator, tabbed `Photos | Floor Plan | 3D Tour` viewer, Walk/Transit/Bike & GreatSchools scores, and 7-day tour booking synced to `enquiries` (`app/property/[id].tsx`).
- **AI Discovery & Saved Alerts**: Hybrid "Curated for You" tab (`app/(tabs)/foryou.tsx`) backed by `get_property_recommendations`, FormSheet save-search modal (`MobileSaveSearchModal.tsx`), and segmented `Saved Homes | Saved Searches` portal with Undo toast (`app/(tabs)/saved.tsx`).

### `apps/owner-app` (Owner Mobile App — Expo 58)
- **Listing & Location Tools**: Interactive Mapbox pin-dropper and building footprint polygon drawer (`OwnerMapPinPickerModal.tsx`), photo cropper (`ImageCropperModal.tsx`), and multi-unit tower toggle (`app/(tabs)/create-property.tsx`).
- **Multi-Unit Complex Manager**: Tower inventory screen (`app/complex/[id].tsx`) with floor/availability tabs (`All | Available | Reserved | Sold`) and unit management.
- **Real-Time Leads & Analytics**: Live Chats & Tour Requests inbox (`app/(tabs)/enquiries.tsx`, `OwnerChatSheetModal.tsx`) with delivery/read ticks (`MessageStatusTicks.tsx`), plus Apple-HIG Owner Analytics Dashboard (`app/(tabs)/index.tsx`) with KPIs, cubic-bezier SVG trend chart, conversion funnel, market price comps, and top-performing leaderboard.

### `apps/customer-web` (Public Web Portal — Next.js 16)
- **Feature Parity**: Mapbox GL JS v3 discovery (`MapboxView.tsx`, `MapControlsOverlay.tsx`, `MapPropertyPopup.tsx`), tabbed media viewer + lightbox, interactive SVG mortgage/rental calculator, sticky tour booking widget with calendar export, neighborhood scores, and telemetry view tracking.

### `apps/admin-panel` (Admin Console — Next.js 16)
- **Moderation & GIS**: Listing moderation queue (`ModerationQueue.tsx`) with deed verification, photo lightbox, and approval/rejection workflows; Mapbox polygon boundary manager (`CityBoundaryManager.tsx`) with GIS metrics and point-in-polygon tester; role-guarded admin & user management (`AdminAuthGuard.tsx`, `app/users/page.tsx`).

### `supabase/` & `@repo/api`
- **Database**: 14 SQL migrations (`00000000000000`–`00000000000013`) covering roles, RLS, Realtime chat/enquiries/notifications/regions, soft deletes, spatial indexes, multi-unit complexes, `search_regions`, `property_views` telemetry, and hybrid AI recommendations.
- **Edge Function**: `match-saved-searches` (Deno) evaluating `INSERT`/`UPDATE` property webhooks against saved search filters and Jordan-curve boundary polygons to trigger DB notifications and Expo push alerts.

---

## 4. Recent Git History (HEAD `734b2db`)

| Commit | Date | Summary | Scope |
|---|---|---|---|
| `734b2db` | Nov 21, 2026 | Add publishable key fallback in `packages/api/src/client.ts` & add `.agent/` GSD tooling | `packages/api`, `.agent` |
| `c529857` | Nov 21, 2026 | Upgrade Expo mobile apps to SDK 58 / RN 0.88.1 / React 19.3.1 (deleted `package-lock.json`) | `user-app`, `owner-app`, `ui` |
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
| `ba8df60f` | Sep 18, 2026 | Implement `owner-app` Mapbox pin-drop, multi-unit complex manager, realtime chat | `owner-app`, `@repo/api` |
| `b4d5d12d` | Sep 18, 2026 | Implement `user-app` saved searches modal, Edge Function alerts, saved portal | `user-app`, `@repo/api`, Edge Func |
| `d13b4f67` | Sep 18, 2026 | Implement `user-app` luxury property details experience | `user-app` |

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
2. **Secret Hygiene**: Never commit Mapbox tokens, Supabase keys, or Google Maps keys. Store all credentials only in gitignored `.env` / `.env.local` files (UTF-8 without BOM).
3. **TypeScript Gate**: Verify `tsc --noEmit` passes across all affected workspaces before marking code tasks complete.
4. **Design Standard**: Maintain Apple HIG / iOS 18 fidelity (frosted glass surfaces, tactile Reanimated/RNGH physics, clean typography, strict INR `₹` formatting).
5. **Keep Docs Synchronized**: At the end of any feature, bugfix, migration, or dependency upgrade, update:
   - `PROJECT_STATUS.md` (health table, commit summary, stack versions)
   - [ROADMAP.md](./ROADMAP.md) (check off completed items / add new backlog items)
   - [docs/KNOWN_ISSUES.md](./docs/KNOWN_ISSUES.md) (close fixed issues / log new ones)
   - [docs/database_schema.md](./docs/database_schema.md) or [docs/system_architecture.md](./docs/system_architecture.md) if routes, modules, or tables changed.
