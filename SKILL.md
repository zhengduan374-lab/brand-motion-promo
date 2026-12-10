---
name: brand-motion-promo
description: >-
  End-to-end production workflow for high-impact, beat-synced brand, university,
  or product motion-graphics promo videos in Remotion (React + TypeScript). Use
  whenever the user wants to create or iterate on an Apple/Anthropic/editorial-style
  promotional video featuring exact BPM beat-syncing, real authoritative press
  webpage pixel-locked keyword strobes (with Chrome CDP capture and editorial
  retouching), zero-static-frame interactive UI motion, 3D architectural/product
  blueprint match-cuts, quota-saving partial preview renders, and frame-level
  visual QA.
---

# Brand Motion Promo Studio (`brand-motion-promo`)

A battle-tested Remotion workflow for producing studio-grade, beat-synced brand, university, or product promotional videos (1920×1080 @ 30fps) that combine real authoritative web press, live-motion UI, 3D blueprint match-cuts, and rigorous visual QA.

## Core Principles

1. **Zero Static Frames**: Every single frame must carry live motion (micro dolly-in, drifting grid/radar, moving cursor, zooming photo, rotating ring, or shutter cut). Never freeze a card or slide.
2. **Real Media Over Fake Sparse Cards**: For press/headline strobe sections, never use sparse AI-looking procedural text cards. Capture **real authoritative webpages at 2.5× Retina** and pixel-lock the brand keyword across cuts with editorial retouching.
3. **Originality Without Losing Impact**: Learn rhythm, contrast, and camera grammar from references, but rebuild 100% of visual content from authentic brand assets (official crest/logo, brand palette, real campus/product photography, real milestones, and real third-party press).
4. **Partial Preview First (Quota Discipline)**: When modifying a specific segment (e.g., 2.5s–5.3s), render ONLY a short preview composition (e.g., 6.5s / 195 frames, ~20s render) with exact synced audio first. Merge into the full timeline and render a new versioned file (`v4` → `v5`) only after user sign-off.
5. **Visual Frame-by-Frame QA**: Never deliver a render based on exit code 0 alone. Always extract keyframes and visually inspect every cut for alignment, compositing drops, clipped text, popups, or dark/light rhythm breaks.

---

## 6-Phase Production Workflow

### Phase 1: Brief Alignment, Reference Deconstruction & Anti-Plagiarism
- Identify target brand/institution, duration, aspect ratio (default `1920×1080 @ 30fps`), BGM track, and key milestones/assets.
- If the user provides reference videos, inspect them directly via `read_file` to extract **grammar** (beat cadence, light↔dark alternation, anchor locking, match-cut geometry) while replacing 100% of layouts, copy, and imagery with authentic subject matter.
- Align on creative direction before full rendering (recommend `/grill-me` when multiple aesthetic decisions are open).

### Phase 2: Beat Mapping & Multi-Act Timeline Architecture
- Lock timeline math to the BGM's BPM (e.g., `120 BPM` = `0.5s/beat` = `15 frames/beat` @ 30fps).
- Structure the promo into contrasting visual acts with continuous energy escalation:
  1. **Real-World Photo Strobe Intro** — Rapid full-bleed real photography + growing official emblem.
  2. **Real Press Keyword Anchor Strobe** — 10–15 real authoritative webpages flashing rapidly with the target keyword pixel-locked in place, alternating Light ↔ Dark.
  3. **Milestone / Landmark Bridge** — Highlighted key pillars paired with live-zooming real photography + geometric wipe.
  4. **Brand Emblem / Radar Statement** — Live rotating geometric rings + dual/anniversary mark.
  5. **Interactive Geek / Data UI Showcase** — Rich-color dark UI with live cursor clicks, tab switches, and animated cards.
  6. **Architectural / Product Shutter Slices** — Multi-column opposing vertical moving photo strips.
  7. **True 3D Blueprint Model → Aerial Match-Cut** — Perspective 3D wireframe/model orbiting from ~36° isometric down to 90° top-down, matching the exact screen `(cx, cy, r)` of the next circular dial or real aerial photo.
  8. **Timeline Dial & Narrative Arcs** — 360° rotating chronicle dial + origin/global convergence arcs.
  9. **High-Energy Finale** — Duotone/color shutter flashback resolving into a hero aerial/product shot + official lockup.

