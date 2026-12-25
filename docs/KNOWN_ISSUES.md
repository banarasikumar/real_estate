# Known Issues & Technical Debt

> **Last Verified**: December 25, 2026 (4K 360° Sphere Tours, YouTube Shorts Ambient Player & Saved Hooks Fix)  
> **Related Docs**: [PROJECT_STATUS.md](../PROJECT_STATUS.md) · [ROADMAP.md](../ROADMAP.md)

This tracker records active operational action items, resolved stabilization issues, and known environment gotchas.

---

## Active Action Items

### 1. StartMessaging & WhatsApp OTP Secrets on Target Supabase
- **Severity**: High (Production Auth Deployment)
- **Context**: Migrations `00000000000016`–`00000000000021` are applied on `bidoztekidogxiljrcmy`, Supabase Auth `[auth.hook.send_sms]` is wired to `send-sms-otp`, and StartMessaging (`SMS_PROVIDER=startmessaging`) is configured as the active SMS OTP dispatcher. `sendViaMetaWhatsAppCloud` in `send-sms-otp` and SMS/WhatsApp selectors across `user-app`, `owner-app`, and `customer-web` (`PhoneOtpAuthForm.tsx`) are implemented.
- **Workarounds in Place**: [`packages/api/src/properties.ts`](../packages/api/src/properties.ts) catches PostgreSQL `42703` undefined-column errors, [`packages/api/src/collections.ts`](../packages/api/src/collections.ts) / `savedCollectionsStore.ts` catch `42P01`/`PGRST205` missing-table errors with local device persistence fallback, and `user-app` / `owner-app` save `full_name` & `phone_number` after OTP verification via `updateUserProfile` / `saveUserProfile`.
- **Action Required**: Keep `STARTMESSAGING_API_KEY` (`sm_live_...`) configured on Supabase Edge Functions for SMS OTP delivery, and configure Meta Cloud API secrets (`WHATSAPP_PROVIDER=meta`, `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_WHATSAPP_OTP_TEMPLATE_NAME`) on Supabase for WhatsApp OTP delivery.

### 2. Credential Rotation Reminder (Post-Cleanup)
- **Severity**: High (Operational Security)
- **Context**: Prior to Phase 5.5, source files (`apps/user-app/app.json`, `apps/admin-panel/src/app/login/page.tsx`, and 5 `scripts/*.mjs` files) contained hardcoded Google Maps, Supabase (`service_role` / `anon`), and Super Admin credentials that remain in earlier git history.
- **Status**: All hardcoded secrets have been removed from the working codebase (`SECRET_HITS: 0` across source & doc files).
- **Action Required**: Rotate those keys and the Super Admin password in your Supabase / Google Cloud dashboards before production launch.

### 3. YouTube Shorts Embed Policy & Adaptive Quality Constraints
- **Severity**: Medium (Public Store Release Readiness)
- **Context**: `FullScreenVideoTourModal.tsx` and `AmbientShortsPlayer.tsx` use solid `#000000` opaque header and bottom dock layers during the first `4s` of playback, on pause, and on loop restart to prevent double-titles and peek-through of YouTube's native pause overlay (`🔗`, `▶ Shorts`, channel avatar/title). YouTube also enforces adaptive bitrate (ABR) and deprecated forced `setPlaybackQuality` locking in embeds.
- **Action Required**: Covering YouTube branding/watermarks can conflict with YouTube API Services Developer Policies during Google Play Store / Apple App Store review. Before public commercial launch, consider migrating property walkthrough videos to direct HD vertical MP4s hosted via the existing `property_videos` Supabase Storage bucket or a video CDN (Cloudflare Stream / Mux).

---

## Resolved in 4K 360° Sphere Tours & YouTube Shorts Ambient Player (Dec 25, 2026)

