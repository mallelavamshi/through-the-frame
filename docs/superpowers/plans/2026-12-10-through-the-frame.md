# Through the Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser 3D art gallery where clicking a painting (Van Gogh, Hokusai, Seurat) flies you through the frame into an explorable, painter-styled 3D world built with V2Fun assets — plus the demo video and submission pack for the V2Fun hackathon.

**Architecture:** One three.js renderer, a small state machine (`gallery → entering → world → exiting`) that swaps between a gallery scene and three lazily-loaded world modules. Environments (sky, ground, water, wave, style filters) are shaders in code; every object and character is a V2Fun-generated GLB, optimised offline. A deterministic `?demo=1` mode renders a scripted camera timeline frame-by-frame for the video.

**Tech Stack:** Vite 6 + TypeScript + three.js (r17x, `three/examples/jsm` loaders/postprocessing), vitest (unit), Playwright (e2e smoke + frame capture), @gltf-transform/cli (meshopt + texture resize), Blender 5.2 headless (FBX→GLB fallback), ffmpeg 9.1 (video), `gh` (GitHub Pages).

**Spec:** `docs/superpowers/specs/2026-12-10-through-the-frame-design.md`

## Global Constraints

- Hard deadline: submissions close **Dec 12, 2026, 5:00 AM ET (10:00 UTC)**; submission pack to the user by **Dec 11, 8:00 PM ET**.
- Desktop Chrome/Edge on an ordinary laptop; mobile is not a target.
- Gallery visible in **< ~10 s**; gallery payload **≤ ~8 MB**; total payload **≤ ~40 MB**; each world lazy-loads on entry.
- Every object and character is a V2Fun asset; characters via **AI Image (painter's style, T-pose) → Image→3D → Auto-rig → motion (user's clip, or V2Fun library fallback)**.
- V2Fun credit budget **≤ 2,000** of ~6,285.
- Only public-domain painting scans (Wikimedia Commons, PD-Art tag). Music only if CC0/public domain, else none. No voice; on-screen captions.
- `mocap/` and `raw/` are git-ignored and never pushed. The user's footage may appear only as short compressed excerpts (video + "Behind the Frame").
- Hosting: public GitHub repo `through-the-frame` on the user's logged-in `gh` account, GitHub Pages, Vite `base: '/through-the-frame/'`. All runtime URLs built from `import.meta.env.BASE_URL`.
- Submission: title "Through the Frame"; category **Interactive experiences**; features **AI 3D modeling + AI motion capture**; description **20–500 chars**; video **2–3 min, 1080p, 16:9**; **6 images** JPG/PNG/WebP **≤ 10 MB** each, first = cover. Claude never ticks the agreement or presses Submit.
- Cut order if behind (spec §10): (1) fewer Seurat characters, (2) Hokusai climax, (3) walking (keep look), (4) reaction hotspots. Never cut gallery, match-cut transition, three worlds, visible V2Fun use.

## Review Focus

1. **A GLB or painting 404s on GitHub Pages (base-path mistake) or loads slowly** → a progress indicator shows, and on failure the user sees "Couldn't load this world" with a Back-to-gallery button — never a blank or frozen canvas. (Task 3 e2e `world load failure shows error and returns`.)
2. **Clicking again / pressing Esc mid-transition** → input is ignored until the transition finishes; no double-entry, no stuck state. (Task 3 unit `ignores events during transitions`.)
3. **Judge's laptop at 1366×768 or a resized window** → canvas fills the viewport, camera/composer resize, the match-cut still frames the whole painting. (Task 2 unit `framePose fits painting at 16:9 and 1366x768`; Task 3 e2e resize.)
4. **Walking into walls / out of the world** → position clamps to the world's walk area; pitch clamps to ±80°. (Task 2 unit `clampToBounds`, `applyLook`.)
5. **Weak GPU or no WebGL** → no-WebGL shows a readable message with the demo-video link; weak GPU drops pixel ratio to 1 and post-effects to a cheap path via the Quality toggle. (Task 9 unit `pickQuality`, e2e no-WebGL message.)

