# Known Issues & Technical Debt

> **Last Verified**: November 21, 2026 (`main` @ `734b2db`)  
> **Related Docs**: [PROJECT_STATUS.md](../PROJECT_STATUS.md) · [ROADMAP.md](../ROADMAP.md)

This tracker lists verified build errors, dependency breaks, security hygiene items, and environment gotchas observed directly in the repository.

---

## 1. Web Apps Failing `tsc --noEmit` (Missing `next/*` Modules)

- **Severity**: Critical
- **Affected Workspaces**:
  - `apps/customer-web` (`npx tsc --noEmit --project apps/customer-web/tsconfig.json` -> exit `-1`)
  - `apps/admin-panel` (`npx tsc --noEmit --project apps/admin-panel/tsconfig.json` -> exit `2`)
- **Symptoms**:
  - `error TS2307: Cannot find module 'next/link'`, `'next/navigation'`, `'next/dynamic'`, and `'next/types.js'`.
- **Verified Root Cause**:
  - `node_modules/next/package.json` and `apps/customer-web/node_modules/next/package.json` are missing (`node_modules/next` only contains partial `dist`/`font` folders without `package.json` or `types`), and `apps/admin-panel/node_modules/next` does not exist. This likely resulted from an incomplete install around commit `c529857`.
- **Fix Path**:
  - Clean stale `node_modules` / `.next` artifacts and run a fresh `npm install` from the monorepo root, then re-verify `tsc --noEmit` and `npm run build` for both web apps.

---

## 2. Mobile Apps Failing `tsc --noEmit` After Expo SDK 58 / RN 0.88.1 Upgrade

- **Severity**: Critical
- **Introduced In**: Commit `c529857` (upgrade from Expo SDK 57 to Expo `~58.0.0`, React Native `0.88.1`, React `19.3.1`).

### `apps/user-app` Failures
1. **`ColorValue` mismatch on `<Ionicons>`** ([apps/user-app/app/(tabs)/_layout.tsx](../apps/user-app/app/%28tabs%29/_layout.tsx) lines 44, 54, 64, 75, 87, 138):
   - `tabBarIcon` provides `color: ColorValue` (which in RN 0.88 includes `____ColorValue_Internal` / `null`), causing `TS2322` against `@expo/vector-icons`.
   - **Fix**: Coerce or narrow `typeof color === 'string' ? color : ...` (or `String(color)`).
2. **`StatusBar` `backgroundColor` prop removed** ([apps/user-app/app/(tabs)/foryou.tsx](../apps/user-app/app/%28tabs%29/foryou.tsx#L594), [apps/user-app/app/(tabs)/index.tsx](../apps/user-app/app/%28tabs%29/index.tsx#L693)):
   - `error TS2769`: `Property 'backgroundColor' does not exist on type ... StatusBar` in RN 0.88 edge-to-edge types.
   - **Fix**: Remove `backgroundColor` from React Native `<StatusBar>` (rely on container background / edge-to-edge) or switch to `expo-status-bar`.

### `apps/owner-app` Failures
1. **Missing `id` prop & `ColorValue` in Expo Router layouts**:
   - [apps/owner-app/app/(tabs)/_layout.tsx](../apps/owner-app/app/%28tabs%29/_layout.tsx) line 8 (`TS2741` missing `id` on `<Tabs>`) and lines 41, 51, 61, 73, 83 (`TS2322` `ColorValue` on `<Ionicons>`).
   - [apps/owner-app/app/_layout.tsx](../apps/owner-app/app/_layout.tsx) line 15 (`TS2741` missing `id` on `<Stack>`).
2. **RN 0.88 function-component `useRef` errors**:
   - [apps/owner-app/components/ImageCropperModal.tsx](../apps/owner-app/components/ImageCropperModal.tsx) lines 275, 813, 816 (`useRef<View>` no longer provides `.measure` directly because `View` is typed as a function component).
   - [apps/owner-app/components/OwnerChatSheetModal.tsx](../apps/owner-app/components/OwnerChatSheetModal.tsx) lines 66, 404 (`useRef<ScrollView>` fails `.scrollToEnd` and `ref` assignment).
   - **Fix**: Replace `useRef<View>(null)` / `useRef<ScrollView>(null)` with `useRef<ComponentRef<typeof View>>(null)` and `useRef<ComponentRef<typeof ScrollView>>(null)` (imported from `react`).

---

## 3. Deleted `package-lock.json` Breaks GitHub Actions CI

- **Severity**: High
- **Affected File**: [`.github/workflows/ci.yml`](../.github/workflows/ci.yml#L24)
- **Cause**: Commit `c529857` removed `package-lock.json`. GitHub Actions runs `npm ci`, which exits with an error whenever `package-lock.json` is absent.
- **Note on CI Script**: `.github/workflows/ci.yml` also runs `npm run type-check --if-present`, whereas root `package.json` currently has no `type-check` script (only `build`, `dev`, `lint`, `format`, `db:push`, `test:e2e`) and mobile apps use `"check-types": "tsc --noEmit"`. Aligning root/turbo `check-types` or `type-check` scripts will make CI actually enforce TypeScript checks.

---

## 4. Hardcoded API Key Hygiene

- **Severity**: High
- **Affected File**: [`apps/user-app/app.json`](../apps/user-app/app.json#L19)
- **Finding**: `expo.android.config.googleMaps.apiKey` contains a hardcoded Google Maps API key directly in source control, even though `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` is already defined in `.env`.
- **Also Check**: Inspect [`scripts/verify-map-bounds-search.mjs`](../scripts/verify-map-bounds-search.mjs) and [`scripts/backfill-property-coordinates.mjs`](../scripts/backfill-property-coordinates.mjs) to ensure no legacy Supabase anon keys remain hardcoded in utility scripts.
- **Fix**: Switch to `app.config.ts` / `app.config.js` reading `process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` and rotate any exposed keys if needed.

---

## 5. Known Environment & Tooling Gotchas

- **PowerShell `.env` UTF-16 Encoding Trap**: Writing `.env` files with PowerShell `>` or `Out-File` defaults to UTF-16LE with null bytes, which breaks Mapbox GL JS tokens inside WebViews. Always write `.env` files as UTF-8 without BOM.
- **Next.js 16 Auto-Generated `AGENTS.md` / `CLAUDE.md`**: Running `next dev` inside `apps/customer-web` and `apps/admin-panel` writes/updates `AGENTS.md` and `CLAUDE.md` in those app folders (`node_modules/next/dist/server/lib/generate-agent-files.js`). Commit them when changed so `git status` stays clean.
- **Dual Demo Property Sources**: Demo data currently exists in both [`packages/api/src/demoProperties.ts`](../packages/api/src/demoProperties.ts) and [`apps/user-app/data/mockProperties.ts`](../apps/user-app/data/mockProperties.ts) (both have 120 listings across 5 cities). Keep them synchronized or consolidate to `@repo/api` when refactoring.