| Issue | Resolution |
|---|---|
| **`saved.tsx:1051` Render Error (`Rendered more hooks than during the previous render`)** | Moved `visibleSavedCount = useMemo(...)` above the early `if (loading) return <SavedSkeleton />;` return in [`saved.tsx`](../apps/user-app/app/(tabs)/saved.tsx). |
| **YouTube Error 153 inside Expo Go `react-native-webview`** | Switched `baseUrl` and `playerVars.origin` to `APP_EMBED_ORIGIN = 'https://com.realestate.seeker'` (matching `app.config.ts`), added `<meta name="referrer" content="strict-origin-when-cross-origin" />`, and used `YT.Player` (`host: 'https://www.youtube-nocookie.com'`) in [`FullScreenVideoTourModal.tsx`](../apps/user-app/components/property/FullScreenVideoTourModal.tsx). |
| **WebGL 1 NPOT black screen, inverted vertical swipe & broken gyroscope in 360° viewers** | Upgraded [`Panorama360ViewerModal.tsx`](../apps/user-app/components/property/Panorama360ViewerModal.tsx) and [`Panorama360Canvas.tsx`](../apps/customer-web/src/components/property/Panorama360Canvas.tsx) to a 64×32 UV-mapped 3D WebGL sphere mesh with Power-of-Two `4096×2048` mipmaps, fixed `dPitch = -dy * sens`, and implemented a native 60Hz Hybrid Gyroscope via `expo-sensors` `Gyroscope`. |
| **Only `360°` button enabled on live Supabase UUID listings** | Removed `&& !isLiveUuid` from the `videoTours` fallback in [`propertyDetails.ts`](../apps/user-app/types/propertyDetails.ts) and mirrored the `getDemoVideoMediaForProperty(..., 3)` fallback in [`page.tsx`](../apps/customer-web/src/app/property/[id]/page.tsx) (owner uploads always take priority). |
| **YouTube `|◀` / `▶|` playlist arrows on pause & center resume Play pulse collision** | Removed `playlist` / `loop` params from `playerVars` (loop handled in `onStateChange` `e.data === 0`) and removed the centered resume Play pulse overlay while preserving the initial `"Loading Short..."` spinner. |

---

## Resolved in Living Riviera 120Hz Skia Login & iOS 27 Liquid Glass Overhaul (Dec 18–19, 2026)

| Issue | Resolution |
|---|---|
| **Android Skia `MakeOffscreen` OpenGL texture distortion & StrictMode `img.dispose()` glitches** | Removed offscreen `SkImage` / `<ImageShader>` snapshots completely and moved infinity-pool water reflections into pure single-pass SkSL (`evalLagoonWater` in [`coastalWorldShader.ts`](../apps/user-app/components/auth/coastalWorldShader.ts)) with 3-harmonic perspective ocean waves, analytical distance blur, live `uOtpDigits` 1→6 room lighting, arched portal, roof slabs, soffits, and swaying palms. |
| **Botanical cypresses & palms crossing villa windows on keyboard open / randomly jumping** | Moved `leftBotanicalPath` & `rightBotanicalPath` inside `CoastalVillaAssembly` in [`LivingGlassVillaHero.tsx`](../apps/user-app/components/auth/LivingGlassVillaHero.tsx) (nested under `villaTransform` around `(centerX, horizonY)` with local root-only breeze rotation) and eliminated per-keystroke `<Canvas>` React re-renders so Skia `NativeReanimatedContainer.redraw()` never triggers 1-frame jumps. |
| **Light Mode gliding seabirds flashing flat** | Constrained `wingScaleY` in `CoastalSeabird` strictly to `[0.46, 1.00]` (`0.73 + sin(...) * 0.27`) so stroked bird paths never cross `0.0`. |
| **Typing lag / jitter on Phone, OTP, and Name screens** | Eliminated all `<BlurMask>` tags and `<Group layer={...}>` full-screen FBOs (`0` FBOs/frame), moved OTP count onto UI-thread `otpDigitCountSV` inside a memoized [`useLivingHeroController.ts`](../apps/user-app/components/auth/useLivingHeroController.ts), and conditionally mounted all 4 closed modals (`countryModalVisible`, `otpFallbackModalVisible`, `whatsMyNumberSheetVisible`, `legalModalType`) in [`login.tsx`](../apps/user-app/app/login.tsx). |
| **Android `LiquidGlassDock` 92% opaque box & top progress pill looking like a button** | Added a zero-FBO single-pass rounded-rect SDF GPU iOS 27 Liquid Glass lens (`uDockRect`) inside `COASTAL_WORLD_SKSL` (convex 22px bezel refraction + chromatic rim + silky frosted lagoon bokeh synced 1:1 on Android & iOS), lowered `LiquidGlassDock` tints to Balanced Crystal Glass (`46–48%` Dark / `52%` Light) with `>= 7:1` high-contrast inner input wells, and converted `ActProgressPips` to frameless `3.5px` airy white floating sky dots. |