---

## File Structure

```
V:\v2fun\
  .gitignore                 node_modules, dist, mocap/, raw/, test-results/, submission/video-frames/
  package.json, tsconfig.json, vite.config.ts, playwright.config.ts, index.html
  src/
    main.ts                  bootstrap: renderer, SceneManager, UI, quality
    core/types.ts            shared types (below)
    core/state.ts            pure state reducer nextState()
    core/SceneManager.ts     owns renderer loop, active scene, transitions
    core/Transition.ts       easing, lerpPose, framePose, dissolve overlay
    core/Controls.ts         drag-look + WASD; clampToBounds, applyLook
    core/Hotspots.ts         raycast registry + note card UI
    core/Character.ts        animated V2Fun character wrapper
    core/assets.ts           GLTF loader (meshopt), manifest lookup, progress, url()
    core/quality.ts          detectWebGL, pickQuality
    content/worlds.ts        painting metadata + hotspot copy
    gallery/Gallery.ts       room, frames, lights, placards
    gallery/BehindTheFrame.ts process panel (DOM)
    worlds/vangogh/{VanGoghWorld.ts, sky.glsl.ts}
    worlds/hokusai/{HokusaiWorld.ts, ocean.glsl.ts, wave.ts}
    worlds/seurat/{SeuratWorld.ts}
    post/{painterly.ts, pointillism.ts, ukiyoe.ts}
    demo/timeline.ts         scripted camera timeline for ?demo=1
    ui/{overlay.ts, styles.css}
  public/paintings/{vangogh,hokusai,seurat}.jpg
  public/models/<world>/<asset>.glb, public/models/manifest.json
  public/behind/             process stills + clip excerpts (webm, ≤ 2 MB each)
  tools/{optimize-models.mjs, fbx2glb.py, fetch-paintings.mjs, record-demo.mjs, make-video.mjs}
  tests/unit/*.test.ts, tests/e2e/*.spec.ts
  docs/v2fun-pipeline-notes.md  findings from the pipeline test
  mocap/ raw/                 (git-ignored)
  submission/                 cover + images, description.md, final video
```

### Shared types (`src/core/types.ts`) — every task uses these names

```ts
export type WorldId = 'vangogh' | 'hokusai' | 'seurat';
export type Vec3 = [number, number, number];
export interface CameraPose { position: Vec3; target: Vec3; fov: number }
export interface WalkBounds { center: [number, number]; radius: number; eyeHeight: number } // XZ disc
export interface HotspotDef {
  id: string; kind: 'note' | 'react'; title: string; body?: string;
  object: THREE.Object3D; onActivate?: () => void | Promise<void>;
}
export interface World {
  id: WorldId; scene: THREE.Scene; startPose: CameraPose; bounds: WalkBounds; hotspots: HotspotDef[];
  load(onProgress: (p: number) => void): Promise<void>;
  update(dt: number, t: number): void;
  passes(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): Pass[];
  dispose(): void;
}
export type AppState = 'gallery' | 'entering' | 'world' | 'exiting' | 'error';
export type AppEvent =
  | { type: 'click-painting'; world: WorldId } | { type: 'transition-done' }
  | { type: 'exit' } | { type: 'load-failed' } | { type: 'dismiss-error' };
export interface Quality { pixelRatio: number; postFx: 'full' | 'cheap' }
```

---

### Task 1: Project skeleton, controls math, CI-able tests

