# V2Fun Museum

**A 3D museum where every painting is a door.** Click a painting and the camera flies into it. You land inside the world it shows, free to look around, walk a little, and click what you find.

**Live:** https://mallelavamshi.github.io/v2fun-museum/ (desktop browser with WebGL)

Best with sound on: every painting has its own soundscape. The opening imagines you putting on a VR headset; what follows is a simulated headset view in an ordinary desktop browser, so no headset is needed.

Entry for the V2Fun 2026 AI 3D Hackathon, *One Room, Infinite Worlds*.

## The three worlds

| Painting | Inside it |
|---|---|
| Vincent van Gogh, *Road with Cypress and Star* (1890) | A swirling night of brush strokes over a road through tall yellow canes. Two late wayfarers walk past a cart, a white horse and an old inn with lit windows. |
| Katsushika Hokusai, *Under the Wave off Kanagawa* (c. 1830–32) | You crouch in a long boat behind hunched rowers as the great wave rises, its foam reaching like claws. Fuji sits small under the curl. |
| Georges Seurat, *A Sunday on La Grande Jatte — 1884* (1884–86) | A sunlit island lawn in dots of pure colour. A couple strolls with a monkey on a leash, a girl skips, and an angler fishes the Seine. |

Each world has notes on the painting (facts checked against the Met, the Art Institute of Chicago and Van Gogh's letters) and characters that react when you click them.

## Made with V2Fun

Every object and character inside the paintings (27 models, 17 of them animated) came from V2Fun, as did the museum's props and your avatar: 33 models, 19 animated in all. Each went through the same steps:

1. **AI Image**: prompted in each painter's style (characters in a T-pose)
2. **Image → 3D**: the image becomes a textured mesh
3. **Auto-rig**: a 41-bone skeleton
4. **Motion**: walking, rowing, bracing, strolling, fishing, skipping, waving

The environments around them (skies, sea, ground, light) are code shaders written in each painter's manner: Van Gogh's strokes, a woodblock print's flat inks and carved lines, and Seurat's dots. Inside the app, the **Behind the Frame** button shows the chain for one object and one character per world.

## Controls

Drag to look · W A S D to walk · click glowing markers · Esc to return to the gallery. **Quality** in the corner switches to lighter rendering for slower computers.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173/v2fun-museum/
npm test           # unit tests
npm run e2e        # browser tests (Playwright)
npm run build      # production build + size budget check
```

Built with three.js, TypeScript and Vite.

## Credits

Painting images: Wikimedia Commons, public domain (see `public/paintings/SOURCES.md`). 3D models and motion: V2Fun.
