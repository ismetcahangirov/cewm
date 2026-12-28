# Hero: the scroll-scrubbed house film

The home hero is a photoreal film of a house (timber gate and front door, slatted wall panelling,
walnut kitchen joinery: the things CEWM's customers build on HOMAG machines), drawn frame by frame
on a canvas while the section is pinned. Scrolling moves the film forward and back. This file gives the exact numbers;
measurements were taken on 2026-11-19 from `C:\dev\cewm-ref\homag-hero.mp4` (the sample film:
20.04 s, 980 x 420, 25 fps, H.264) and are marked **measured**; everything derived from them is
marked **estimate** and must be re-measured on the real render.

## The film itself

The current film (`cewm-hero-house`, frames rendered for v4; set v6 adds the per-step blend data to the same frames) is a Cycles render of `C:\dev\cewm-hero-blender\cewm_hero.blend`:
one continuous camera move, 300 frames, from the street in front of a rendered house in daylight,
through the timber gate as it opens, across the forecourt, through the front door as it opens, into
the hall with its slatted timber wall and bench, with a left turn into the kitchen with walnut
fronts and a stone island. Chapters follow it (`app/[locale]/page.tsx`, texts in the four
dictionaries): facade and gate (frames 1-89), gates and doors (90-175), interior (176-215), kitchen
(216-300). Exposure rises gradually across the threshold (camera exposure animated). The old Veo
film (v3, generated clips) is retired; its masters are not used any more. Frame 1 is a pale
facade, so the header scrim and the bottom/top text scrims carry the contrast for white text.

- The sample is 980 px wide: too small for production (it would be upscaled 1.6x on a 1600 px
  canvas). The owner supplies, or we render, two masters: **desktop 1920 x 1080 (16:9)** and
  **mobile 1080 x 1920 (9:16)** with its own camera framing (a centre crop of the landscape film
  loses the house).
- One continuous camera move, no cuts (cuts make scrubbing feel broken), no motion blur baked in
  above 180 degree shutter, constant exposure. The sample's cross-dissolves would show as
  ghosting when scrubbed slowly.
- Sampled evenly over its duration to the frame counts below; the source frame rate does not
  matter.

## Frames, sizes, pin length

All three tiers carry the same 300 frames of one continuous camera move (`manifest.json` version 6; v4 and v5 carry the same frames).

| Tier | Used when | Frame size | AVIF | Bytes (all frames) |
|---|---|---|---|---|
| Wide | viewport >= 1024 CSS px, `deviceMemory` > 4 (or unknown) and cover width x DPR > 1600 x 1.08 (1920 px screens at DPR 1, 1536 CSS px at DPR 1.25, 2560 px) | 1920 x 1080 | crf 28 | 9.50 MB |
| Desktop | viewport >= 1024 CSS px and the wide condition is false (1440 px at DPR 1, laptops) | 1600 x 900 | crf 30 | 6.48 MB |
| Mobile | viewport < 1024 CSS px, or `deviceMemory` <= 4 | 608 x 1080 (its own native portrait render, not a crop) | crf 26 | 3.22 MB |

- Canvas backing store ratio = `min(devicePixelRatio, 2, tier.width / coverCssWidth)`: the canvas
  is never larger than the frame's native cover size, so the player never upscales; on a 2560 px
  screen the 1920 px canvas is stretched by the compositor, which halved the refresh interval cost
  against a 2560 px canvas (measured: 16.6 ms to 8.4 ms median while scrolling).
  `imageSmoothingQuality` is set per draw: `"low"` while the frame is shrunk to between 75 and
  100 %, `"high"` otherwise. In that range both look the same (**measured** sharpness ratio 1.00
  at 99 and 85 %), and `"high"` can make the GPU prepare smaller copies of every new frame first.
  At 59 % (a 360 px window at DPR 1) `"low"` is jagged: ratio 1.22 to 1.37.
- The canvas is drawn on every refresh up to 165 Hz and on every second one at 240 Hz
  (`lib/motion/draw-gate.ts`). A 240 Hz screen on integrated graphics leaves 4 ms per refresh for
  drawing the film, uploading the next frames and presenting the page.
- The frame is centred on whole canvas pixels (`place()` rounds the centring offset; warps are
  added on top). A 608 px mobile frame on the 499 px canvas of a 390 x 844 DPR 3 phone was
  centred at -54.5 px, so every frame, at rest too, was resampled half a pixel: **measured** 26-58 %
  of the fine detail energy lost on the resting frames 159 and 223. Now the resting canvas equals
  the decoded frame pixel for pixel on every tier tested (1920 x 1080, 1440 x 900, 2560 x 1440,
  390 x 844 DPR 3).
- Why the film was re-made: v2 (1600 x 900 at crf 41, SSIM 0.947 against the master) was blotchy
  and was upscaled 1.2x on a 1920 px canvas. v3 uses lower crf and a 1920 tier. v4 replaces the
  generated film with the Blender render: the render is clean, so the same bytes buy a lower crf
  (wide 28, desktop 30, mobile 26); wood grain of the walnut fronts and the gate timber survives
  at those values and was visibly smoothed at crf 34. SSIM against the PNG (luma, 5 frames per
  tier): wide 0.963, desktop 0.957, mobile 0.962.
- Scroll per frame is whatever the pin length gives (measured 15.7 px per frame at 1920 x 1080);
  the player warps the nearer frame to the scroll position every refresh (below), so the camera
  move is continuous; only what moves differently from the camera (a door leaf, near parallax)
  changes in steps, through a short cross-fade.

## Format: AVIF, WebP as fallback

**Measured** on 24 frames sampled evenly across the sample film, libaom-av1 (`-still-picture 1
-cpu-used 4`, yuv420p) and libwebp (`-compression_level 6`), SSIM against the PNG source:

| Size | Codec | Mean KB | Max KB | SSIM |
|---|---|---|---|---|
| 980 x 420 | WebP q80 | 39.7 | 59.8 | 0.9852 |
| 980 x 420 | WebP q70 | 31.5 | 47.7 | 0.9795 |
| 980 x 420 | WebP q60 | 28.2 | 43.2 | 0.9766 |
| 980 x 420 | AVIF crf 28 | 25.4 | 39.6 | 0.9813 |
| 980 x 420 | AVIF crf 32 | 20.8 | 32.9 | 0.9758 |
| 980 x 420 | AVIF crf 38 | 14.9 | 24.0 | 0.9634 |
| 640 x 274 | WebP q60 | 16.1 | 24.3 | 0.9703 |
| 640 x 274 | AVIF crf 32 | 12.2 | 19.4 | 0.9677 |
| 640 x 274 | AVIF crf 28 | 14.9 | 23.3 | 0.9756 |

At equal SSIM AVIF is 24-26 % smaller (AVIF crf 32 0.9758 at 20.8 KB against WebP q60 0.9766
at 28.2 KB). **Decision:** AVIF crf 32 for frames, AVIF crf 24 for the poster. A WebP q60 set is
encoded too and used only when the worker cannot decode a 1 x 1 AVIF probe.

**Measured** decode in a worker, `createImageBitmap(blob, { resizeWidth, resizeHeight,
resizeQuality: "high" })`, headless Chromium 1248 on this development PC:

| Frame | AVIF median / p95 | WebP median / p95 | `drawImage` + flush, median / p95 |
|---|---|---|---|
| 640 x 274 | 3.3 / 3.8 ms | 2.1 / 2.5 ms | 0.1 / 0.2 ms |
| 980 x 420 | 5.5 / 6.8 ms | 4.0 / 4.7 ms | 0.2 / 0.3 ms (0.8 / 1.7 ms at 4x CPU) |
| 1600 x 686 (upscaled sample) | 9.3 / 10.4 ms | 9.0 / 10.9 ms | 0.5 / 2.6 ms |

DevTools CPU throttling does not slow worker decoding (the 4x runs matched the 1x runs), so
phone decode times are not measured here; **estimate** 3-5x slower, about 30-45 ms per desktop
frame and 25-35 ms per mobile frame. That is why decoding is windowed and ahead of the scroll.

Bytes per frame at production sizes, **estimate**: a power fit on the measured 640 and 980 px
widths gives 47 KB for 1600 x 900 and 35 KB for 720 x 1280 at AVIF crf 32; the 1600 px upscaled
sample gave 30.5 KB, a lower bound because upscaling removes detail. Budget with the upper
values until the real film is measured.

## Byte budget

| Item | Wide | Desktop | Mobile |
|---|---|---|---|
| Poster (frame 0, via `next/image`) | about 350 KB source, served resized | same | about 150 KB source |
| All 300 frames | 9.95 MB | 7.17 MB | 3.30 MB |
| `manifest.json` with `motion` and `pace` | about 12 KB | same | same |
| **Total, hard limit (all after `load`)** | **10.0 MB** | **7.2 MB** | **3.3 MB** |

Frames are never downloaded before the LCP and never on Save-Data or slow connections (below).
Bytes before interactive are unchanged: the poster only. If a new render exceeds the limit,
raise the crf by 2 before dropping frames. v2 budget was 6.0 / 3.0 MB.

## Loading order

1. HTML: the poster `<img>` (frame 0) with `priority` / `fetchPriority="high"`, the headline as
   HTML text over it. This is the LCP element.
2. After `window` `load` and one `requestIdleCallback` (timeout 2000 ms), and only if the hero is
   in the viewport: create the worker, fetch `manifest.json` (`{ version, desktop: { count,
   width, height }, mobile: {...}, formats: ["avif", "webp"] }`).
3. Fetch where the scroll is going first: the lead starts at the position the film will have
   when a request started now arrives (`velocity` x the measured request time), every 4th frame of
   it, then every 2nd, then all. After the lead, passes over the whole film, nearest first: every
   8th (0, 8, 16...), 4th, 2nd, then the rest. At most 4 requests in flight,
   `fetch(url, { priority: "low" })`. A frame that fails to load or decode is given up after 3
   attempts, so a broken file or a lost connection never spins. The poster stays visible until frame 0 or the nearest
   frame is drawn on the canvas; then the poster fades out over 200 ms.
4. Scrubbing starts after the every-8th pass. Until a frame is decoded, the nearest decoded
   frame is drawn (never a blank canvas).
5. `visibilitychange` to hidden pauses fetching and decoding.

Files live in object storage under a versioned path, served with
`Cache-Control: public, max-age=31536000, immutable`:
`film/<film-id>/v<version>/desktop/0001.avif`. A new film or a re-encode gets a new version;
nothing is ever overwritten in place (browsers keep showing old cached frames otherwise). The
film is uploaded once in the admin and shared by all four locales.

## Decoding in a worker, with a memory window

- The worker keeps every downloaded frame as a compressed `Blob`, decodes on demand with
  `createImageBitmap(blob)` (2 at a time), draws the result once into one reused `OffscreenCanvas` and transfers
  `transferToImageBitmap()`. The bitmap is then already on the GPU: without that step the first
  `drawImage` of every frame uploads it from the main thread. Never decode or resize on the main
  thread, and never draw an `<img>`.
- **Never pass `resizeWidth`.** The frame is always decoded at its native size and `place()` scales
  it on the GPU. A classic scrollbar makes the canvas of a 1536 px window at DPR 1.25 1901 px
  wide, so a "resize when smaller" rule shrank every 1920 px frame by 1 %: **measured** in Chrome
  on Intel UHD graphics, 34 frames per second with `resizeQuality: "high"`, 65 with the default
  quality, 109 without a resize. Headless Chromium hides the scrollbar, so test with a window
  whose canvas is a little smaller than the frame.
- **Two decodes at a time, not four.** Four made more frames ready and shortened the freeze by
  another 20 ms, but took the processor and the memory bandwidth integrated graphics share with
  it. **Measured** in a visible Chrome window, Intel UHD graphics, 1536 x 730 at DPR 1.25, 240 Hz,
  slowest to fastest pass: 174 to 235 refreshes per second and up to 17 ms between two with four
  decodes, 221 to 241 and up to 12 ms with two.
- **Measure smoothness in a visible window of the installed Chrome**, on integrated graphics and
  with the classic scrollbar. Headless Chromium has no display to keep up with and showed none of
  this. On a laptop with two graphics cards `--use-adapter-luid=<high>,<low>` picks the card (the
  luid is under `HKLM\SOFTWARE\Microsoft\DirectX`); a covered or minimised window runs at one
  refresh per second.
- The window is a **memory budget**, not a fixed number of frames, 12 to 48 frames:

| Tier | Budget | Bitmap | Frames |
|---|---|---|---|
| Wide | 192 MB | 1920 x 1080 x 4 B = 8.3 MB | 23 |
| Desktop | 192 MB | 1600 x 900 x 4 B = 5.76 MB | 33 |
| Mobile | 96 MB | 608 x 1080 x 4 B = 2.6 MB | 36 |
| `deviceMemory` <= 4 | 64 MB | mobile tier | 24 |

- **The window follows the scroll speed** (`filmWindow()` in `lib/motion/film-window.ts`). Below 90
  film frames per second it holds every neighbour, most of them ahead. Above, it starts 0.08 s
  ahead of the scroll and takes every 2nd frame, from 180 every 4th,
  always on multiples of the stride, so the same frames are asked for from one refresh to the
  next. The frame under the scroll keeps to that grid too: asking for an odd one with a stride of
  2 spent a decode on a frame that was already behind when it arrived. A decoded frame between the position and that lead
  stays in the window: it is shown within 80 ms, and dropping it meant decoding it again. While the film moves,
  frames behind the position are kept when decoded, never decoded anew.
  A stride is given up only below 50 % of its threshold: without that margin a speed
  wavering around the threshold flipped the window between two grids and decoded the same frames twice
  (measured on a phone size: 440 decodes for 190 frames). A fixed window of 14 to 17
  consecutive frames cannot keep up: a fast wheel passes 200 to 600 frames per second, a frame
  takes 20 to 50 ms to decode, so every decoded frame was already behind the scroll and the
  picture stood still until the scroll slowed down.
- Longest freeze, before and after the window followed the speed. Production build, Chromium on a
  laptop on AC power, before: worse of 2 runs, after: 1 run; the wheel moves 120 px every 60 ms on the first
  and the normal pass, 400 px every 40 ms upwards on the fast one:

| Screen | First scroll | Normal | Fast |
|---|---|---|---|
| 1440 x 900 | 1217 -> 9 ms | 558 -> 4 ms | 1171 -> 17 ms |
| 1440 x 900, 4x CPU | 0 -> 13 ms | 0 -> 17 ms | 392 -> 21 ms |
| 1920 x 1080 | 2658 -> 46 ms | 737 -> 38 ms | 1075 -> 38 ms |
| 390 x 844, 4x CPU | 0 -> 17 ms | 0 -> 17 ms | 212 -> 17 ms |
| 1440 x 900, 4G, 4x CPU | 2804 -> 208 ms | 92 -> 17 ms | 758 -> 21 ms |
| 390 x 844, 4G, 4x CPU | 1750 -> 121 ms | 17 -> 21 ms | 158 -> 17 ms |

  In the visible Chrome window above: 290 -> 25 ms on a normal scroll, 530 to 667 -> 41 to 109 ms
  on a fast one. The price is on the phone size at normal speed: 38 different frames per second
  instead of 65, because a stride of 2 is held until the speed falls below 45. The camera still
  moves on every refresh through the warp.
- The main thread owns the plan and sends the worker the list of frames it lacks; the worker keeps
  no list of what the main thread holds, only of what is on its way (`received` acknowledges it).
  A frame that has not been downloaded is replaced in the plan by the nearest one that has.
- There is **no half-size fallback ladder**. A frame that is not decoded yet is replaced by the
  nearest decoded frame, warped toward the position by up to 3 frames. A smaller bitmap is never
  drawn: v2 switched to 800 x 450 bitmaps on fast scrolls and the picture visibly softened and
  stepped backwards.

## Scroll to frame, sub-frame blend

```ts
const progress = clamp((scroll.y - stageTop) / (stageHeight - viewportHeight), 0, 1);
const linear = progress * (frameCount - 1);
const position = paceInverse(linear);
const k = Math.floor(position);
const fraction = position - k;
```

- `pace` (manifest, 300 cumulative values from the measured motion of the master) maps the linear
  position to the frame position, so every pixel of scroll moves the picture by the same amount
  even where the source steps are uneven (measured 4.7 to 14.8 px per step). The shift is capped
  at 0.75 frame so chapters stay aligned with their text.
- Every refresh while the position moves, both neighbours are warped to the position by the
  measured camera step (`manifest.motion`, `[scale, tx, ty]` per step, translation in
  frame-height units; the mobile tier uses `manifest.mobileMotion`, measured on the portrait
  render): frame `k` forward by `fraction`, frame `k + 1` backward by `1 - fraction`. Neither is
  clamped to cover (a clamp moves one layer away from the other: in v4 the turn showed every
  pendant lamp twice). The dominant frame is drawn opaque; when its warp leaves an edge of the
  canvas uncovered, the other frame is drawn under it first (a strip of at most a few px during
  the turn, never at rest). See `lib/motion/film-steps.ts`.
- **The cross-fade is allowed per step, not everywhere** (`manifest.blend`, `manifest.mobileBlend`,
  one number per step, `dissolve()` in `film-steps.ts`): `1` cross-fades over the whole step, a
  smaller value confines the cross-fade to that share of the step around its middle, outside it
  only the nearer frame is drawn. Rule (film set v6): `1` only when a 50/50 cross-fade of the two
  warped neighbours keeps at least 0.8 of the nearer frame's structure energy in every structured
  tile, measured offline on every canvas of that orientation (below); otherwise `0.25`. A
  similarity cannot describe a swinging gate or door, nor the parallax of a forward move past
  near objects, so a full cross-fade shows two copies of every such edge. **Measured** residual
  flow left after the similarity warp (90th percentile of structured pixels, landscape at
  1920 px): median 4.6 px, gate 20-40 px, door leaf 30-250 px, turn 30-80 px; only 24 of 299
  steps at most 2 px, and only 1 step passes the ghost test on both landscape canvases.
  Portrait (608 px): 80 of 299 steps pass. The blend therefore helps in a minority of steps; the
  rest of the film moves by the warp alone and changes pose in a short cross-fade.
- **At rest the film always shows a whole frame** (`filmSettle()`): about 140 ms after the target
  stops moving, the position eases to the next whole frame in the direction of travel (to the
  nearer one when it is within 0.12 of a frame), drawn at identity, so the resting picture is the
  decoded AVIF itself, never a warp or a blend. When scrolling resumes the same way, the picture
  holds that frame until the scroll catches up (never a step back); reversing releases it at once.
- History: v4 cross-faded every step over the whole step. At slow scroll 86 % of refreshes had
  shown no new image without a blend, so the blend was added; it made 0 % blank but drew a ghost
  wherever the scene does not move as one plane (measurements below).
- The cross-fade is dropped on devices that cannot afford it (`frameBudget()` in
  `lib/motion/frame-budget.ts`). Every refresh in which the pinned film moves records its
  interval; when more than 25 % of the last 32 such refreshes took longer than 24 ms (a 60 Hz
  screen missing frames), the player draws only the dominant frame warped to the position (one
  `drawImage` unless an edge needs filling). The picture still moves every refresh, without the
  cross-fade. After 120 calm refreshes (at most 3 % slow) it blends again, and each later return
  waits twice as long, so a borderline device does not flip back and forth.
  `window.__heroFilm.smoothness` shows `rich` and `switches`; `__heroFilm.position()` the drawn
  position, the frame on screen (`frame`) and the rest frame; `__heroFilm.trace(true)` starts and
  `trace(false)` returns a per-refresh record (`target`, `drawn`, `frame`, `alpha`). A freeze shows
  only in `frame`: `drawn` is the position asked for, also when an old frame stood in for it.
- Why: the drawn bitmaps come from the worker as CPU bitmaps, so every new one is uploaded to
  the GPU on the main thread (`GpuImageDecodeCache::UploadImage` in a trace, 4.1 ms per refresh
  for a 1600 x 900 frame at 4x CPU, measured 2026-11-19 on AC power). Measured at 4x, 1440 x 900,
  3 runs, frames in the hero over 34 ms: blend 12 / 13 / 5, single warped frame 2 / 2 / 5; main
  thread per refresh 17.4 ms against 14.7 ms. At 1x the threshold is never reached (hero p95
  8.5 ms at 240 Hz). The remaining cost is the upload itself; moving the drawing into the worker
  (`OffscreenCanvas`) would take it off the main thread entirely and is the next step if phones
  still drop frames.
- `scroll.y` comes from the shared loop (`motion-recipes.md`), never from `window.scrollY`.
- The worker hears about the position only when the plan changes (another frame, stride,
  direction, or a frame downloaded near the plan). An arriving frame only marks the canvas dirty;
  the next refresh draws it, so four arrivals in one refresh cost one draw.

### Sharpness, ghosting and smoothness: how they are measured

Tools in `C:\dev\cewm-hero\tools\v5` (Python, `C:\dev\cewm-hero\.venv`): `replica.py` redraws the
player offline (same `place`, `travel`, compositing, bilinear sampling) and reproduces the real
canvas captured from headless Chromium (`capture.cjs`, `capture_moving.cjs`) at 49.3 dB PSNR or better (pixel-identical at rest),
p99 error at most 3 levels, on 201 captures (1920 x 1080, 1440 x 900, 2560 x 1440 and
390 x 844 at DPR 3; sets v4, v5 and v6; at rest, sub-frame and while scrolling);
`profile.py` then measures every step at fractions 0.25 / 0.5 / 0.75. Metrics, per tile of a
12 x 6 grid (3 x 6 portrait): structure energy = mean squared Laplacian of luma at half resolution;
**ghost ratio** = canvas structure energy / that of the nearest real frame warped to the same
position (below 0.8 = a visible double edge); sharpness = canvas / PNG source. Smoothness from a
recorded slow scroll (`scroll_trace.cjs`, `smoothness.py`): share of refreshes without a new
image, largest picture jump per refresh (global warp plus the residual a switch or a cross-fade
moves), share of refreshes that show a cross-fade on a step with more than 2 px residual.

**Measured 2026-11-20, v4 player against v6** (structure energy of the canvas / PNG source, mean
over the range; ghosted = structured tiles below 0.8 ghost ratio; 1920 x 1080 canvas, which is
also what a 2560 x 1440 screen gets, stretched 1.33x by the compositor):

| Range (file numbers) | AVIF / PNG | v4 canvas at 0.25 / 0.5 / 0.75 | v6 canvas | v4 ghosted | v6 ghosted |
|---|---|---|---|---|---|
| street 1-48 | 0.89 | 0.57 / 0.54 / 0.58 | 0.70 / 0.54 / 0.71 | 23 / 34 / 24 % | 0 / 34 / 1 % |
| gate 49-90 | 0.88 | 0.53 / 0.46 / 0.53 | 0.72 / 0.46 / 0.72 | 51 / 59 / 52 % | 0 / 59 / 0 % |
| forecourt 91-140 | 0.81 | 0.57 / 0.54 / 0.56 | 0.63 / 0.54 / 0.62 | 14 / 32 / 18 % | 0 / 32 / 1 % |
| door 141-176 | 0.92 | 0.55 / 0.47 / 0.56 | 0.77 / 0.47 / 0.78 | 64 / 67 / 60 % | 0 / 67 / 0 % |
| hall 177-206 | 0.98 | 0.63 / 0.54 / 0.61 | 0.79 / 0.58 / 0.80 | 52 / 61 / 63 % | 0 / 53 / 0 % |
| turn 207-241 | 0.94 | 0.53 / 0.42 / 0.51 | 0.78 / 0.43 / 0.78 | 88 / 89 / 87 % | 0 / 86 / 0 % |
| kitchen 242-299 | 0.92 | 0.72 / 0.71 / 0.72 | 0.77 / 0.71 / 0.77 | 13 / 23 / 16 % | 0 / 23 / 3 % |

- At 0.5 the v6 canvas is inside the dissolve window by design (the same 50/50 mix as v4); at
  0.25 and 0.75 it is a single warped frame. Ghosted tiles away from the frame border, all
  steps: 1920 x 1080 v4 37 / 45 / 39 %, v6 0 / 44 / 0 %; 1440 x 900 v4 33 / 40 / 33 %, v6
  0 / 40 / 0 %; mobile v4 38 / 42 / 39 %, v6 0 / 24 / 0 %. The few border tiles left at 0.75 are
  the fill strip of an uncovered edge (a few px wide).
- At rest the canvas is the decoded AVIF itself, so its sharpness is the AVIF / PNG column (the
  compression floor: structure median 0.92 wide, 0.93 desktop, 0.96 mobile; worst tiles are the
  flamed granite paving of the forecourt, 0.16-0.19, smoothed by the encoder at the byte limit).
- Mobile (390 x 844 DPR 3): v6 canvas structure against v4 +4 to +53 % at 0.25 / 0.75, whole
  frames +6 to +24 % (the half-pixel centring fixed).
- The warp itself costs detail while moving (single warped frame 0.61-0.80 of the PNG against
  0.80-0.98 at rest): bilinear sampling at sub-pixel offsets. It is the price of continuous camera
  motion and is gone the moment the scroll stops.

Slow scroll, 1920 x 1080, recorded in headless Chromium with Lenis (15.7 px of scroll per frame;
the v4 row replays the same scroll input through the v4 rules):

| Trace | Player | Refreshes without a new image | Largest jump per refresh | p99 jump | Refreshes inside a ghosting cross-fade |
|---|---|---|---|---|---|
| trackpad, 2 px every 33 ms, door 139-179 | v4 | 0 % | 1.7 px | 0.9 px | 96 % |
| | v6 | 0.6 % | 5.7 px | 3.0 px | 21 % |
| | nearest frame only | 99 % | 58 px | 21 px | 0 % |
| trackpad, turn 206-241 | v4 | 0 % | 4.9 px | 1.8 px | 95 % |
| | v6 | 0.7 % | 9.3 px | 3.2 px | 20 % |
| wheel, 100 px every 600 ms, whole film | v4 | 0 % | 17.5 px | 8.5 px | 89 % |
| | v6 | 0 % | 32.4 px | 10.6 px | 23 % |

The larger single jumps in v6 are the door leaf and near parallax changing pose inside the short
dissolve instead of being smeared over the whole step; the camera move itself stays continuous.
More frames would shrink them: 600 frames halve the residual (the door leaf still moves 15-125 px
per step, far above the 2 px a cross-fade hides), cost about 2.2 h landscape + 40 min portrait
render for the whole film (21 min for the door alone), and do not fit the byte limits: the door's
36 extra frames alone add 0.77 / 0.55 / 0.21 MB (wide 10.27 MB against 10.0, mobile 3.43 against
3.3).

Render stage, measured on probe renders of frames 159 and 71 (Blender 5.2, same settings): depth
of field (f/9, focus 9.8-13 m) costs at most 5 % of the structure on the door leaf and up to 17 %
on the nearest jambs at the frame edges (no-DOF / DOF); not the reported blur. Motion blur is
off. The OpenImageDenoise pass flattens the veneer figure of the wood (quarter-resolution structure
median 0.85 of a 1024-sample undenoised render) on every frame alike; removing that needs a full
re-render at more samples (about 4x the render time) and was not done.

## LCP strategy

- The poster is a real `<img>` rendered by `next/image` (`priority`, `sizes="100vw"`,
  `fetchPriority="high"`), art-directed with `getImageProps()` into a `<picture>`: the portrait
  poster below 1024 px, the landscape one above. It is the LCP element and is identical to
  frame 0, so the hand-over to the canvas is invisible.
- The canvas is created by client code after `load`; it is not in the server HTML. No frame
  request competes with the LCP request.
- The headline, lead and CTA are HTML text, server rendered, visible at first paint. The header
  scrim and the text scrim are CSS gradients, not baked into the poster.
- Scrim rule: the gradients are shown only while text is on screen: opacity is `1 - headlineFade`
  (the headline group), and 1 while a chapter on that side is active, with a CSS transition. A
  permanent scrim put at least 25 % navy over every pixel and up to 88 % at the edges, which
  dulled the film.

## Fallbacks

| Condition | Behaviour |
|---|---|
| `prefers-reduced-motion: reduce` | Poster only, section `height: 100svh`, no pin; callouts as a list below |
| `navigator.connection.saveData` or `effectiveType` in `slow-2g`, `2g`, `3g` | Poster only, no frame download; same layout as reduced motion |
| `navigator.deviceMemory` <= 2 | Poster only |
| `navigator.deviceMemory` <= 4 | Mobile tier with the small window, at any viewport width |
| No `Worker`, no `createImageBitmap`, or the AVIF and WebP probes both fail | Poster only |
| JavaScript off | Poster only (server HTML) |

The server renders the pin wrapper at its full height; CSS alone shrinks it to `100svh` under
`@media (prefers-reduced-motion: reduce)` and `@media (scripting: none)`, so those cases never
shift. The server also reads the `Save-Data: on` request header and renders the poster layout
directly. The remaining client-only checks (`effectiveType`, `deviceMemory`, missing APIs) run
before the canvas is created; if they shrink the wrapper, only content below the first viewport
moves, which is not a visible layout shift.

## Text choreography over the film

Progress `p` of the pin, 0 to 1. All copy is admin-editable per locale; nothing is invented.

| p | What happens | Primitive |
|---|---|---|
| 0 | Display headline split in two: word group A top-left, word group B bottom-right (`text-display`, white), lead (`text-lead`, white) and one CTA bottom-left. Visible at first paint, no entrance animation | Server HTML |
| 0 to 0.18 | A drifts `translateX(0 to -8vw)`, B `translateX(0 to 8vw)`, both `opacity 1 to 0` by 0.18; the CTA fades by 0.12 | Scroll-linked, linear |
| 0.22 to 0.70 | Up to three callouts on features of the house (each with `showAt` / `hideAt` set in the admin) | `Callouts` |
| 0.72 to 0.88 | One statement heading (`text-h1`) and a CTA rise in | `LineReveal`, `Reveal` |
| 0.88 to 1 | The statement fades with `--motion-fast`; the navy panel of the next section scrolls up over the canvas while the last frames keep playing under it | `PanelPush` |

Text contrast over the film: white text sits on a scrim layer (`bg-linear-to-t from-navy-deep/70
to-transparent` under the bottom group; the header scrim in `app/site.css` is `navy-deep` 66 % at
the top, 60 % at 40 % of its 10 rem, then transparent: the pale facade and the daylight hall behind
the nav needed more than the old 60 % fading straight to nothing, which gave 3.6:1 on the front door
at film progress 0.44 (4.2:1 at 0.72); measured now: at least 5.8:1 for the header on 51 steps of
progress at 1440 x 900). Check every frame: the relative luminance of the scrimmed frame under each text
box must stay at or below 0.183 (white on it then gives at least 4.5:1). Run it over all frames
with a script before publishing a new film.

## Production commands

```bash
FF=$(python -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())")
"$FF" -i house-desktop.mov -vf "fps=120/DURATION_SECONDS,scale=1600:900:flags=lanczos" frames/%04d.png
for f in frames/*.png; do
  "$FF" -y -loglevel error -i "$f" -c:v libaom-av1 -still-picture 1 -crf 32 -cpu-used 4 -pix_fmt yuv420p "${f%.png}.avif"
  "$FF" -y -loglevel error -i "$f" -c:v libwebp -quality 60 -compression_level 6 "${f%.png}.webp"
done
```

Encoding speed **measured** at 980 x 420: 0.55-0.68 s per AVIF frame, 0.17 s per WebP frame on
this PC. **Estimate** for 1600 x 900: about 2 s per AVIF frame, about 4-5 minutes for 120 frames:
run it as a background job or a CLI script, not inside a request.

## Done when

- [ ] LCP element is the poster `<img>`; no frame request starts before `load`.
- [ ] Scrubbing a 5 s scroll trace through the pin at 4x CPU throttle on AC power: at most 3
      frames over 34 ms, `drawImage` under 3 ms; at 1x `window.__heroFilm.smoothness.rich` is
      true at the end of the trace (the blend is kept on a fast machine).
- [ ] Memory in the DevTools Memory panel stays under the window budget for the tier.
- [ ] No freeze: with the film downloaded, on a fast wheel (400 px every 40 ms) the frame on screen
      is never the same for more than 200 ms while the position is over 1.5 frames away from it
      (100 ms on a phone size).
- [ ] Reduced motion, Save-Data and `deviceMemory` 2 each show the poster layout.
- [ ] Bytes transferred for the full film are within 10.0 MB wide / 7.2 MB desktop / 3.3 MB mobile.
- [ ] Slow scroll (`scroll_trace.cjs` + `smoothness.py`): at most 2 % of refreshes without a new
      image, no reversal, at most 25 % of refreshes inside a cross-fade on a step with more than 2 px
      residual; fast scroll: no draw from a smaller bitmap.
- [ ] At rest the canvas equals the decoded frame (replica PSNR infinite); outside the dissolve
      windows no structured tile below 0.8 ghost ratio except on steps whose `blend` is 1.
- [ ] A new film gets `blend`, `mobileBlend` and `mobileMotion` measured with `C:\dev\cewm-hero\tools\v5`
      (`measure_motion.py`, `motion_fit.py`, `profile.py`, then the build script) before upload.
- [ ] White text passes 4.5:1 on every frame under the scrim.