**Files:** Create `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `index.html`, `.gitignore`, `src/main.ts`, `src/core/types.ts`, `src/core/Controls.ts`, `src/core/Transition.ts`, `tests/unit/controls.test.ts`, `tests/unit/transition.test.ts`, `tests/e2e/boot.spec.ts`

**Interfaces:**
- Produces: `clampToBounds(p: {x:number; z:number}, b: WalkBounds): {x:number; z:number}`; `applyLook(yaw:number, pitch:number, dx:number, dy:number, sens:number): {yaw:number; pitch:number}` (pitch clamped to ±80° in radians); `class Controls { constructor(camera, dom); setBounds(b: WalkBounds|null); setPose(p: CameraPose); enabled: boolean; update(dt:number): void }` (drag-look with mouse, WASD/arrows at 2.5 m/s, eye height from bounds); `easeInOutCubic(t:number):number`; `lerpPose(a: CameraPose, b: CameraPose, t:number): CameraPose`; `framePose(center: Vec3, normal: Vec3, width:number, height:number, fov:number, aspect:number, margin=1.05): CameraPose` (distance = max of height-fit and width-fit for the aspect).

- [ ] **Step 1:** `git init`; `npm create vite@latest . -- --template vanilla-ts` (keep existing `docs/`); `npm i three`; `npm i -D @types/three vitest @playwright/test @gltf-transform/cli`; `npx playwright install chromium`. `vite.config.ts`: `base: '/through-the-frame/'`. `.gitignore` per File Structure. `playwright.config.ts`: webServer `npm run dev`, Chromium launch args `--use-gl=angle --use-angle=swiftshader`, viewport 1920×1080.
- [ ] **Step 2: Write failing tests** `tests/unit/controls.test.ts`:
  - `clampToBounds({x:10,z:0},{center:[0,0],radius:3,eyeHeight:1.6})` → `{x:3,z:0}`; inside point unchanged; works for off-centre `center:[5,5]`.
  - `applyLook(0,0,0,10000,0.002).pitch` → `≈ 80°` in rad (1.3963); yaw unbounded.
  `tests/unit/transition.test.ts`:
  - `easeInOutCubic(0)=0, (0.5)=0.5, (1)=1`.
  - `lerpPose(a,b,0)` deep-equals `a`; `t=1` equals `b`.
  - `framePose fits painting at 16:9 and 1366x768`: painting 2×1.6 at origin facing +z, fov 50: at aspect 16/9 the projected painting height ≤ viewport height and ≥ 90% of it; at aspect 1366/768 same; at aspect 1.0 (tall window) the painting **width** fits.
- [ ] **Step 3:** Run `npx vitest run` → FAIL (not defined).
- [ ] **Step 4:** Implement `Controls.ts` and `Transition.ts` exports above. `main.ts` creates renderer (antialias, sRGB, ACES tone mapping), resizes on window resize, renders an empty scene with a `#app-ready` attribute set on `<body>` after first frame.
- [ ] **Step 5:** e2e `tests/e2e/boot.spec.ts`: page loads, `body[data-app-ready]` appears < 10 s, no console errors. Run `npx vitest run && npx playwright test` → PASS.
- [ ] **Step 6:** Commit `feat: project skeleton, controls and framing math`.

### Task 2: Gallery room with the three paintings

**Files:** Create `tools/fetch-paintings.mjs`, `public/paintings/*.jpg`, `src/content/worlds.ts`, `src/gallery/Gallery.ts`, `src/ui/overlay.ts`, `src/ui/styles.css`, `tests/unit/content.test.ts`, `tests/e2e/gallery.spec.ts`

**Interfaces:**
- Consumes: `Controls`, `WalkBounds`.
- Produces: `url(p: string): string` in `src/core/assets.ts` (= `import.meta.env.BASE_URL` + `p` without leading `/`; Task 3 extends this file); `window.__ttf.debug` test hook object (dev/test builds only); `WORLD_INFO: Record<WorldId, { title:string; artist:string; year:string; museum:string; painting:string; aspect:number }>`; `class Gallery { scene; bounds: WalkBounds; paintingMeshes: Record<WorldId, THREE.Mesh>; framePoseFor(id: WorldId, aspect:number): CameraPose; update(dt,t): void }`.