---

## Resolved in 4-Step iOS Liquid Glass Auth & Login UX Polish (Dec 12, 2026)

| Issue | Resolution |
|---|---|
| **Android `BlurView` (`dimezisBlurViewSdk31Plus`) flash & ghost overlap during login step transitions** | Pre-mounted all 4 fixed `StepTransitionLayer` slots (`welcome`, `phone`, `otp`, `name`) inside `stageViewport` in [`login.tsx`](../apps/user-app/app/login.tsx), switched `animateStepChange` to `1:1` non-overlapping `±windowWidth` horizontal slides (`320ms`, `Easing.bezier(0.22, 1, 0.36, 1)`) triggered via `requestAnimationFrame` without `opacity < 1`, `scale`, or `needsOffscreenAlphaCompositing` on `BlurView`, and used static frosted pills (`headerFrostedStatic`) for header cross-fades. |
| **Name screen keyboard close/reopen bounce & blocked smartphone back gesture** | Removed `autoFocus`, pre-slide `.blur()` calls across input steps, and the `440ms` `Keyboard.isVisible()` blur-and-refocus bounce in favor of single-shot `focusFieldAfterSlide` (`360ms` post-slide `.focus()`), and wired `handleNavigateBackFromStep` to `BackHandler` so system back on `name` returns directly to `phone` while keeping the header back arrow hidden on `welcome` and `name`. |
| **Screen 1 language cards overly tall / cluttered subtext** | Streamlined Screen 1 language options inside `welcomeGlassCard` (`"Choose your language"` header, `54px` single-line `"English"` / `"हिन्दी"` rows with `34×34` frosted `Aa` / `अ` badges, no `"Continue in..."` subtext, and arrow-free `48px` Continue CTA). |

---

## Resolved in 5-Tab IA Redesign & Header Navigation Polish (Dec 12, 2026)

| Issue | Resolution |
|---|---|
| **`PersistentChatOverlay` state update during `Messages` render (`6b4031d`)** | Deferred `openWarmChat` / overlay synchronization safely outside render phase so opening `Messages` throws zero React render-phase state warnings. |
| **Header `rightAction` & Bell icon vertical misalignment across collapsed/expanded scroll (`c97dbe2`)** | Anchored `rightActionAnchor` to `top: titleTop` inside a `36px`-tall (`justifyContent: 'center'`) slot animated by `titleTargetDeltaY` in [`FloatingCollapsibleHeader.tsx`](../apps/user-app/components/ui/FloatingCollapsibleHeader.tsx), and unified all four tab headers (`Curated for You`, `Saved`, `Messages`, `Account`) on the uppercase `eyebrow` layout. |
| **Saved `CollectionsStrip` TypeScript strictness (`c97dbe2`)** | Removed unsupported `accessibilityState` prop on [`TactilePressable.tsx`](../apps/user-app/components/ui/TactilePressable.tsx) callers in [`CollectionsStrip.tsx`](../apps/user-app/components/saved/CollectionsStrip.tsx) so `tsc --noEmit` passes across `6/6` workspace checks. |

---

## Resolved in Adriatic Atelier Theme & Wave M0–M5 Overhaul (Dec 8–11, 2026)

