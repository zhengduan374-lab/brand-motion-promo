# Cinematography, Retouching & Remotion Pitfalls Reference

Battle-tested engineering recipes and gotchas from producing 1920×1080 @ 30fps beat-synced brand promos in Remotion.

---

## 1. Pixel-Locked Edge-Coverage Verification (Zero Black/White Borders)

When scaling a `1440×900` logical viewport screenshot so that the keyword at center `(bx, by)` with width `w` lands on canvas center `(TARGET_CX, TARGET_CY)` at rendered width `TARGET_WORD_W` (typically `200–220px` on 1920×1080):

```ts
const baseScale = TARGET_WORD_W / shot.box.w;
const bx = shot.box.x + shot.box.w / 2;
const by = shot.box.y + shot.box.h / 2;
```

To guarantee **zero exposed canvas edges** on all four sides:
- Left edge: `bx * baseScale >= TARGET_CX`
- Right edge: `(1440 - bx) * baseScale >= 1920 - TARGET_CX`
- Top edge: `by * baseScale >= TARGET_CY`
- Bottom edge: `(900 - by) * baseScale >= 1080 - TARGET_CY`

**Rule of thumb**: Prefer webpages where the keyword sits in `x ∈ [350, 1050]` and `y ∈ [220, 680]`. Avoid large left-aligned H1 headlines at `x < 200` unless you intentionally extend the page margin color.

---

## 2. Editorial Color Grading Recipes (Light ↔ Dark Rhythm)

To make heterogeneous real websites look like a single cohesive cinema sequence:

| Grade | CSS `filter` | Overlay Wash | Best For |
| :--- | :--- | :--- | :--- |
| `warm_paper` | `contrast(1.08) saturate(1.06) sepia(0.06) brightness(0.99)` | `rgba(244, 236, 222, 0.24)` (`multiply`) | Wikipedia, newspapers, text-rich articles |
| `crisp_editorial` | `contrast(1.09) saturate(1.10) brightness(0.99)` | `rgba(245, 243, 238, 0.15)` (`multiply`) | Ranking sites (THE, QS), university hero pages with photos |
| `native_dark` | `contrast(1.14) brightness(0.96) saturate(1.08)` | Subtle dark radial edge vignette | Native dark-mode pages (e.g., Wikipedia Night) |
| `dark_film` | `invert(0.915) hue-rotate(180deg) contrast(1.16) brightness(0.93) saturate(0.90)` | Subtle dark radial edge vignette | Dense white-background press pages converted into charcoal dark beats (preserves blue links and warm hues!) |

---

## 3. Critical Chromium & Remotion Pitfalls

### Pitfall A: `mix-blend-mode` Dropping on Scaled 2.5× Retina Images
- **Symptom**: On specific cuts, a `mixBlendMode: 'multiply'` highlighter bar placed over a scaled `3600×2250` `<img>` with `willChange: 'transform'` disappears completely in headless Chromium (GPU compositor layer-size limit).
- **Fix**:
  1. Remove `willChange: 'transform'` (unnecessary for offline Remotion rendering).
  2. Use **deterministic alpha compositing** (`rgba(236, 108, 76, 0.46)` + `borderBottom: '3px solid rgba(224, 92, 62, 0.68)'` + soft `boxShadow`) instead of `mix-blend-mode` for the primary highlighter bar.

### Pitfall B: Remotion's Bundled `ffmpeg` Disables `fps`/`crop`/`tile` Filters
- **Symptom**: Running `-vf "fps=5,crop=..."` with `node_modules/@remotion/compositor-darwin-arm64/ffmpeg` fails with `No such filter`.
- **Fix**: Use `-r <fps>` as an output option + `-vf "scale=1280:-1"` and pass `DYLD_LIBRARY_PATH`:
  ```bash
  DYLD_LIBRARY_PATH=./node_modules/@remotion/compositor-darwin-arm64 \
    ./node_modules/@remotion/compositor-darwin-arm64/ffmpeg \
    -y -ss 2.55 -t 2.75 -i out/preview.mp4 -r 5 -vf "scale=1280:-1" /tmp/qa/f_%02d.png
  ```

### Pitfall C: `EPERM 127.0.0.1` in Sandboxed Environments
- Both Chrome CDP (`capture_press_anchor.mjs`) and Remotion headless rendering open local WebSockets (`127.0.0.1`). If a sandbox blocks local sockets or external HTTPS, keep TypeScript checks and `ffmpeg` frame extraction inside the sandbox, and elevate only the CDP capture or `remotion render` command.

### Pitfall D: TypeScript `as const` Font Tokens & Whitespace Preservation
- When a `FONTS` object is typed `as const`, explicitly type mutable font variables (`let anchorFont: string = FONTS.sans;`) to avoid `TS2322`.
- When rendering inline headline fragments with leading spaces, set `whiteSpace: 'pre'` so Chromium does not collapse the leading space.

### Pitfall E: Seamless 3D Blueprint → Aerial Match-Cut
- To match-cut a 3D wireframe/architectural model into a 2D circular dial or aerial photo:
  - Interpolate pitch from `~36°` isometric to `90°` top-down while translating the 3D ring center `(cx, cy)` and projected radius `r` to match the exact `(cx, cy, r)` of the next scene's dial.
  - Cross-fade the real top-down aerial photo inside the ring clip during the final 15–20 frames while fading out overlapping central wireframe strokes so the handoff is invisible.
