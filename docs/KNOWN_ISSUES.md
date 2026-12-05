# Known Issues & Technical Debt

> **Last Verified**: December 5, 2026 (Post-Wave 0–3 `user-app` Polish & Dedicated Chat Merge on `main` `7389c23`)  
> **Related Docs**: [PROJECT_STATUS.md](../PROJECT_STATUS.md) · [ROADMAP.md](../ROADMAP.md)

This tracker records active operational action items, resolved stabilization issues, and known environment gotchas.

---

## Active Action Items

### Credential Rotation Reminder (Post-Cleanup)
- **Severity**: High (Operational Security)
- **Context**: Prior to Phase 5.5, source files (`apps/user-app/app.json`, `apps/admin-panel/src/app/login/page.tsx`, and 5 `scripts/*.mjs` files) contained hardcoded Google Maps, Supabase (`service_role` / `anon`), and Super Admin credentials that remain in earlier git history.
- **Status**: All hardcoded secrets have been removed from the working codebase (`SECRET_HITS: 0` across source & doc files).
- **Action Required**: Rotate those keys and the Super Admin password in your Supabase / Google Cloud dashboards before production launch.

### Android Expo Go Chat Open-Transition Latency (Under Investigation)
- **Severity**: Medium (Mobile UX Performance)
- **Context**: In `apps/user-app`, tapping a conversation card in [`app/(tabs)/messages.tsx`](../apps/user-app/app/(tabs)/messages.tsx) to open [`app/chat/[id].tsx`](../apps/user-app/app/chat/%5Bid%5D.tsx) can still exhibit a noticeable pause in Android Expo Go dev mode before the slide animation starts, because `chat/[id]` is a large `transparentModal` stack screen mounted synchronously off-screen (`chatSlideX = +screenWidth`) above keep-alive tabs (`detachInactiveScreens={false}` with Tab 0's live `WebView` map) and statically imports heavy media modules (`expo-audio`, `expo-image-picker`, `expo-document-picker`, `react-native-svg`).
- **Mitigations Already Landed**: Replaced `toLocale*` (`Intl`) with [`utils/fastDateFormat.ts`](../apps/user-app/utils/fastDateFormat.ts), windowed rendering (`15` + `30`), eliminated static-row Reanimated hooks (`AnimatedMessageRowInner`), deferred `useAnimatedKeyboard` (`KeyboardSyncBridge`), lazy-mounted attachment/template sheets, switched `ResidenceCard` to native `<Pressable>`, and added dev-only `[perf]` instrumentation ([`utils/perfTrace.ts`](../apps/user-app/utils/perfTrace.ts)).
- **Next Step**: Capture `[perf]` timings in dev mode and test with `npm run dev --workspace=user-app -- --no-dev --minify`; if the Fragment mount cost remains noticeable, follow up with either a persistent warm chat sheet or an opaque native `slide_from_right` stack screen with lazy media imports.

---

## Resolved in Phase 5.5 (Nov 21, 2026)

| Issue | Resolution |
|---|---|
| **Missing `next/*` modules in web apps** | Removed partial/corrupt `next` & `.next` dirs, reinstalled cleanly, and verified `customer-web` + `admin-panel` `type-check` and Next.js `16.4.6` Turbopack builds pass (`2/2`). |
| **Expo 58 / RN 0.88.1 TypeScript errors** | Fixed `ColorValue` in `(tabs)/_layout.tsx`, removed deprecated `StatusBar` props (`foryou.tsx`, `index.tsx`, `FullScreenPhotoGalleryModal.tsx`), added `<Stack id={undefined}>` / `<Tabs id={undefined}>` in `owner-app`, migrated refs to `ComponentRef<typeof ...>`, and typed `<WebView<{}>>` for `react-native-webview@14.0.1` (`5/5` workspaces pass `npm run type-check`). |
| **Deleted `package-lock.json` & no-op CI type-check** | Regenerated `package-lock.json`, restored intact `@turbo/windows-64` & `@next/swc-win32-x64-msvc` binaries, and wired `type-check` into [`turbo.json`](../turbo.json), root [`package.json`](../package.json), and all 5 workspace manifests. |
| **Hardcoded API keys & credentials** | Replaced `apps/user-app/app.json` with [`apps/user-app/app.config.ts`](../apps/user-app/app.config.ts), cleared pre-filled login state in [`apps/admin-panel/src/app/login/page.tsx`](../apps/admin-panel/src/app/login/page.tsx), and updated all 5 `scripts/*.mjs` files to require env vars. |

---

## Known Environment & Tooling Gotchas

- **`react-native-webview@14.0.1` TypeScript Generic Default**: `node_modules/react-native-webview/index.d.ts` declares `WebView<P = undefined> extends Component<WebViewProps & P>`. Under React 19 / TypeScript strict checks, omitting the generic resolves props to `never`/`undefined`; use `<WebView<{}> ... />` and `useRef<WebView<{}>>(null)`.
- **Windows Truncated Native Optional Dependencies**: If `turbo` throws `spawn EFTYPE` or Next.js Turbopack complains `next-swc.win32-x64-msvc.node is not a valid Win32 application`, check for truncated binaries in `node_modules/@turbo`, `node_modules/@next`, or `node_modules/@img`, delete the affected package directory, and run `npm install`. Avoid running `npm install` while Expo Metro (`8081`/`8082`) holds locks if upgrading native packages.
- **PowerShell `.env` UTF-16 Encoding Trap**: Writing `.env` files with PowerShell `>` or `Out-File` defaults to UTF-16LE with null bytes, which breaks Mapbox GL JS tokens inside WebViews. Always write `.env` files as UTF-8 without BOM.
- **Next.js 16 Auto-Generated `AGENTS.md` / `CLAUDE.md`**: Running `next dev` inside `apps/customer-web` and `apps/admin-panel` writes/updates `AGENTS.md` and `CLAUDE.md` in those app folders (`node_modules/next/dist/server/lib/generate-agent-files.js`). Commit them when changed so `git status` stays clean.
- **Dual Demo Property Sources**: Demo data currently exists in both [`packages/api/src/demoProperties.ts`](../packages/api/src/demoProperties.ts) and [`apps/user-app/data/mockProperties.ts`](../apps/user-app/data/mockProperties.ts) (both have 120 listings across 5 cities). Keep them synchronized or consolidate to `@repo/api` when refactoring.
- **RN `0.88.1` Strict TypeScript Surface**: `StyleSheet.absoluteFillObject` and `InteractionManager` are omitted from RN `0.88.1` TypeScript exports (use `StyleSheet.absoluteFill` in style arrays and `requestAnimationFrame` / `setTimeout`), and `<StatusBar>` accepts only `barStyle` (no `backgroundColor` or `translucent`).
- **Expo Router SDK 58 Async Queue (`router.push`) vs `dispatchSync`**: `router.push()` enqueues intents through `RoutingQueueProvider` + `RoutingQueueDrainer` across two React render/effect cycles. For latency-critical screen pushes (e.g., property card taps), walk up to the root stack navigator and call `dispatchSync` with `{ type: 'PUSH', payload: { name, params } }` (falling back to `router.push`).
- **Android `Gesture.Tap()` & `TapGestureHandler` Limits**: `maxDurationMs` defaults to `500ms` and parses via Android `config.getInt(...)` (32-bit signed `Int` — pass e.g. `60000`, never `Number.MAX_SAFE_INTEGER`). Delay press-down visuals (`~80ms`) inside scrollable cards so horizontal photo swipes and vertical drags show zero false press flash.
- **Android `Image` `fadeDuration` & Metro Windows Scoping**: Android `<Image>` defaults to `fadeDuration={300}` even for RAM-cached Fresco images — pass `fadeDuration={0}` when Reanimated controls opacity cross-fades; [`apps/user-app/metro.config.js`](../apps/user-app/metro.config.js) scopes `watchFolders`/`blockList` for Windows Expo Go.
- **Hermes Android `Intl` (`toLocaleTimeString` / `toLocaleDateString`) Overhead**: Calling `Date.prototype.toLocale*` inside chat message lists or inbox cards allocates `Intl.DateTimeFormat` instances per call and stalls renders on Hermes Android. Always use [`apps/user-app/utils/fastDateFormat.ts`](../apps/user-app/utils/fastDateFormat.ts) in hot list/bubble paths.
- **Android Stuck Keyboard with Native `<Modal>` Over Active `TextInput`**: Opening a native RN `<Modal>` over a focused Android `TextInput` can freeze `useAnimatedKeyboard` / `WindowInsetsAnimationCompat` height. Render quick-action trays (attachments, templates) in-tree above the composer and dismiss the keyboard before presenting full modals (`forceHiddenSV` guard in [`apps/user-app/app/chat/[id].tsx`](../apps/user-app/app/chat/%5Bid%5D.tsx)).
- **Avoid Per-Item Reanimated Hook Allocation in Static Lists**: Never call `useSharedValue` / `useAnimatedStyle` unconditionally inside every chat bubble row when only newly inserted messages animate — short-circuit in a lightweight outer wrapper before mounting the animated inner component (`AnimatedMessageRow` → `AnimatedMessageRowInner`).