| Issue | Resolution |
|---|---|
| **Map pin visibility vs street/park/dark map tiles** | Upgraded markers in `MobileMapboxView.tsx`, `MapboxView.tsx`, and `GoogleMapView.tsx` to **Solid Signature Map Pins** (`#CA452E` Terracotta Coral unselected on street/satellite maps, `#38BAC8` Sea-Glass Cyan with `#0B1618` ink on dark maps, `#0D6E7A` Basalt Lagoon selected) defined cleanly in [`packages/theme/src/palettes.ts`](../packages/theme/src/palettes.ts). |
| **Dark-mode primary foreground contrast on Sea-Glass Cyan (`#38BAC8`)** | Enforced `#0B1618` deep ink (`7.90:1` AAA contrast) and `#289CA9` hover/pressed states across `@real-estate/theme`, `@real-estate/ui`, `customer-web`, `admin-panel`, `user-app`, and `owner-app`, while intentionally preserving deep `#0D6E7A` + white ink on outgoing chat bubbles (`messages/page.tsx`, `ChatMediaBubble.tsx`) for crisp read-tick legibility. |
| **Duplicate mobile palette definitions & legacy `$` INR formatting regressions** | Consolidated [`apps/user-app/theme/tokens.ts`](../apps/user-app/theme/tokens.ts) and [`apps/owner-app/theme/tokens.ts`](../apps/owner-app/theme/tokens.ts) to import directly from `@real-estate/theme`, fixed legacy `$` INR display strings in `owner-app` & `admin-panel`, and added PostgreSQL `42703` fallback in [`packages/api/src/properties.ts`](../packages/api/src/properties.ts). |

---

## Resolved in Instant Fluid Chat & Messaging Polish (Dec 7, 2026)

| Issue | Resolution |
|---|---|
| **Android Expo Go chat open-transition latency** | Replaced synchronous modal stack mounting with pre-warmed [`PersistentChatOverlay.tsx`](../apps/user-app/components/chat/PersistentChatOverlay.tsx) + [`ChatThreadCanvas.tsx`](../apps/user-app/components/chat/ChatThreadCanvas.tsx), unified `@repo/api` [`chatStore.ts`](../packages/api/src/chatStore.ts) + `00000000000015_fast_inbox_bootstrap_rpc.sql`, pre-baked multi-DPI WebP wallpapers, and 60/120Hz iOS ProMotion `-24%` parallax transitions. |
| **Post-back unclickable inbox delay in `user-app`** | Updated `SPRINGS.iosPush` to Reanimated 4 `energyThreshold: 2e-5`, switched overlay host to `pointerEvents={isOpen ? 'box-none' : 'none'}`, added zero-render `markWarmChatClosing` (`chatOverlayController.ts`), and completed closing immediately via `useAnimatedReaction` at `chatSlideX >= screenWidth - 1`. |
| **Sent / multi-line messages hidden under composer (`inverted` `FlatList`)** | Removed `maintainVisibleContentPosition` from inverted `FlatList`s in [`ChatThreadCanvas.tsx`](../apps/user-app/components/chat/ChatThreadCanvas.tsx) and [`OwnerChatSheetModal.tsx`](../apps/owner-app/components/OwnerChatSheetModal.tsx), compensated `listGlideY` for multiline dock shrink, added post-send `scrollToOffset({ offset: 0 })` guards, and updated `customer-web` `scrollToBottom` to `{ behavior, block: "end" }`. |
| **Disabled WhatsApp / phone tooltips not appearing on Android** | Permanently mounted tooltip anchors in `ChatThreadCanvas.tsx` and `OwnerChatSheetModal.tsx` with `pointerEvents` toggle, `zIndex: 60`, and `elevation: 24`, removing `accessibilityState={{ disabled }}` so taps always fire. |

---

## Resolved in Phase 5.5 (Nov 21, 2026)

