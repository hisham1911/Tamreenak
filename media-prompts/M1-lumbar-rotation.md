# Media Generation Prompt — M1: Lumbar Rotation (دوران الوسط)

Follow `00-character-and-style-bible.md` strictly (same cobalt t-shirt `#1D5FD6`, charcoal shorts `#1E293B`, clean `#F4F6F9` studio canvas, zero overlaid text/arrows).

## Camera & Staging
- **Camera Angle:** Elevated three-quarter top-side view (35° above supine body)
- **Staging & Props:** Firm neutral white bed mattress surface, pillow under head
- **Phase:** `wake_up` | **Suggested Loop Timing:** 2.5s entry -> 1.5s clean peak hold -> 2.5s controlled return

## Static Image Prompt (`frame-start.webp` & `poster.webp`)
> Clean clinical physiotherapy studio photograph on seamless soft light-grey background (#F4F6F9). One athletic adult demonstrator wearing a fitted royal-blue t-shirt (#1D5FD6) and dark charcoal shorts (#1E293B). Camera framing: Elevated three-quarter top-side view (35° above supine body). Environment: Firm neutral white bed mattress surface, pillow under head. Demonstrator in calm neutral starting alignment: Lie on your back in bed and bend both knees.. Natural soft studio lighting, crisp silhouette, high anatomical clarity, no text, no arrows, no watermarks.

## Peak Hold Keyframe Prompt (`frame-peak.webp`)
> Exact same camera angle, lighting, background (#F4F6F9), and demonstrator clothing as frame-start. Demonstrator holds peak biomechanical alignment cleanly: Move both knees together slowly to the right and to the left while keeping shoulders flat.. Target muscles clearly aligned without lumbar hyperextension or shoulder hiking (Lumbar erector spinae, External and internal obliques). Crisp clinical clarity, zero text overlays.

## Video Loop Prompt (`loop.mp4` / `loop.webm`)
> Seamless 5–6 second looping clinical physiotherapy demonstration on seamless #F4F6F9 studio background starting and ending on identical neutral start frame:
> - Smooth 2.5s initiation: Lie on your back in bed and bend both knees. -> Move both knees together slowly to the right and to the left while keeping shoulders flat..
> - Clear controlled isometric hold at peak alignment with steady breathing.
> - Smooth 2.5s eccentric return to exact starting posture.
> Negative prompt: no text, no UI chrome, no watermarks, no camera pan, no extra props, no jerky movement.

## Target Output Assets
- `assets/exercises/M1/poster.webp`
- `assets/exercises/M1/frame-start.webp`
- `assets/exercises/M1/frame-peak.webp`
- `assets/exercises/M1/loop.webm`
- `assets/exercises/M1/loop.mp4`
