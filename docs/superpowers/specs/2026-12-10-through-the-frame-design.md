# Through the Frame — Design

*V2Fun 2026 AI 3D Hackathon ("One Room, Infinite Worlds") entry. Written 2026-12-10.*
*Working title "Through the Frame" is Claude's call; the user may rename it.*
*Status: **approved by the user 2026-12-10** (approach C, "mix" interaction, paintings Van Gogh / Hokusai / Seurat, user's footage may be shown).*

## 1. Intent and why

The user is entering the V2Fun "One Room, Infinite Worlds" hackathon (Global Online Track, solo, already approved, credits claimed). The goal is to **win**: 1st place ($1,500) and/or **Best Use of V2Fun** ($750).

The idea (the user's): **an interactive art gallery room where each painting is a door.** You stand in a gallery, click a painting, and fly through the frame into a 3D world built from that painting. Three demos. The commercial vision is a VR museum product; this entry is the browser prototype of it.

It fits the theme literally ("a room can... open a door to another universe") and serves two inspiration directions at once: *Explorable 3D Spaces* and *Animation & Digital Storytelling*.

### How it's judged (drives priorities)

| Criterion | Pts | What we do about it |
|---|---|---|
| Innovation & creativity | 35 | The "painting on the wall becomes the world" match-cut moment; each world rendered in its painter's style, not generic 3D |
| Practical value & potential | 25 | Museum/education use case; art-history notes inside each world; VR roadmap in the pitch |
| Use of V2Fun | 20 | Every object and character comes from V2Fun; characters use the full chain AI Image → 3D → Auto-rig → Motion capture of the user's own movement; an in-app "Behind the Frame" panel shows that chain |
| Project completion | 20 | Three finished, polished worlds beat five rough ones; a link that loads fast and never breaks |

## 2. Hard facts and constraints

- **Deadline:** submissions close **Dec 12, 2026, 5:00 AM ET (10:00 UTC)**. Internal target: submission pack ready by **Dec 11, 8:00 PM ET** to leave buffer. Entry can be edited until the deadline.
- **Submission form fields:** title; category (we pick **Interactive experiences**); V2Fun features used (**both** AI 3D modeling and AI motion capture); description **20–500 characters**; **demo video link** (recommended 2–3 min, 1080p, 16:9); **1–6 images** (JPG/PNG/WebP ≤10 MB, first = cover); project link (optional — we provide the live site); participant-agreement checkbox.
- **Rule:** must use V2Fun AI 3D modeling or AI motion capture for a key part. Other tools/engines allowed.
- **V2Fun capabilities (from its public pages + workspace):**
  - Image → 3D: one reference image (jpg/png/webp, 64–4096 px, ≤20 MB) → textured model, "est. 2 min", roughly 20–40 credits incl. texturing. Exports FBX/GLB/OBJ.
  - Motion capture: **MP4, 5–30 s, one person, full body in frame**, steady camera, even light. Captured motion can be applied to any rigged custom model.
  - Auto-rig: humanoid characters, needs a **T-pose**. Quadrupeds not supported.
  - Built-in motion library (walk, wave, dances) as fallback.
  - Whether a GLB export embeds the animation is **unconfirmed** — see Risks.
- **Credits:** account has ~6,285. Budget for this project: **≤2,000 credits.**
- **Local tools available:** Node 22, npm, git, ffmpeg 9.1, Python 3.13, Blender 5.2 (for FBX→GLB conversion / retarget fixes if needed), `gh` CLI logged in to GitHub.
- **Copyright:** all three paintings are public domain (artists died 1890, 1849, 1891). Source scans from Wikimedia Commons public-domain files. Any music must be license-clear (CC0/public domain recording) or omitted.
- **Platform target:** desktop Chrome/Edge on an ordinary laptop. Mobile is not a target.

## 3. Goals, non-goals, anti-goals

**Goals**
1. A browser 3D **gallery room** with three framed paintings.
2. Click a painting → **cinematic fly-in** → you're inside that painting's world, starting from a viewpoint that matches the painting's composition (the match cut).
3. Inside a world (**"mix" mode**, chosen by the user): look around (mouse drag), walk inside a small bounded area (WASD/arrows), edges dissolve into the painter's brushwork. A few **clickable hotspots**: art-history notes and characters that react (wave, look up).
4. **Exit** button / Esc → fly back out through the frame into the gallery.
5. Each world rendered **in its painter's style** (Section 5).
6. All objects and characters made with **V2Fun**; process screenshots captured for the submission.
7. A **public link** that loads the gallery in under ~10 s on a normal connection.
8. A **2–3 min 1080p demo video** and the complete submission pack.

**Non-goals**
- Building VR/WebXR (it's in the pitch as the roadmap, not in the build).
- Mobile/touch support, multiplayer, user accounts, any backend.
- Calling the V2Fun API live from the app.
- Voice narration (on-screen captions instead).

**Anti-goals** (failure even if it "works")
- Worlds that read as generic 3D scenes rather than *that* painting.
- A link that breaks, shows a blank screen, or takes >15 s before anything appears.
- V2Fun looking like a minor ingredient.
- Any asset with unclear rights.

## 4. Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | **Flat layers**: cut each painting into depth layers with parallax, a few V2Fun figures in front | Faithful from the front; breaks the moment you turn or walk; light V2Fun use | Rejected — contradicts the "mix" interaction |
| B | **All V2Fun**: every element (sky, ground, wave, trees, people) as V2Fun models | Maximum V2Fun use; but V2Fun is poor at skies, water and terrain — a modeled wave looks stiff | Rejected |
| C | **Split the work**: environments (sky, ground, water, wave, style filters) written in code in the painter's style; **all objects and characters from V2Fun**, characters via AI Image → 3D → Rig → Motion capture | Each tool does what it's good at; walkable; strongest V2Fun story; more shader craft (Claude's job) | **Chosen by the user** |

## 5. The experience

### 5.1 Gallery room
- A quiet, dark gallery: warm spotlights on three framed paintings, a bench, wall placards (title, artist, year, museum).
- First-visit overlay: title + "Click a painting to step inside." Mouse drag to look, WASD to walk.
- A "Behind the Frame" placard/button in the gallery opens a panel showing the V2Fun chain for each world (source image → 3D model → rigged → motion), using real screenshots/renders from the build. This doubles as evidence for "Use of V2Fun".
- Gallery props (bench, frames) may also be V2Fun models.

### 5.2 Transition (the signature moment)
Click painting → camera glides to face it squarely → painting fills the screen → the flat painting dissolves into the live 3D world rendered from a camera placed to match the painting's composition → camera eases a few metres "into" the scene and hands control to the user. Exit reverses it. This moment must be smooth; it's the hero shot of the video.

### 5.3 World 1 — Van Gogh, *Road with Cypress and Star* (1890)
- **Scene:** night country road; tall flame-shaped cypress at centre; crescent moon (left) and bright star with halo (right); two walkers on the road; a horse-drawn cart; a small inn with lit windows; wheat field; low hills.
- **Code:** animated swirling brush-stroke sky (flow-field strokes), brush-textured ground and wheat, a painterly post-filter.
- **V2Fun:** cypress, inn, cart, horse (static or simple code bob — not rigged), **two walkers** (AI image in Van Gogh style, T-pose → 3D → rig → user's walk capture).
- **Hotspots:** cypress (note about Van Gogh and cypresses), star/moon (note), walkers (stop and wave).

### 5.4 World 2 — Hokusai, *Under the Wave off Kanagawa* (c. 1831)
- **Scene:** you stand in one of the long boats; the great wave rises with claw-like foam; Mount Fuji small on the horizon; the other boats with crouched rowers.
- **Code:** stylised animated ocean + the great wave as a procedurally deformed mesh, flat ukiyo-e colours (Prussian blue palette), outline post-effect, paper-grain overlay, foam "claws".
- **V2Fun:** boats, **rowers** (AI image in woodblock style, T-pose → 3D → rig → user's rowing capture), Fuji (code or V2Fun).
- **Movement:** walking is limited to the boat deck.
- **Hotspots:** Fuji (note), rowers (look up / brace), wave (note). Optional climax: the wave crests in slow motion and the scene washes back to the gallery.

### 5.5 World 3 — Seurat, *A Sunday on La Grande Jatte* (1884–86)
- **Scene:** sunny riverbank park, trees and long shadows, the Seine with sailboats; people strolling, sitting, fishing; a dog.
- **Code:** grass, river, light; **pointillist dot post-filter** over the whole scene.
- **V2Fun:** trees (or instanced code trees), the parasol lady, the top-hat man, the woman fishing, the girl in white (all AI image in Seurat style, T-pose → 3D → rig → user's captures); dog and monkey as static V2Fun models with simple code motion (not rigged).
- Not every figure from the painting — 3–5 animated characters is enough.
- **Hotspots:** pointillism note, characters react.

## 6. V2Fun asset pipeline

- **Objects:** for each object, a clean reference image (a crop of the painting if it works, otherwise a V2Fun AI Image prompt "in the style of [painter], plain background") → V2Fun Image→3D → export GLB.
- **Characters:** V2Fun AI Image of the figure in the painter's style **in a T-pose** → Image→3D → Auto-rig → apply motion (user's captured clip, or library motion as fallback) → export animated model.
- **How it gets run:** Claude drives the user's logged-in V2Fun workspace in Chrome (Claude in Chrome), with the user's go-ahead to spend credits. Anything that browser automation can't do reliably (e.g. file uploads that the site blocks) falls back to the user doing that click with Claude's step-by-step instructions.
- **Evidence:** screenshot every step of the chain for at least one character and one object per world; these feed the submission images and the "Behind the Frame" panel.
- **Optimisation:** all GLBs compressed (meshopt/Draco, texture resize to ≤1024–2048 px) with gltf-transform; each world lazy-loads only when entered. Target total download ≤ ~40 MB, gallery itself ≤ ~8 MB.

### Motion-capture clips the user films (phone, 5–30 s each, one person, full body visible, steady camera on a surface, good light, plain background if possible)

| # | Clip | Used for |
|---|---|---|
| 1 | Walk slowly and naturally across the room (side view), ~10–15 s | Van Gogh walkers |
| 2 | Stand, then wave hello, ~5–8 s | Hotspot reactions (all worlds) |
| 3 | Kneel or sit on the floor and pull an imaginary oar, repeated, ~10 s | Hokusai rowers |
| 4 | Crouch and look up in fear, bracing, ~5–8 s | Hokusai rowers' reaction |
| 5 | Stroll slowly holding an imaginary parasol up with one hand, ~10 s | Seurat parasol lady |
| 6 | Stand holding an imaginary fishing rod, small cast, ~10 s | Seurat fishing woman |
| 7 | Skip or run lightly across the room, ~8 s | Seurat girl |

If a capture fails or isn't ready in time, use the V2Fun library motion and move on.

**Raw clips stay private:** `mocap/` is git-ignored and never pushed to the public repo.

**User decision (2026-12-10): the user's footage MAY appear publicly** — side-by-side "your clip → V2Fun character" in the demo video and in the "Behind the Frame" panel (short, compressed excerpts only, not the raw files). Film against a tidy, plain background.

**First V2Fun test (before bulk generation):** one character end to end — confirm (a) a rigged model can carry several motions (e.g. walk + wave) or needs one export per motion, (b) actual credit cost of rig + motion capture, (c) whether GLB export embeds animation. Adjust the budget and pipeline from the result.

## 7. Technical shape (Claude's calls)

- **Stack:** Vite + three.js (TypeScript), GLTFLoader with meshopt/Draco, custom ShaderMaterials, EffectComposer post-processing. No backend; static build.
- **Structure:** a small scene manager with four scenes (gallery + three worlds) sharing one renderer; each world module owns its environment, assets, hotspots, starting camera (the match-cut viewpoint) and walk bounds.
- **Controls:** mouse-drag look + WASD/arrows walk, clamped to a per-world area; click raycast for paintings and hotspots; Esc/Exit button.
- **Hosting:** GitHub Pages via the user's logged-in `gh` (a new public repo). Fallback: Netlify drop.
- **Painting images:** public-domain scans downloaded from Wikimedia Commons, resized for the frames.

## 8. Demo video and submission pack (Claude prepares; the user uploads and submits)

- **Video:** 2–3 min, 1080p, 16:9. Recorded from the live site with automated browser capture + ffmpeg. Structure: hook (painting becomes world, ~10 s) → gallery → world 1 → world 2 → world 3 → "Behind the Frame" (the V2Fun chain, using the process screenshots) → close with the VR-museum vision. On-screen captions, no voice. Music only if license-clear, else ambient silence/sound.
- **Images (6):** cover (gallery or a match-cut frame), one shot per world, two V2Fun process screenshots.
- **Description (≤500 chars):** drafted by Claude, states what was made with V2Fun and where.
- **Title / category / features:** "Through the Frame" (pending user) / Interactive experiences / AI 3D modeling + AI motion capture.

## 9. Who does what

**User**
1. Film the 7 motion clips (Section 6) and drop them in `V:\v2fun\mocap\`.
2. OK Claude to spend up to ~2,000 V2Fun credits generating assets in their account.
3. OK creating a public GitHub repo + GitHub Pages for hosting.
4. Upload the final video (YouTube unlisted or similar) and paste the link; tick the agreement and press Submit (Claude fills nothing on the form without the user's say-so).

**Claude:** everything else — code, shaders, asset generation runs, optimisation, deployment, video, screenshots, description.

## 10. Schedule and cut list

| Window | Work |
|---|---|
| Dec 10 (now → night) | Scaffold; gallery room; transition; Van Gogh environment. Start V2Fun asset generation in parallel. User films clips. |
| Dec 11 morning | Hokusai and Seurat environments; integrate V2Fun objects; mocap → characters. |
| Dec 11 afternoon | Hotspots, "Behind the Frame", polish, performance, deploy. |
| Dec 11 evening | Record video, screenshots, description → submission pack to user by ~8 PM ET. |
| Dec 12 before 5 AM ET | User submits (edits allowed until deadline). |

**If behind, cut in this order:** (1) fewer Seurat characters; (2) Hokusai climax; (3) walking (keep look-around only); (4) character-reaction hotspots (keep info notes). Never cut: the gallery, the match-cut transition, three worlds, visible V2Fun use.

## 11. Risks

- **Image→3D on painted crops gives messy geometry** → switch to V2Fun AI Image prompts in the painter's style on a plain background.
- **Animated GLB export unconfirmed** → export FBX and convert with Blender 5.2 headless (or V2Fun's own converter).
- **Browser automation of the V2Fun site is slow or blocked** → user performs specific clicks from Claude's instructions; generation runs in parallel with coding.
- **Mocap quality from home video** → library motions as fallback.
- **Performance on judges' laptops** → compressed assets, lazy loading, capped pixel ratio, a quality toggle.

## 12. Left to the builder

Exact shader techniques; scene layouts beyond what's described; hotspot copy (factually accurate, short); UI styling of overlays (quiet, museum-like); file/module layout; which objects are V2Fun vs. code where the doc doesn't say; music choice within the licensing rule.
