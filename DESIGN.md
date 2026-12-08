---
name: Tamreenak (تمرينك)
description: Calm, high-clarity bilingual physiotherapy exercise adherence design system
colors:
  bg: 'oklch(1.000 0.000 0)'
  surface: 'oklch(0.975 0.005 206.0)'
  surface-2: 'oklch(0.948 0.009 206.0)'
  border: 'oklch(0.885 0.012 206.0)'
  ink: 'oklch(0.205 0.018 215.0)'
  muted: 'oklch(0.455 0.016 215.0)'
  primary: 'oklch(0.485 0.098 206.0)'
  primary-hover: 'oklch(0.430 0.105 206.0)'
  primary-soft: 'oklch(0.935 0.025 206.0)'
  primary-ink: 'oklch(1.000 0.000 0)'
  accent: 'oklch(0.565 0.168 38.0)'
  accent-hover: 'oklch(0.505 0.175 38.0)'
  accent-text: 'oklch(0.485 0.168 38.0)'
  accent-soft: 'oklch(0.955 0.028 38.0)'
  accent-ink: 'oklch(1.000 0.000 0)'
  danger: 'oklch(0.525 0.195 25.0)'
  danger-soft: 'oklch(0.955 0.032 25.0)'
  warning: 'oklch(0.675 0.155 75.0)'
  warning-soft: 'oklch(0.960 0.035 75.0)'
  success: 'oklch(0.515 0.135 158.0)'
  success-soft: 'oklch(0.950 0.030 158.0)'
typography:
  headline:
    fontFamily: "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, sans-serif"
    fontSize: '1.5rem'
    fontWeight: 700
    lineHeight: 1.3
  title:
    fontFamily: "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, sans-serif"
    fontSize: '1.25rem'
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, sans-serif"
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, sans-serif"
    fontSize: '0.875rem'
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: '0.5rem'
  md: '0.75rem'
  lg: '1rem'
  pill: '9999px'
spacing:
  xs: '0.25rem'
  sm: '0.5rem'
  md: '1rem'
  lg: '1.5rem'
  xl: '2rem'
components:
  button-start:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.accent-ink}'
    rounded: '{rounded.lg}'
    padding: '0.875rem 1.5rem'
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-ink}'
    rounded: '{rounded.md}'
    padding: '0.75rem 1.25rem'
---

# Design System: Tamreenak (تمرينك)

## 1. Overview

**Creative North Star: "The Quiet Clinic Room"**

Tamreenak's visual language serves patients in physical discomfort and clinicians working through patient rosters. The Patient PWA uses pure daylight white (`#ffffff`) and near-black obsidian (`oklch(0.110 0.000 0)`) grounds paired with cool tinted clinical slate surfaces so instructions read cleanly in bright morning light or dim evening bedrooms.

Color commitment is strictly **Restrained**: cool clinical teal-blue (anchored on Impeccable `seed-162`, `oklch(0.550 0.091 210.0)`) structures navigation and calm states, while warm terracotta-amber (`--accent`) appears on ≤10% of the viewport—reserved strictly for the primary Start CTA, active muscle highlights in `MotionFigure`, and active selection states.

**Key Characteristics:**

- Pure `#ffffff` daylight ground (dark mode `oklch(0.110 0.000 0)`)—zero warm cream or beige tints.
- Self-hosted bilingual typography (`IBM Plex Sans Arabic` + `IBM Plex Sans`) with fixed `rem` steps and three patient base sizes (`18px`, `20px`, `22px`).
- Universal `≥48px` touch targets on all patient controls and logical CSS (`ms-`, `me-`, `ps-`, `pe-`) for RTL/LTR parity.

## 2. Colors

### Primary & Neutrals

- **Daylight Ground (`--bg`)** (`oklch(1.000 0.000 0)` / `#ffffff`): Pure high-contrast canvas for patient reading and exercise playback.
- **Tinted Clinical Slate (`--surface`, `--surface-2`)** (`oklch(0.975 0.005 206.0)` / `oklch(0.948 0.009 206.0)`): Subtle hue-206 surface separation for session cards, toolbars, and therapist sidebars without shadows or nested borders.
- **Clinical Ink (`--ink`, `--muted`)** (`oklch(0.205 0.018 215.0)` / `oklch(0.455 0.016 215.0)`): ≥12:1 and ≥6.5:1 contrast on daylight ground.
- **Clinical Teal-Blue (`--primary`)** (`oklch(0.485 0.098 206.0)`): Primary navigation, interactive switches, hold rings, and secondary actions (≥5.2:1 with pure white ink).

### Accent & Semantic

