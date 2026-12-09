# Media Generation Prompt — G1: Abdominal Bracing (تنشيط عضلات البطن)

Follow `00-character-and-style-bible.md` strictly (same cobalt t-shirt `#1D5FD6`, charcoal shorts `#1E293B`, clean `#F4F6F9` studio canvas, zero overlaid text/arrows).

## Camera & Staging
- **Camera Angle:** Elevated three-quarter side view (30° above supine mat)
- **Staging & Props:** Light-slate exercise mat on clean studio floor
- **Phase:** `warm_up` | **Suggested Loop Timing:** 2.5s entry -> 1.5s clean peak hold -> 2.5s controlled return

## Static Image Prompt (`frame-start.webp` & `poster.webp`)
> Clean clinical physiotherapy studio photograph on seamless soft light-grey background (#F4F6F9). One athletic adult demonstrator wearing a fitted royal-blue t-shirt (#1D5FD6) and dark charcoal shorts (#1E293B). Camera framing: Elevated three-quarter side view (30° above supine mat). Environment: Light-slate exercise mat on clean studio floor. Demonstrator in calm neutral starting alignment: Lie on your back with knees bent.. Natural soft studio lighting, crisp silhouette, high anatomical clarity, no text, no arrows, no watermarks.

## Peak Hold Keyframe Prompt (`frame-peak.webp`)
> Exact same camera angle, lighting, background (#F4F6F9), and demonstrator clothing as frame-start. Demonstrator holds peak biomechanical alignment cleanly: Draw the abdominal muscles gently inward while breathing normally. Keep the trunk still.. Target muscles clearly aligned without lumbar hyperextension or shoulder hiking (Transversus abdominis (deep core)). Crisp clinical clarity, zero text overlays.

## Video Loop Prompt (`loop.mp4` / `loop.webm`)
> Seamless 5–6 second looping clinical physiotherapy demonstration on seamless #F4F6F9 studio background starting and ending on identical neutral start frame:
> - Smooth 2.5s initiation: Lie on your back with knees bent. -> Draw the abdominal muscles gently inward while breathing normally. Keep the trunk still..
> - Clear controlled isometric hold at peak alignment with steady breathing.
> - Smooth 2.5s eccentric return to exact starting posture.
> Negative prompt: no text, no UI chrome, no watermarks, no camera pan, no extra props, no jerky movement.

## Target Output Assets
- `assets/exercises/G1/poster.webp`
- `assets/exercises/G1/frame-start.webp`
- `assets/exercises/G1/frame-peak.webp`
- `assets/exercises/G1/loop.webm`
- `assets/exercises/G1/loop.mp4`
