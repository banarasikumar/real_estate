# Real Estate Platform Monorepo

A multi-role, India-localized luxury real estate marketplace connecting **Property Seekers**, **Property Owners**, and **Platform Administrators** on a shared Supabase + PostgreSQL backend, Mapbox GL JS v3 mapping engine, shared `@real-estate/theme` (**Adriatic Atelier** Light & Deep Basalt Dark 4-role design system with Solid Signature Map Pins), and Turborepo workspace.

---

## Documentation Hub

Read these files in order — they are structured so you do not need to scan the entire codebase to get oriented:

| Document | Purpose | When to Read |
|---|---|---|
| [**PROJECT_STATUS.md**](./PROJECT_STATUS.md) | Live system health, `tsc` & Next.js build results, recent commits, active ports, and session rules | Start of every session |
| [**ROADMAP.md**](./ROADMAP.md) | Completed phases (Phases 1–5.10: Rich Media Chat, Waves 0–4, Master Overhaul M0–M5, Adriatic Atelier, 5-Tab IA, Pro Filters & Voice Search, 120Hz Skia Living Riviera Login, 4K 360° Sphere Tours & YouTube Shorts Ambient Player), remaining items, and launch prep | Planning next work |
| [**docs/KNOWN_ISSUES.md**](./docs/KNOWN_ISSUES.md) | Operational credential/migration/YouTube-embed reminders, resolved stabilization log, and Expo 58 / RN 0.88 / Skia 2.14 environment gotchas | Before fixing builds or deploying |
| [**docs/system_architecture.md**](./docs/system_architecture.md) | Monorepo layout, architecture diagram, all app routes, `@repo/api` / `@real-estate/theme` modules, and scripts | Navigating or adding features |
| [**docs/database_schema.md**](./docs/database_schema.md) | All 24 SQL migrations (`000000`–`000023`), tables, RLS roles, Postgres RPCs, Storage buckets, Realtime tables, and Edge Functions | Touching backend, SQL, or types |
| [**MVP Quotation PDF**](./docs/Real%20Estate%20App%20MVP%20Quotatation%2016%20Aug%202026.pdf) | Original commercial scope, roles, timelines, and handover terms (Aug 16, 2026) | Checking contractual scope |

---

## Workspace Matrix

| Workspace | Package Name | Purpose | Key Stack & Versions | Default Port |
|---|---|---|---|---|
| `apps/user-app` | `user-app` | Property Seeker mobile app (Liquid Glass splash, Living Riviera auth, `Explore` + FOV location + Voice Search + Pro Filters, `For You`, `Saved` Collections & Compare, Unified `Messages`, `Account` Hub, 4K 360° sphere tours, Ambient YouTube Shorts player, fluid chat) | Expo `~58.0.0`, React Native `0.88.1`, React `19.3.1`, `@shopify/react-native-skia` `2.14.0`, `expo-sensors`, `expo-splash-screen`, Expo Router, Reanimated `4.7.1`, RNGH `~3.3.0`, `app.config.ts` | `8081` |
| `apps/owner-app` | `owner-app` | Property Owner mobile app (listing wizard, Shorts-only oEmbed `<PropertyMediaUploader>`, Mapbox pin/footprint, multi-unit towers, analytics, fluid chat) | Expo `~58.0.0`, React Native `0.88.1`, React `19.3.1`, Expo Router | `8082` |
| `apps/customer-web` | `customer-web` | Public SEO-friendly discovery & editorial web portal (Mapbox 3D map, PDP v2, 4K `Panorama360Canvas`, `AmbientShortsPlayer`, SVG mortgage calc, WebThemeProvider Dark Mode, realtime chat) | Next.js `16.4.6`, React `^19.0.0`, Tailwind CSS `^4.3.3`, Mapbox GL JS `^3.30.0` | `3000` |
| `apps/admin-panel` | `admin-panel` | Admin & Super Admin moderation (4-tier media/RERA inspection, deed verification, boundary polygon manager, user roles) | Next.js `16.4.6`, React `^19.0.0`, Tailwind CSS `^4.3.3`, Mapbox GL JS `^3.30.0` | `3001` |
| `packages/theme` | `@real-estate/theme` | Shared Adriatic Atelier 4-role palettes (`ADRIATIC_ATELIER_LIGHT` / `DARK`), tonal ramps, Solid Signature Map Pins, CSS variables (`styles/tokens.css`), radii, spacing, and Reanimated springs | TypeScript `^5.3.3` | — |
| `packages/api` | `@repo/api` | Shared Supabase client, auth provider, unified `chatStore`, WhatsApp `textFormatting`, queries (`42703` fallback), 4-tier media, YouTube Shorts oEmbed/embed helpers & avatar storage, `collections`, analytics, recommendations, 4K 360° & Shorts demo data | `@supabase/supabase-js` `^2.39.0`, TypeScript `^5.3.3` | — |
| `packages/types` | `@real-estate/types` | Shared TypeScript types (`Role`, `PropertyStatus`, `UserProfile`, `Conversation`, `ChatMessage`) | TypeScript | — |
| `packages/ui` | `@real-estate/ui` | Shared cross-app web UI primitives (`Badge`, `Button`, `Input`, `PropertyCard`, `FilterBar`) | Tailwind CSS `^4.3.3`, `lucide-react` | — |
| `supabase/` | — | Backend database schema (24 migrations: `00000000000000`–`00000000000023`) + `match-saved-searches`, `send-sms-otp`, `whatsapp-webhook` & `whatsapp-auth` Deno Edge Functions | PostgreSQL, RLS, Supabase Realtime, Deno | — |

