# Tamreenak Media Character & Visual Style Bible (`00-character-and-style-bible.md`)

**Purpose:** Ensure visual continuity, clinical clarity, neutral aesthetic quality, and drop-in pipeline compatibility across all 16 physiotherapy exercise illustrations and looping video assets (`M1–M2`, `G1–G6`, `B1–B4`, `S1–S4`).

---

## 1. Consistent Demonstrator Subject
- **Appearance:** Athletic, approachable adult demonstrator (mid-30s, natural posture, clean hair, neutral calm facial expression focusing ahead or slightly down as biomechanically appropriate).
- **Clothing (High Contrast on `#F4F6F9`):**
  - Fitted solid **royal-cobalt athletic t-shirt or tank** (`#1D5FD6`) showing scapular and spinal curvature clearly without baggy fabric folds.
  - Matte **charcoal athletic shorts** (`#1E293B`) above knee height so knee, hip, and lumbar alignment stay unobstructed.
  - Clean neutral **white/light-grey low-profile trainers** (`#E2E8F0` / `#64748B`) or barefoot on mat/bed as specified per exercise.
- **Props:**
  - Seamless neutral light-slate exercise mat (`#E2E8F0`) for floor exercises (`G1–G5`, `B4`, `S1`).
  - Minimal crisp white/light-grey firm bed platform (`M1`, `M2`) or minimalist wooden/steel armless chair (`G6`, `B1`, `S3`, `S4`).
  - Lime-green / emerald physiotherapy elastic band (`#22C55E`) for resistance exercises (`B1–B4`) — never thin or low-contrast.

## 2. Studio Environment & Palette (Matching Reference Aesthetics)
- **Background:** Clean, uniform studio gradient card `#F4F6F9` to `#EDF1F6` with zero clutter, posters, windows, logos, or watermarks.
- **Lighting:** Soft overhead diffused studio key + subtle shadow under mat/feet grounding the body; sharp silhouette separation on shoulders, spine, and pelvis.
- **On-Frame Overlays:** **ZERO text labels, ZERO numbers, ZERO watermark stamps** burned into video/image frames (all text, rep counters, and timers render cleanly in crisp HTML UI outside the media frame).

## 3. Target Aspect Ratios & Technical Delivery Specs

| File Name | Destination | Format & Dimensions | Purpose |
| --- | --- | --- | --- |
| `poster.webp` | `assets/exercises/{CODE}/poster.webp` | WebP `768x768` (or `800x600`), `< 80 KB` | Static thumbnail in PlanScreen list (~80px) and initial video poster |
| `frame-start.webp` | `assets/exercises/{CODE}/frame-start.webp` | WebP `768x768`, `< 80 KB` | Reduced-motion start frame & 2-frame fallback tier |
| `frame-peak.webp` | `assets/exercises/{CODE}/frame-peak.webp` | WebP `768x768`, `< 80 KB` | Reduced-motion peak hold frame & `"How to do"` static highlight |
| `loop.webm` | `assets/exercises/{CODE}/loop.webm` | VP9 / WebM, `720x720`, 30fps, muted, `< 600 KB` | Primary player & ExerciseSheet looping demonstration |
| `loop.mp4` | `assets/exercises/{CODE}/loop.mp4` | H.264 MP4 (`yuv420p`, `faststart`), `720x720`, 30fps, muted, `< 750 KB` | Safari/iOS fallback video stream |

Use `pnpm media:import <raw-file> --code <CODE>` to normalize raw captures/renders automatically via `ffmpeg`.

## 4. Clinical Pacing Rules for Video Loops
- Every video loop covers **one complete biomechanical repetition**:
  1. `0.0s -> tempo_up (2.5s)`: smooth concentric / entry motion from start pose.
  2. `tempo_hold (3s / 5s / 12s scaled smoothly to 1.5s visual pause)`: clear end-range isometric hold with visible stability.
  3. `tempo_down (2.5s)`: slow controlled eccentric return back to exact frame-0 start pose so looping is seamless (`start == end`).
- **Negative Prompt (All Prompts):** `no text, no subtitles, no arrows, no watermarks, no gym equipment clutter, no harsh shadows, no distorted limbs, no hyperextended spine, no rapid jerky motion, no extra people`.
