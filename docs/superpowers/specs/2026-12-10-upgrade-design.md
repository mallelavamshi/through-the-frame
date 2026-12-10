# Through the Frame — upgrade design (2026-12-10 evening)

Approved in conversation on 2026-12-10. The user found the first build "crude and unfinished" and asked for an impressive, immersive experience without compromises. The base design (`2026-12-10-through-the-frame-design.md`) still holds except where this file changes it.

## What the visitor gets

1. **Museum arrival.** The page opens on a grand museum front: steps, columns, banners of the three paintings, V2Fun statues, lamps, urns and a visitor or two. A drone shot then glides up the steps, through opening doors and a short lobby into the gallery, and hands over the controls. A click or key skips it. `?intro=0` disables it for tests.
2. **A brighter gallery.** Warm, light walls, a skylight glow and a light oak floor, with the paintings still spot-lit. Above each painting, big legible lettering gives the title, then the artist and year.
3. **The jump.** Clicking a painting dives the camera into the canvas. The painting's own pixels stream past as a radial warp tunnel, ending in a white flash. The visitor then drops out of the sky into the world in first person and hits the ground (shake, dust). The camera pulls back to the visitor's avatar rising from a landing crouch. Exiting reverses it: a warp tunnel back out, then the gallery. The effect is original, not a copy of any film.
4. **The visitor's avatar in third person** (user's choice). Inside a world the camera follows the avatar from behind. WASD and the arrow keys walk it relative to the camera, and it turns to face where it walks. Dragging orbits the camera (pitch limited). It walks while moving, idles otherwise, and lands on arrival. The avatar stays inside the world's walk disc.
   - Until the user's photo and clips arrive, the avatar is a V2Fun stand-in (`avatar.standin`: a modern young man, library motions).
   - When they arrive, `avatar.user` is built from `mocap/avatar.jpg` plus the user's clips and replaces the stand-in automatically through the manifest.
5. **Seurat fully alive.** About 30–40 figures sit, recline, stand, stroll, fish, skip and play music where they are in the painting. Ten V2Fun characters plus the existing four are reused with different clips, scales and code-made parasols. The couple, the monkey, the dogs and the boats stay.
6. **Van Gogh and Hokusai polish.** Each world is compared with its painting from the landing view, and the biggest gaps are fixed: density, atmosphere, ground detail, light. The work is time-boxed.

7. **Sound for every place** (user, 2026-12-10). ElevenLabs sound effects, generated once and shipped as small audio files.
   - **Museum front:** a plaza ambience, and the doors creaking open.
   - **Gallery:** a quiet room tone.
   - **Jump:** a warp whoosh in, a landing thud.
   - **Van Gogh:** a night countryside bed (crickets, wind in the wheat), footsteps on the dirt road while the avatar walks, and a horse snorting and clopping now and then, quietly.
   - **Hokusai:** a stormy sea with rolling, crashing waves and wind, boat creaks, and a big crash when the wave hotspot fires.
   - **Seurat:** a Sunday park ambience (people murmuring in the distance, wind in the trees, birds) and footsteps on grass.
   - Audio starts on the first click (browser rule) and crossfades between places. A sound toggle sits in the corner. Sound must never block the app: if a file fails, the world plays silent.
   - The user asked for ElevenLabs specifically. Its sound effects replace "music only if CC0" for ambience; there is still no voice or narration.

Water, sky, ground and foliage stay three.js shaders (the user confirmed this: "where V2Fun can't fulfil our imagination"). The polish pass raises the Hokusai sea and the Seurat river.

## Constraints (unchanged unless noted)

- V2Fun credit cap 2,000 total (992 spent before this upgrade, about 700 planned here).
- Desktop only. No voice. Music only if CC0.
- The user's footage may appear side by side. Raw clips are never pushed (`mocap/` is git-ignored).
- Performance target is still the Intel UHD laptop, in full quality (frame time ≤ 16.7 ms). For the crowd that means no shadows from far figures and reduced animation rate at distance.
- Submission deadline Dec 12, 2026, 5:00 AM ET. The video and submission pack (old plan, Task 10) follow this upgrade.

## Approaches considered

- **Museum.** (a) A code-built facade with V2Fun props, or (b) a single V2Fun-generated building. Chose (a): the drone must fly through real doors into the gallery, which a closed generated mesh can't give. V2Fun supplies the statues, lamps, urns and visitors.
- **Jump.** (a) A full-screen warp shader sampling the painting, or (b) a 3D tunnel of geometry. Chose (a): it is one pass, cheap on the target GPU, and uses the painting's real colours and strokes.
- **Avatar camera.** The user chose third-person follow over returning to first person after landing.
- **Crowd.** (a) A unique V2Fun model for every figure (about 48 × 51 credits, over budget), or (b) about 14 models reused with varied clips, scales and props. Chose (b).

## Left to the builder

Exact camera timings, facade proportions, crowd positions and props, and the warp shader's look, all judged by eye against the paintings and the target GPU.
