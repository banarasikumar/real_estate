# Known Issues & Technical Debt

> **Last Verified**: November 21, 2026 (Post-Phase 5.5 Stabilization)  
> **Related Docs**: [PROJECT_STATUS.md](../PROJECT_STATUS.md) · [ROADMAP.md](../ROADMAP.md)

This tracker records active operational action items, resolved stabilization issues, and known environment gotchas.

---

## Active Action Items

### Credential Rotation Reminder (Post-Cleanup)
- **Severity**: High (Operational Security)
- **Context**: Prior to Phase 5.5, source files (`apps/user-app/app.json`, `apps/admin-panel/src/app/login/page.tsx`, and 5 `scripts/*.mjs` files) contained hardcoded Google Maps, Supabase (`service_role` / `anon`), and Super Admin credentials that remain in earlier git history.
- **Status**: All hardcoded secrets have been removed from the working codebase (`SECRET_HITS: 0` across 170 source & doc files).
- **Action Required**: Rotate those keys and the Super Admin password in your Supabase / Google Cloud dashboards before production launch.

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
