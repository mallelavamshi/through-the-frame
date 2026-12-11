# Submission pack: Through the Frame

Everything the hackathon form asks for. The video and the stills are made from the app itself (`npm run dev`, then the tools below), so they can be rebuilt at any time.

| File | What it is |
|---|---|
| `through-the-frame-demo.mp4` | The demo: 1920×1080, 30 fps, H.264 + AAC, 2 min 14 s, about 370 MB, with each world's sound (−16 LUFS) |
| `01-cover.jpg` | The jump: the Van Gogh dissolving as you fall into it |
| `02-vangogh.jpg` | On the cypress road, the wayfarers and the inn ahead |
| `03-hokusai.jpg` | In the boat under the great wave |
| `04-seurat.jpg` | On La Grande Jatte among its people |
| `05-v2fun-pipeline.jpg` | One V2Fun character from AI image to 3D model, rig and motion |
| `06-v2fun-workspace.jpg` | The V2Fun workspace with the project's models |
| `description.md` | The 500-character description |

**Live:** https://mallelavamshi.github.io/through-the-frame/  
**Code:** https://github.com/mallelavamshi/through-the-frame

## To submit (you do these)

1. Upload `through-the-frame-demo.mp4` to YouTube as **Unlisted** (or to Google Drive, shared as "anyone with the link").
2. Fill in the form: project name *Through the Frame*, the description from `description.md`, the live link, the code link, the video link, and the images `01`–`06`.
3. Tick the participant agreement and press **Submit** before **Dec 12, 2026, 5:00 AM ET**.
4. Send me the video link: the page shown to browsers without WebGL links to it, and I'll redeploy.

## Rebuilding

```bash
npm run dev                          # keep it running
node tools/record-demo.mjs           # frames → submission/video-silent.mp4 + demo-sound.json
node tools/make-video.mjs            # mixes the world sounds → through-the-frame-demo.mp4
node tools/record-demo.mjs --preview # one still a second, to check the timing quickly
node tools/make-stills.mjs           # 05 and 06
node tools/seurat-palette.mjs        # how close the Seurat world's colour is to the painting
```

The demo is scripted in `src/demo/timeline.ts` and stepped frame by frame (`?demo=1`), so every run is identical.