- **Terracotta-Amber (`--accent`)** (`oklch(0.565 0.168 38.0)`): Used exclusively for the large bold Start CTA (`≥18px` bold white ink clearing AA large text ≥3.1:1) and active `MotionFigure` muscle zones. Small text badges and small interactive elements use `--accent-hover` (`oklch(0.505 0.175 38.0)`) or `--accent-text` (`oklch(0.485 0.168 38.0)`) to clear ≥4.5:1 AA normal contrast.
- **Safety Red (`--danger`)** (`oklch(0.525 0.195 25.0)`): Calm clinical alert for the always-visible "Stop / I feel pain" control and red-flag indicators, paired with `--danger-soft` background tints.
- **Success (`--success`)** & **Warning (`--warning`)**: Reserved for completed session confirmation and caution badges.
- **Elastic Band (`--rig-band`)** (`oklch(0.760 0.210 132.0)`): High-visibility neon-green elastic band matching the therapist reference sheets.

## 3. Typography

- **Font Stack:** `'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, sans-serif` loaded locally via `@fontsource/ibm-plex-sans-arabic` (400, 500, 600, 700) and `@fontsource/ibm-plex-sans` (400, 500, 600, 700). Zero external font CDNs.
- **Fixed `rem` Scale (no `clamp()`):**
  - Patient `html[data-text-size="sm"]`: `18px` (`--text-scale: 1`)
  - Patient `html[data-text-size="md"]`: `20px` (`--text-scale: 1.111`)
  - Patient `html[data-text-size="lg"]`: `22px` (`--text-scale: 1.222`)
  - Therapist `html[data-surface="therapist"]`: `16px` base for dense desktop tables and builders while keeping primary buttons comfortable (`≥44–48px`).
- **Steps:** `h1` (`1.5rem`, `text-wrap: balance`, `line-height: 1.3`), `h2` (`1.25rem`), `h3` (`1.1rem`), `body` (`1rem`), `caption` (`0.875rem`, never `< 14px` in patient app).
- **Prose & Numerals:** Body prose capped at `65ch–75ch`; all timers, rep counts, pain scores, and percentages use `font-variant-numeric: tabular-nums`. Western digits (`0–9`) are default in Arabic and English with an optional Eastern Arabic (`٠–٩`) toggle.

## 4. Elevation

Tamreenak uses **tonal layering + crisp `1px` borders** (`--border`) instead of drop-shadow stacks or glassmorphism.

- Base layer: `--bg`
- Raised container / card: `--surface` with `1px solid var(--border)`
- Nested control / chip: `--surface-2` (never nested cards inside cards)
- Modal / sheet overlays: `--bg` surface with semantic z-index (`--z-dropdown: 10`, `--z-sticky: 20`, `--z-modal-backdrop: 30`, `--z-modal: 40`, `--z-toast: 50`, `--z-tooltip: 60`) and clean solid/scrim backdrop without decorative `backdrop-blur`.
- Motion timing: `150ms–220ms` with `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`—zero bounce or elastic springs. All CSS transitions respect `@media (prefers-reduced-motion: reduce)`.

## 5. Components

- **Buttons (`Button.tsx`):** Variants `primary`, `accent` (Start CTA), `secondary`, `ghost`, `danger`. All patient buttons enforce `min-h-[48px] min-w-[48px]` with visible `:focus-visible` ring.
- **Sheets & Dialogs (`Sheet.tsx`, `Dialog.tsx`):** Built on Radix UI Dialog primitives with logical close-button alignment, trapped focus, Escape support, and `48px` close targets.
- **Tabs, Slider, Switch (`Tabs.tsx`, `Slider.tsx`, `Switch.tsx`):** Accessible Radix primitives sized for thumb operation (`48px` tap tracks/targets), logical border/spacing utilities, and clear active state tokens.
- **Banners & Shells (`PatientShell.tsx`, `DisclaimerBanner.tsx`, `OfflineBanner.tsx`):** Persistent bottom thumb navigation (Today / Progress / Settings), calm non-guilt offline status banner, and concise medical disclaimer banner.

## 6. Do's and Don'ts

- **Do** use logical CSS (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `text-end`) and `.rtl-mirror` on directional icons.
- **Do** highlight important callouts with soft semantic tints (`--danger-soft`, `--primary-soft`) and leading icons.
- **Don't** use cream, sand, or beige backgrounds (`oklch(0.84–0.97, C<0.06, H 40–100)`).
- **Don't** use thick side-stripe borders (`border-inline-start` / `border-left` / `border-right` > `1px`) on cards or alerts.
- **Don't** use gradient text (`background-clip: text`), hover scale transforms on `<img>`, nested cards, decorative `backdrop-blur`, or repeated `01 / 02 / 03` eyebrows.