---

## Quick-Start Commands

### Run Applications
```bash
# Run all workspaces via Turborepo
npm run dev

# Or start individual apps
npm run dev --workspace=user-app       # Expo Metro on port 8081 (add `-- --no-dev --minify` for JS perf checks)
npm run dev --workspace=owner-app      # Expo Metro on port 8082
npm run dev --workspace=customer-web   # Next.js on port 3000
npm run dev --workspace=admin-panel    # Next.js on port 3001
```

### Build, Type-Check & Utilities
```bash
# Monorepo Turbo build / type-check / lint
npm run type-check
npm run build
npm run lint

# Type-check individual workspaces
npx tsc --noEmit --project packages/theme/tsconfig.json
npx tsc --noEmit --project packages/api/tsconfig.json
npx tsc --noEmit --project apps/user-app/tsconfig.json
npx tsc --noEmit --project apps/owner-app/tsconfig.json
npx tsc --noEmit --project apps/customer-web/tsconfig.json
npx tsc --noEmit --project apps/admin-panel/tsconfig.json

# Database & verification scripts (require env vars — see Environment Variables below)
npm run db:push       # Pushes SQL migrations (scripts/db-push.mjs)
npm run test:e2e      # Runs E2E API publishing suite (scripts/verify-e2e-publishing.mjs)
```

---

## Environment Variables

Secrets live strictly in gitignored `.env` / `.env.local` files (never commit keys to git). Note that `apps/user-app/app.config.ts` injects `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` at build/config resolution time.

| Workspace | File Path | Required Variables |
|---|---|---|
| `apps/user-app` | `apps/user-app/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_MAPBOX_TOKEN`, `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, `EXPO_PUBLIC_OWNER_DOWNLOAD_URL` (defaults to `https://abodeme.in/download/android`) |
| `apps/owner-app` | `apps/owner-app/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_MAPBOX_TOKEN`, `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` |
| `apps/customer-web` | `apps/customer-web/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MAPBOX_TOKEN`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` |
| `apps/admin-panel` | `apps/admin-panel/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_MAPBOX_TOKEN` |
| `scripts/*.mjs` | Shell / User env | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`, `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` |

> **Windows PowerShell note**: Always write `.env` files as UTF-8 without BOM (avoid PowerShell `>` / `Out-File` UTF-16 encoding, which introduces null bytes and breaks tokens).
