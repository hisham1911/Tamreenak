# تمرينك — Tamreenak

**Tamreenak (تمرينك)** is an Arabic-first (RTL) and English (LTR) physiotherapy home exercise adherence platform split into two isolated apps powered by shared packages and a zero-config local SQLite API:

- **`apps/patient` (port `5173`, PWA):** Offline-capable home exercise plan, phased workouts (`wake_up -> warm_up -> main -> cool_down`), reference-aligned `ExerciseSheet` (`Video | Muscle | How to do`), anatomical front/back `MuscleMap` + focus chips, guided `SessionPlayer` (rich `Get Ready`, persistent bottom peek drawer with auto-pause & 3s resume countdown, `Rest` Up-Next preview), one-tap per-exercise feedback, progress tracking, and WhatsApp outreach.
- **`apps/clinic` (port `5174`, Doctor Dashboard, non-PWA):** Patient roster, one-time invite/QR onboarding, 4-lane drag/keyboard phased builder with full prescription & live duration warnings, per-exercise analytics & pain sparklines, unified Inbox with patient-visible replies, configurable red-flag alerts, CSV/print export, Exercise Library (`16` reviewed core + `4` `draft` starter exercises) with media upload, and neutral Doctor/Clinic Settings synced live to the patient app.
- **`services/dev-api` (port `5175`, `node:sqlite`):** Zero-config local HTTP API with strict role isolation (`patient` vs `clinician`), SQLite persistence, and static `/assets/exercises/*` serving.

## Monorepo Workspace Layout

- `apps/patient` — `@tamreenak/patient` (Patient PWA, port `5173`)
- `apps/clinic` — `@tamreenak/clinic` (Doctor Dashboard, port `5174`, non-PWA)
- `packages/core` — `@tamreenak/core` (types, Zod schemas, phased sorting/validation, duration estimator, formatters, repository contracts)
- `packages/content` — `@tamreenak/content` (seeded exercises, 16 verified clinical dossiers `dossiers/{CODE}.md`, `researchCatalog.ts`, clinical guidance, muscle zones, rig poses)
- `packages/ui` — `@tamreenak/ui` (design tokens, accessible Radix UI primitives, `MotionFigure`, `MuscleMap`, `ExerciseMedia`)
- `packages/media-tools` — `@tamreenak/media-tools` (`media:status` and `ffmpeg` `media:import` CLI)
- `services/dev-api` — `@tamreenak/dev-api` (Node `node:sqlite` API server, port `5175`)
- `media-prompts/` — Consistent style bible (`00-character-and-style-bible.md`), 16 per-exercise visual generation prompt files, and `INDEX.md`

## Canonical Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run `dev-api` (:5175), `apps/patient` (:5173), and `apps/clinic` (:5174) concurrently |
| `pnpm check:naming` | Verify neutral naming guard across all workspace files |
| `pnpm typecheck` | Run `tsc --noEmit` across all 7 workspace projects |
| `pnpm lint` | Run ESLint flat config and neutral naming guard |
| `pnpm test:run` | Run Vitest unit, catalog, media CLI, and dev-api auth-isolation tests |
| `pnpm build` | Build all packages and apps + run `check-bundle-isolation.mjs` (`< 200 KB` gzipped patient initial JS) |
| `pnpm test:e2e` | Run Playwright E2E + `@axe-core/playwright` + Workbox offline tests across both preview apps |
| `pnpm media:status` | Report multi-tier media asset coverage across all exercises |
| `pnpm media:import <file> --code <CODE>` | Normalize and transcode video/frame assets via `ffmpeg` |

## Demo Deployment (No Backend)

Production builds without `VITE_API_BASE_URL` run entirely in the browser. Both apps seed their demo data from `@tamreenak/content` and persist changes in `localStorage`, so no `services/dev-api` process is required.

- **Patient demo:** `TAMREENAK-DEMO` (also available through the **Quick Demo** button).
- **Clinic demo:** `doctor@demo.local` / `demo1234` (also available through the **Quick Demo** button).
- **Deployed paths:** the patient app at `/` and the clinic dashboard at `/clinic`.

`node scripts/build-demo.mjs` builds the patient app, builds the clinic app with `base: '/clinic/'`, and copies the clinic output into `apps/patient/dist/clinic`. `vercel.json` uses that script and rewrites `/clinic/*` to the clinic entry point.

To reset demo data, clear the browser keys that start with `tamreenak:patient:demo:` and `tamreenak:clinic:demo:`.

To point a production build at a real API instead, set `VITE_API_BASE_URL` before building.