- [ ] **Step 1:** `tools/fetch-paintings.mjs`: query the Wikimedia Commons API for each painting, **assert the file's license is public domain (PD-Art/PD-old)**, download the largest rendition ≤ 4000 px, resize to 2048 px long edge (via ffmpeg), save `public/paintings/{vangogh,hokusai,seurat}.jpg`. Targets: Van Gogh *Road with Cypress and Star* (1890, Kröller-Müller Museum); Hokusai *Under the Wave off Kanagawa* (c. 1830–32); Seurat *A Sunday on La Grande Jatte* (1884–86, Art Institute of Chicago). Record source URLs in `public/paintings/SOURCES.md`.
- [ ] **Step 2: Failing test** `tests/unit/content.test.ts`: every `WorldId` has non-empty title/artist/year/museum; `aspect` within 2% of the real image aspect (read jpg dimensions from disk).
- [ ] **Step 3:** Implement `content/worlds.ts`; `Gallery.ts`: dark room ~12×4×8 m, warm spotlights per painting, frames (simple bevelled box until V2Fun frames exist), placards (canvas-texture text: title, artist, year, museum), bench placeholder, walk bounds disc radius 3.5 m. `overlay.ts`: first-visit title card "Through the Frame — Click a painting to step inside · Drag to look · WASD to walk".
- [ ] **Step 4:** e2e `gallery.spec.ts`: three painting meshes exist (expose `window.__ttf.debug.paintings()` in dev/test only) and their textures loaded; screenshot `test-results/gallery.png` saved; canvas center pixel not pure black.
- [ ] **Step 5:** `npx vitest run && npx playwright test` → PASS. Commit `feat: gallery room with three paintings`.

### Task 3: State machine, transitions, hotspots, load-failure handling

**Files:** Create `src/core/state.ts`, `src/core/SceneManager.ts`, `src/core/Hotspots.ts`, `src/core/assets.ts` (extend), `src/worlds/stub/StubWorld.ts` (test-only), `tests/unit/state.test.ts`, `tests/e2e/transition.spec.ts`

**Interfaces:**
- Consumes: `Gallery`, `Controls`, `framePose`, `lerpPose`, `easeInOutCubic`, `World`.
- Produces: `nextState(s: AppState, e: AppEvent): AppState`; `class SceneManager { state: AppState; register(id: WorldId, factory: () => Promise<World>); enter(id: WorldId): Promise<void>; exit(): Promise<void>; }`; `loadGLB(path: string, onProgress?: (p:number)=>void): Promise<GLTF>` (meshopt decoder set); `class Hotspots { add(def: HotspotDef); clear(); pick(ndc: THREE.Vector2, camera): HotspotDef|null; showNote(def) }`.

- [ ] **Step 1: Failing tests** `state.test.ts`:
  - `gallery + click-painting → entering`; `entering + transition-done → world`; `world + exit → exiting`; `exiting + transition-done → gallery`; `entering + load-failed → error`; `error + dismiss-error → gallery`.
  - `ignores events during transitions`: `entering + click-painting → entering`; `entering + exit → entering`; `exiting + click-painting → exiting`.
- [ ] **Step 2:** `npx vitest run tests/unit/state.test.ts` → FAIL.
- [ ] **Step 3:** Implement `nextState`; `SceneManager.enter`: (1) tween camera to `gallery.framePoseFor(id, aspect)` over 1.6 s, (2) start world `load()` in parallel with a progress ring, (3) when both done, cross-dissolve (full-screen quad: painting texture → world render) over 1.2 s while camera is at `world.startPose`, (4) ease 2 m forward along view direction over 1.5 s, (5) enable Controls with `world.bounds`, set state `world`. `exit` reverses (dissolve back to painting, pull back to gallery pose). Esc and an on-screen "Back to gallery" button dispatch `exit`. Load failure → state `error`, card "Couldn't load this world" + "Back to gallery". Hotspots: click raycast on `world.hotspots`; `note` shows a museum-style card (title + body, close ×); `react` calls `onActivate`.
- [ ] **Step 4:** `StubWorld` (coloured room + one note hotspot) registered under all three ids for this task's e2e only.
- [ ] **Step 5:** e2e `transition.spec.ts`: click Van Gogh painting → `window.__ttf.state()` becomes `world` within 8 s; press Esc → back to `gallery`; double-click painting quickly → exactly one entry; `world load failure shows error and returns`: route `**/models/**` to 404 with a world factory that loads a GLB → error card visible → click Back → `gallery`; resize viewport to 1366×768 mid-world → canvas size matches viewport.
- [ ] **Step 6:** PASS → commit `feat: scene state machine, match-cut transition, hotspots`.