| Issue | Resolution |
|---|---|
| **Missing `next/*` modules in web apps** | Removed partial/corrupt `next` & `.next` dirs, reinstalled cleanly, and verified `customer-web` + `admin-panel` `type-check` and Next.js `16.4.6` Turbopack builds pass (`2/2`). |
| **Expo 58 / RN 0.88.1 TypeScript errors** | Fixed `ColorValue` in `(tabs)/_layout.tsx`, removed deprecated `StatusBar` props (`foryou.tsx`, `index.tsx`, `FullScreenPhotoGalleryModal.tsx`), added `<Stack id={undefined}>` / `<Tabs id={undefined}>` in `owner-app`, migrated refs to `ComponentRef<typeof ...>`, and typed `<WebView<{}>>` for `react-native-webview@14.0.1` (`6/6` workspace `type-check` tasks pass `npm run type-check`). |
| **Deleted `package-lock.json` & no-op CI type-check** | Regenerated `package-lock.json`, restored intact `@turbo/windows-64` & `@next/swc-win32-x64-msvc` binaries, and wired `type-check` into [`turbo.json`](../turbo.json), root [`package.json`](../package.json), and workspace manifests. |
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
- **Android Stuck Keyboard with Native `<Modal>` Over Active `TextInput`**: Opening a native RN `<Modal>` over a focused Android `TextInput` can freeze `useAnimatedKeyboard` / `WindowInsetsAnimationCompat` height. Render quick-action trays (attachments, templates) in-tree above the composer and dismiss the keyboard before presenting full modals (`forceHiddenSV` guard in [`apps/user-app/components/chat/ChatThreadCanvas.tsx`](../apps/user-app/components/chat/ChatThreadCanvas.tsx)).
- **Avoid Per-Item Reanimated Hook Allocation in Static Lists**: Never call `useSharedValue` / `useAnimatedStyle` unconditionally inside every chat bubble row when only newly inserted messages animate — short-circuit in a lightweight outer wrapper before mounting the animated inner component (`AnimatedMessageRow` → `AnimatedMessageRowInner`).
- **Reanimated 4 `withSpring` Thresholds**: Reanimated 4 ignores Reanimated 3's `restDisplacementThreshold` and `restSpeedThreshold` (falling back to `energyThreshold: 6e-9`, which extends spring settle times by seconds on wide transforms); always set `energyThreshold` (e.g. `2e-5`) explicitly.
- **RN `0.88.1` `<TextInput>` Formatted Children & Readonly `TextStyle`**: `<TextInput>` throws a Fabric invariant if both `value` and formatted `<Text>` children are passed — omit `value` when rendering styled children and clear via `inputRef.current?.clear()`. Also, RN `0.88.1` `TextStyle` properties are `readonly` in TypeScript, so compose conditional styles via object-literal spreads rather than mutation.
- **Avoid `maintainVisibleContentPosition` on `inverted={true}` `FlatList`s**: Upward history pagination appends to the end of inverted `data` without shifting `contentOffset.y`, whereas `maintainVisibleContentPosition` locks older messages in place when new index-`0` messages insert and hides tall sent bubbles beneath the input dock.
- **Android `ExpoBlurView` (`dimezisBlurViewSdk31Plus`) Animated Compositing & Skia `SurfaceView` Blur**: Animating `opacity < 1`, `scale`, or `needsOffscreenAlphaCompositing` on Android `BlurView` causes flicker/tearing, and Android `BlurTargetView` cannot capture a hardware Skia `SurfaceView` without dropping to slow `TextureView` copies. For frosted/refracting glass over a Skia `<Canvas>`, evaluate the frosted bokeh & curved-bezel refraction directly inside the single existing Skia SkSL shader (synced via UI-thread `SharedValue` bounds), and never stack a second Skia `<Canvas>` on top of a Skia `<Canvas>` on Android.
- **Skia `2.14.0` (`@shopify/react-native-skia`) `MakeOffscreen`, `img.dispose()`, & `redraw()` Gotchas**: Never call `Skia.Surface.MakeOffscreen` from JS `useMemo` (races Android Ganesh's shared GL render thread) or manually call `img.dispose()` in React `useEffect` cleanup (breaks under React 19 StrictMode; Skia's native recorder already ref-counts `SkImage`/`SkPath`). Keep animated `<Canvas>` components `React.memo`-isolated with UI-thread `SharedValue`s so typing does not trigger JS-thread `NativeReanimatedContainer.redraw()` 1-frame glitches, and avoid `<BlurMask>` / `<Group layer={...}>` per-frame FBOs inside 120Hz hero loops.