### Phase 3: Real Press Capture & Pixel-Coordinate Measurement
Use the bundled zero-dependency Chrome CDP script [capture_press_anchor.mjs](./scripts/capture_press_anchor.mjs) to capture real webpages mentioning the brand keyword:
1. Search the web (`search_web`) for 15–20 authoritative URLs across diverse domains (Wikipedia EN/ZH/Dark, global rankings, mainstream press, industry magazines, official news).
2. Create a JSON target list (`targets.json`) and run:
   ```bash
   node <skill_dir>/scripts/capture_press_anchor.mjs \
     --keyword "BRAND" \
     --targets targets.json \
     --out-dir public/assets/press \
     --manifest src/pressManifest.json
   ```
   - Captures `1440×900` logical viewport at `2.5× Retina` (`3600×2250` PNG).
   - Automatically skips any CAPTCHA, Cloudflare challenge, or 403 page (**never bypass anti-bot gates**).
   - Hides common cookie banners, scrolls the best centered keyword occurrence into view, and records exact `box: { x, y, w, h }` in CSS pixels.
3. **Mandatory Human/Agent Visual Curation**: Inspect EVERY captured PNG with `read_file`. Reject any capture with modal popups, cookie overlays, blank space, or off-viewport coordinates. Aim for 10–14 ultra-crisp, high-density pages where the keyword sits near the horizontal center (`x` in `350..1050`).

### Phase 4: Pixel-Locked Anchoring & 6-Layer Editorial Retouching
In the Remotion anchor-strobe component:
1. **Pixel-Locking Math**:
   - Fix target anchor center `(TARGET_CX, TARGET_CY)` (e.g., `(960, 520)`) and uniform rendered keyword width `TARGET_WORD_W` (e.g., `200–220px`).
   - For each webpage cut, compute:
     - `baseScale = TARGET_WORD_W / shot.box.w`
     - `liveScale = baseScale * (1 + dollyProgress * 0.032)` (smooth micro dolly-in centered on the keyword = **0px anchor drift**!)
     - `bx = shot.box.x + shot.box.w / 2`, `by = shot.box.y + shot.box.h / 2`
     - `tx = TARGET_CX - bx * liveScale`, `ty = TARGET_CY - by * liveScale`
   - Verify all 4 edges cover `1920×1080` (`bx * baseScale >= TARGET_CX`, `(1440 - bx) * baseScale >= 1920 - TARGET_CX`, etc.).
2. **Strict Light ↔ Dark Alternation & 6-Layer Retouching**:
   - Alternate light editorial pages (`warm_paper` / `crisp_editorial`) with native dark pages (`wiki_en_dark`) and dark-room graded text pages (`invert(0.915) hue-rotate(180deg) contrast(1.16) brightness(0.93) saturate(0.90)` — turns white paper into charcoal `#15171C` while preserving blue links and warm icon hues).
   - Layer stack: (1) Transformed 2.5× screenshot → (2) Warm paper / dark-room wash → (3) **Deterministic translucent `rgba` coral/brand highlighter bar** (avoid `mix-blend-mode` on giant scaled layers; see pitfalls reference) → (4) Hairline editorial focus brackets → (5) Selective radial spotlight vignette + subtle bottom curve → (6) Unobtrusive archive source pill (`05 / 13 · OUTLET · domain`) + 1-frame shutter pulse + fine 35mm film grain.

### Phase 5: Partial Preview First → Versioned Full Render
1. Run `tsc --noEmit` to confirm zero TypeScript errors.
2. Register a short preview composition (e.g., `Preview6s`, 195 frames) in `src/Root.tsx` covering only the edited segment + transition context and synced BGM.
3. Render the short preview (`--codec=h264 --crf=16`), pass Phase 6 QA, and deliver it for user approval.
4. Once approved, swap the verified component into the main composition and render a **new versioned output** (e.g., `out/<project>-final-v5.mp4`), keeping prior verified renders intact.

### Phase 6: Automated Verification & Visual Frame QA
1. **Typecheck**: `node ./node_modules/typescript/bin/tsc --noEmit` must exit 0.
2. **Direct Video Check**: Inspect the rendered `.mp4` with `read_file`.
3. **Per-Cut Keyframe Audit**: Extract 1 frame per cut from the edited range using Remotion's bundled `ffmpeg` (see [cinematography-and-pitfalls.md](./references/cinematography-and-pitfalls.md) for the exact `DYLD_LIBRARY_PATH` command) and inspect every PNG via `read_file`.
   - Confirm keyword alignment with the highlighter bar on 100% of cuts.
   - Confirm zero GPU compositing drops, zero black borders, zero clipped labels, and clean transitions.
4. Clean up temporary QA frame folders before final delivery, and present clickable `file://` links to the final `.mp4`.

---

## References & Helpers

- **Reusable Capture Script**: [scripts/capture_press_anchor.mjs](./scripts/capture_press_anchor.mjs) — Chrome CDP 2.5× Retina screenshot & keyword coordinate measurement CLI.
- **Technical Pitfalls & Retouching Recipes**: [references/cinematography-and-pitfalls.md](./references/cinematography-and-pitfalls.md) — Chromium compositing fixes, `ffmpeg` flags for Remotion's bundled binary, edge-coverage math, and dark-room color grading formulas.