### Task 4: V2Fun pipeline test (one character end to end) + asset tooling

**Files:** Create `tools/optimize-models.mjs`, `tools/fbx2glb.py`, `src/core/Character.ts`, `docs/v2fun-pipeline-notes.md`, `public/models/vangogh/walker1.glb`, `public/models/manifest.json`, `tests/unit/manifest.test.ts`, `tests/unit/character.test.ts`

**Interfaces:**
- Produces: `optimize-models.mjs <rawDir> <outDir>`: for each `raw/<world>/<asset>.(glb|fbx)` → (FBX via `fbx2glb.py`) → `gltf-transform` `resize --width 2048` (characters 1024) + `meshopt` → `public/models/<world>/<asset>.glb`, then writes `manifest.json`: `{ [world]: { [asset]: { url: string; bytes: number; animations: string[] } } }`.
  `fbx2glb.py`: `blender -b -P tools/fbx2glb.py -- in.fbx out.glb` (import FBX, export GLB with animations, +Y up).
  `class Character { static load(path: string): Promise<Character>; root: THREE.Object3D; clips: string[]; play(name: string, opts?: { loop?: boolean; fade?: number }): void; react(name: string, then: string): Promise<void>; followPath(points: Vec3[], speed: number, loop: boolean): void; update(dt: number): void }`. Clip names are normalised to lowercase motion names: `walk`, `wave`, `row`, `brace`, `stroll`, `fish`, `skip`, `idle`.

