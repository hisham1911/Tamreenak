# تمرينك — Tamreenak

**Tamreenak (تمرينك)** is an offline-first, Arabic-first (RTL) and English (LTR) physiotherapy home exercise adherence Progressive Web App (PWA) with a lazy-loaded desktop-first therapist portal.

---

## Key Capabilities

- **Patient PWA (`/`):** Passwordless invite/QR onboarding, plain-language consent & medical disclaimer, optional 4-digit privacy PIN, Today plan (Morning In-Bed Routine & Daily Rehab Program), therapist-curated Short Version toggle for hard days, forgiving streak with weekly streak freeze, 3-tab Exercise Detail Sheet, 10-second post-session check-in, non-guilt skip reasons, pain trend chart, and illustrated iOS/Android install guide.
- **Guided Full-Screen Session Player (`/play/:sessionId`):** 5s skippable Get Ready countdown, slow-tempo pacing with enforced 3-second hold rule (`5s` for Chin Tuck `G6`, `12s` for Stretches `S1–S4`), hard tempo ceiling preventing rushed manual taps, Arabic Web Speech / Web Audio tick fallback, vibration pulse, Screen Wake Lock, automatic `left_right` side switching, continuous resume persistence, and an always-visible calm **Stop / I feel pain** red-flag escalation with WhatsApp deep link.
- **Original `MotionFigure` Vector Engine:** `< 5 KB` declarative JSON keyframes rendered via an original 11-segment React + SVG rig with start-pose ghost, active muscle highlights, directional arrow, hold countdown ring, dynamic elastic band tension, `prefers-reduced-motion` two-frame toggle, and therapist MP4/WebM video override.
- **Lazy-Loaded Therapist Dashboard (`/therapist/*`):** Patient roster with adherence & red-flag triage, invite/QR generator, <3-minute program builder with reusable templates & next-phase progression, and bilingual exercise editor + video upload—kept completely outside the `< 200 KB` gzipped patient initial JS bundle.

---

## Operating Modes

### 1. Local Zero-Config Mode (`LocalIndexedDbRepository` — Default)

Out of the box, if `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are unset, Tamreenak boots into `LocalIndexedDbRepository` backed by IndexedDB + `BroadcastChannel` and pre-seeded with:

- All **16 reviewed exercises** (`M1–M2`, `G1–G6`, `B1–B4`, `S1–S4`)
- Privacy-safe demo identities (`أحمد المنصور / Demo Patient`, `أ. علياء السيد — مركز فيزيو كير (تجريبي)`, `+201000000000`)
- Active 2-session program (**Morning In-Bed Routine** & **Daily Rehab Program**) + 2 reusable templates
- Demo invite token `TAMREENAK-DEMO` (`/invite/TAMREENAK-DEMO`)

Everything runs 100% offline with zero backend dependencies.

### 2. Supabase Cloud Mode (`SupabaseRepository`)

When both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured, `src/repositories/index.ts` dynamically imports `SupabaseRepository`.

#### Environment Variables

| Variable                    | Scope                            | Description                                                                                        |
| --------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`         | Client                           | Supabase project URL                                                                               |
| `VITE_SUPABASE_ANON_KEY`    | Client                           | Supabase anonymous/public key                                                                      |
| `VITE_VAPID_PUBLIC_KEY`     | Client (optional)                | Web Push VAPID public key (gracefully degrades to in-app/calendar/WhatsApp reminders when omitted) |
| `SUPABASE_SERVICE_ROLE_KEY` | Scripts / Edge Functions         | Service role key for seeding and Edge Functions                                                    |
| `VAPID_PUBLIC_KEY`          | Edge Function (`send-reminders`) | VAPID public key                                                                                   |
| `VAPID_PRIVATE_KEY`         | Edge Function (`send-reminders`) | VAPID private key                                                                                  |
| `VAPID_SUBJECT`             | Edge Function (`send-reminders`) | Contact URI (e.g. `mailto:clinic@example.com`)                                                     |

#### Schema Migration & Seeding

1. Apply `supabase/migrations/001_initial_schema_and_rls.sql` to your Supabase Postgres instance (creates all tables, RLS helper functions, strict per-patient/per-therapist RLS policies, and the `exercise-videos` storage bucket).
2. Seed the 16 exercises, demo therapist/patient, templates, and active program idempotently using either:
   - SQL: `supabase/seed.sql`
   - TypeScript script: `npx tsx scripts/seed-supabase.ts` (requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`)
3. Deploy Edge Functions:
   - `supabase/functions/redeem-invite/index.ts` (rate-limited SHA-256 invite token redemption + magic-link OTP session)
   - `supabase/functions/send-reminders/index.ts` (15-minute cron dispatch respecting quiet hours, max 2 notifications/day/session, plus `missed_3_days` and `high_pain_twice` red-flag detection)

---

## Authoring Exercises & Reviewing Poses

1. Open `/dev/pose-editor` to tune the 11-segment `RigPose` keyframes (`start`, `mid`, `peak`, `hold`, `return`), active muscles, props, directional arrow, and elastic band attachments. Verify the JSON stays strictly `< 5120` bytes (`5 KB`).
2. Open `/dev/contact-sheet` to visually inspect start vs. peak frames across all 16 catalog exercises, verify anatomical checks (`G5` straight bridge line, `M1` knees together with flat shoulders, `G4` level Bird Dog extension), and confirm `reviewed` status before publishing.
3. Unauthored medical fields (such as stretch/morning-routine goals and common mistakes, or Morning Routine `target_minutes: 5` total vs. per-exercise duration) are marked `TODO_THERAPIST_REVIEW` for clinician review in `/therapist/library` and `/therapist/programs`.

---

## Canonical Commands

| Command             | Purpose                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`          | Start Vite development server                                                                                             |
| `pnpm typecheck`    | Run strict TypeScript check (`tsc --noEmit`, `noUncheckedIndexedAccess`, zero `any`)                                      |
| `pnpm lint`         | Run ESLint flat config (`zero any`, React Hooks rules)                                                                    |
| `pnpm format:check` | Verify Prettier formatting                                                                                                |
| `pnpm test:run`     | Run Vitest unit & repository contract tests                                                                               |
| `pnpm build`        | Build production PWA (`dist/sw.js`, `dist/manifest.webmanifest`) and enforce `< 200 KB` gzipped patient initial JS budget |
| `pnpm test:e2e`     | Run Playwright E2E + `@axe-core/playwright` accessibility + screenshot suites against `vite preview --port 4173`          |