- [ ] **Step 1 (operational, Claude in Chrome on the user's V2Fun workspace):** generate *walker1*: AI Image prompt "a 19th-century French peasant man with a spade on his shoulder, painted in the style of Vincent van Gogh's 1890 brushwork, full body, T-pose, arms straight out, plain light background" → Image→3D → Auto-rig → apply library **walk** and **wave** (and the user's clip #1/#2 if already in `mocap/`). Screenshot every step to `raw/process/vangogh-walker1-<step>.png`. Download exports to `raw/vangogh/`.
- [ ] **Step 2:** Write findings to `docs/v2fun-pipeline-notes.md`: actual credit cost per step; whether one rigged model can carry several motions or needs one export per motion (if separate, merge clips in Blender into one GLB inside `fbx2glb.py` with `--merge a.fbx b.fbx`); whether GLB export embeds animation; export formats offered; generation times. Update the per-world asset budget against the ≤ 2,000-credit cap.
- [ ] **Step 3: Failing tests** `manifest.test.ts`: manifest parses; every `url` exists under `public/`; total bytes ≤ 40 MB; `vangogh.walker1.animations` ⊇ `['walk','wave']`. `character.test.ts` (node, load GLB from disk via `GLTFLoader.parse` + meshopt): `Character.clips` includes `walk`; `play('walk')` sets an active action with loop repeat; `react('wave','walk')` resolves after the wave clip duration and leaves `walk` active.
- [ ] **Step 4:** Implement tools + `Character.ts`; run `node tools/optimize-models.mjs raw public/models`.
- [ ] **Step 5:** `npx vitest run` → PASS. Commit `feat: V2Fun pipeline tooling and Character` (no files from `raw/` or `mocap/`).

### Task 5: Bulk V2Fun asset generation (runs alongside Tasks 6–8)

**Files:** `raw/<world>/*` (ignored), `raw/process/*` (ignored), `public/models/<world>/*.glb`, `public/models/manifest.json`, `public/behind/*`

Asset list (names are the manifest keys the world tasks load):

| World | Objects (Image→3D) | Characters (Image→3D → rig → motion) |
|---|---|---|
| gallery | `bench`, `frame` | — |
| vangogh | `cypress`, `inn`, `cart`, `horse` | `walker1` (walk, wave), `walker2` (walk, wave) |
| hokusai | `boat` (oshiokuri-bune), `fuji` (optional, else code cone) | `rower1`, `rower2`, `rower3` (row, brace) |
| seurat | `tree1`, `tree2`, `dog`, `monkey`, `sailboat` | `parasol_lady` (stroll, wave), `tophat_man` (stroll, wave), `fisher` (fish, idle), `girl` (skip, wave) |

- [ ] **Step 1:** For each object: try a clean crop of the painting as the reference; if the result's silhouette is wrong, use a V2Fun AI Image prompt "<object>, in the style of <painter>, isolated, plain background". Characters: AI Image in the painter's style **in T-pose**, then rig, then apply the user's clip for that motion (spec §6 table: #1 walk, #2 wave, #3 row, #4 brace, #5 stroll, #6 fish, #7 skip); library motion if a clip is missing or captures badly. Stop and report if spend approaches 2,000 credits.
- [ ] **Step 2:** For one object and one character per world, keep the full step screenshots in `raw/process/`; produce `public/behind/<world>-<asset>-{source,model,rig,motion}.webp` (≤ 300 KB each) and, for characters with a user clip, a side-by-side excerpt `public/behind/<world>-<asset>-sbs.webm` (≤ 6 s, ≤ 2 MB, user clip left, render right).
- [ ] **Step 3:** `node tools/optimize-models.mjs raw public/models` → `npx vitest run tests/unit/manifest.test.ts` → PASS (extend the test's expected-asset list to the table above, marking `fuji` optional).
- [ ] **Step 4:** Commit `assets: V2Fun models for gallery and three worlds`.

### Task 6: World 1 — Van Gogh, *Road with Cypress and Star*

**Files:** Create `src/worlds/vangogh/VanGoghWorld.ts`, `src/worlds/vangogh/sky.glsl.ts`, `src/post/painterly.ts`, `tests/e2e/vangogh.spec.ts`

**Interfaces:**
- Consumes: `World`, `loadGLB`, `Character`, `HotspotDef`, manifest keys `vangogh.*`.
- Produces: `createVanGoghWorld(): World`; `createPainterlyPass(radius: number): ShaderPass` (anisotropic Kuwahara-style filter, reused by nothing else).

- [ ] **Step 1:** Implement the scene per spec §5.3: night palette (deep blue/green sky, yellow-white star with concentric halo right, crescent moon left), sky = large dome with `sky.glsl.ts` animated flow-field brush strokes; road receding to the inn; wheat field as instanced stroke cards swaying; low hills. Place `cypress` (centre-left, tall), `inn` (distance, emissive windows), `cart` + `horse` (on road, horse bobs via code), `walker1`/`walker2` following the road path with `walk`. `startPose` reproduces the painting's composition (camera low on the road, cypress dominating centre, star upper right). Bounds: disc radius 6 m on the road. Edge fade: fog toward a brush-stroke texture at the boundary.
- [ ] **Step 2:** Hotspots: `cypress` (note: Van Gogh wrote that cypresses were as beautiful in line and proportion as an Egyptian obelisk — paraphrased, attributed to his 1889 letter to his brother Theo), `star` (note: painted at Saint-Rémy in May 1890, among his last Provence works), `walker1`/`walker2` (react: `react('wave','walk')`). Verify facts from a reliable source before writing copy.
- [ ] **Step 3:** e2e `vangogh.spec.ts`: enter Van Gogh → state `world` → screenshot `test-results/vangogh-start.png`; click walker hotspot → active clip becomes `wave` then returns to `walk` (via `window.__ttf.debug`); hold W for 3 s → camera stays inside bounds; Esc → gallery.
- [ ] **Step 4:** Look at the start screenshot next to `public/paintings/vangogh.jpg`; adjust until the composition reads as the painting. PASS → commit `feat: Van Gogh world`.

### Task 7: World 2 — Hokusai, *Under the Wave off Kanagawa*

**Files:** Create `src/worlds/hokusai/HokusaiWorld.ts`, `src/worlds/hokusai/ocean.glsl.ts`, `src/worlds/hokusai/wave.ts`, `src/post/ukiyoe.ts`, `tests/e2e/hokusai.spec.ts`

**Interfaces:**
- Produces: `createHokusaiWorld(): World`; `createUkiyoePasses(): Pass[]` (outline from depth/normal edges + palette quantise to Prussian blue / indigo / cream + paper-grain overlay); `buildGreatWave(): { mesh: THREE.Mesh; update(t: number): void; crest(progress: number): void }`.

- [ ] **Step 1:** Ocean: animated stylised swell (`ocean.glsl.ts`), flat-shaded bands, cream foam caps. Great wave: procedurally deformed curling sheet rising on the left, foam "claws" as instanced finger-like cards along the lip, slow loop. Fuji small and snow-capped on the horizon, centred low. Beige sky. Viewer stands in `boat`; two more boats with `rower1..3` looping `row`. Bounds: disc radius 1.5 m (the deck). `startPose` matches the print (low, wave left framing Fuji).
- [ ] **Step 2:** Hotspots: `fuji` (note), `wave` (note: woodblock print from *Thirty-six Views of Mount Fuji*, c. 1830–32, Prussian blue pigment), rowers (react: `react('brace','row')`). Optional climax (cut item 2): after 45 s in-world, or clicking the wave, `crest(0→1)` over 4 s in slow motion, then auto-`exit`.
- [ ] **Step 3:** e2e `hokusai.spec.ts`: enter → `world`; screenshot; rower hotspot → `brace` then `row`; Esc → gallery.
- [ ] **Step 4:** Compare screenshot to the print; adjust. PASS → commit `feat: Hokusai world`.

### Task 8: World 3 — Seurat, *A Sunday on La Grande Jatte*

**Files:** Create `src/worlds/seurat/SeuratWorld.ts`, `src/post/pointillism.ts`, `tests/e2e/seurat.spec.ts`

**Interfaces:**
- Produces: `createSeuratWorld(): World`; `createPointillismPass(dotSize: number): ShaderPass` (hex-grid dot sampling with complementary-colour jitter; `dotSize` in CSS px, default 5).

- [ ] **Step 1:** Sunny riverbank: grass with long tree shadows, the Seine on the left with `sailboat`s, `tree1`/`tree2` instances. Characters: `parasol_lady` + `tophat_man` strolling a loop with `stroll` (with `monkey` beside, bobbing), `fisher` at the bank with `fish`, `girl` with `skip` on a path; `dog` sniffing (code motion). 3–5 animated characters (cut item 1). `startPose` matches the painting (the couple large on the right, river left). Bounds: disc radius 8 m.
- [ ] **Step 2:** Hotspots: pointillism note (Seurat spent about two years on it; tiny dots of colour mixed by the eye), each character (react: `react('wave', <their loop>)`; fisher → `react('wave','fish')`).
- [ ] **Step 3:** e2e `seurat.spec.ts`: enter → `world`; screenshot; one character hotspot reacts; Esc → gallery.
- [ ] **Step 4:** Compare to the painting; adjust. PASS → commit `feat: Seurat world`.

### Task 9: Behind the Frame, quality, polish, deploy

**Files:** Create `src/gallery/BehindTheFrame.ts`, `src/core/quality.ts`, `tests/unit/quality.test.ts`, `tests/e2e/nowebgl.spec.ts`; modify `src/main.ts`, `src/gallery/Gallery.ts` (V2Fun `bench`/`frame`), `index.html` (title, meta, OG image)

**Interfaces:**
- Produces: `detectWebGL(): boolean`; `pickQuality(hints: { deviceMemory?: number; hardwareConcurrency?: number; maxTextureSize: number; devicePixelRatio: number }): Quality`; `openBehindTheFrame(world?: WorldId): void`.

- [ ] **Step 1: Failing tests** `quality.test.ts`: `pickQuality({deviceMemory:4,hardwareConcurrency:4,maxTextureSize:8192,devicePixelRatio:2})` → `{pixelRatio:1, postFx:'cheap'}`; `{8,8,16384,2}` → `{pixelRatio:1.5, postFx:'full'}`; pixelRatio never exceeds `min(devicePixelRatio, 1.5)`.
- [ ] **Step 2:** Implement `quality.ts`; a small Quality toggle (High/Low) in the corner; no-WebGL path renders an HTML card: "Through the Frame needs WebGL. Watch the demo video instead." with the video link (placeholder `#` until Task 10).
- [ ] **Step 3:** `BehindTheFrame.ts`: gallery placard + button "Behind the Frame" opens a panel, one tab per world: the chain source image → model → rig → motion as the `public/behind/*.webp` stills, plus the side-by-side `*-sbs.webm` (your move → the character's move), caption "Made with V2Fun AI 3D modeling and AI motion capture". In-world: small "Behind the Frame" button opens that world's tab.
- [ ] **Step 4:** e2e `nowebgl.spec.ts`: launch with `--disable-webgl --disable-3d-apis` → card text visible. Run full suite → PASS.
- [ ] **Step 5:** Perf pass: `npm run build`; assert `dist/` gallery critical path ≤ 8 MB and total ≤ 40 MB (add `tools/check-size.mjs`, fail if over); Lighthouse-free sanity: Playwright measures time to `data-app-ready` on `vite preview` < 10 s with network throttled to 10 Mbps.
- [ ] **Step 6:** Deploy: `gh repo create through-the-frame --public --source . --push`; GitHub Pages from a `gh-pages` branch via `npx gh-pages -d dist` (or Actions workflow `deploy.yml`). Run the e2e smoke against the live URL (`BASE_URL=https://<user>.github.io/through-the-frame/ npx playwright test boot gallery transition`). Commit `feat: Behind the Frame, quality toggle, deploy`.

### Task 10: Demo video and submission pack

**Files:** Create `src/demo/timeline.ts`, `tools/record-demo.mjs`, `tools/make-video.mjs`, `submission/description.md`, `submission/cover.jpg`, `submission/0{2..6}-*.jpg`, `submission/through-the-frame-demo.mp4`, `submission/captions.ass`

**Interfaces:**
- Produces: `?demo=1` mode: disables input, exposes `window.__ttf.demo.renderFrame(i: number): Promise<void>` that advances a fixed 1/30 s step along `timeline.ts` (segments: gallery establish → Van Gogh fly-in + walk + walker wave → exit → Hokusai fly-in + rower brace + crest → Seurat fly-in + pointillism + reactions → Behind the Frame panel → gallery pull-back); `record-demo.mjs`: Playwright headed Chromium 1920×1080, loops frames → PNG sequence in `submission/video-frames/`; `make-video.mjs`: ffmpeg → H.264 1080p30, burns `captions.ass`, inserts the side-by-side clips, fades, optional CC0 music.

- [ ] **Step 1:** Write `timeline.ts` keyframes so the full run is **2:00–2:45**. Open with the hook (painting dissolving into the Van Gogh world, ≤ 10 s). Captions (short): what you're seeing, "Every object and character made with V2Fun", "My own movement → V2Fun motion capture", close: "Today a browser. Next: VR museum rooms."
- [ ] **Step 2:** Record and encode. Verify with `ffprobe`: 1920×1080, 16:9, duration 120–180 s, H.264, file plays in Chrome.
- [ ] **Step 3:** Images: render `cover.jpg` (the match-cut mid-dissolve frame) + one hero frame per world + two V2Fun process screenshots from `raw/process/` (each ≤ 10 MB, 1920×1080 JPG). Six total, cover first.
- [ ] **Step 4:** `description.md`: ≤ 500 chars (check with `node -e`), names what was made with V2Fun and where (all objects and characters; characters animated with the creator's own motion-capture clips), plus the live link. Also a longer README for the repo.
- [ ] **Step 5:** Hand the user: the MP4 (to upload unlisted on YouTube or Drive and paste the link), the six images, the description, the live URL, title/category/features — and the reminder that they tick the agreement and press Submit before **Dec 12, 5:00 AM ET**. Update the no-WebGL card's video link once the user gives the URL; redeploy.
- [ ] **Step 6:** Commit `docs: demo video tooling and submission pack` (MP4 and frames not committed).
