# V2Fun pipeline notes (measured 2026-12-10)

How every model in *Through the Frame* is made. Scripts: `tools/v2fun.mjs` (API client and per-asset pipeline), `tools/joints.mjs` (rig joints), `tools/optimize-models.mjs` (web GLBs + manifest), `tools/assets.mjs` (every prompt).

## The chain

| Step | V2Fun | Endpoint (API) | Typical time |
|---|---|---|---|
| 1. Concept image in the painter's style | AI Image (GPT-Image-2.6 Sunburst); characters prompted in a **T-pose** | `POST /images/generations` | 30 s – 5 min (queue) |
| 2. Image → textured 3D model | AI 3D Model **Pro** + texturing (≈ 490k triangles, 3072² texture) | `POST /3d_models/meshes` `with_texture: true` | 2 – 4 min |
| 3. Auto-rig (characters) | AI Auto-Rigging: 14 joints → 41-bone humanoid skeleton with skin weights | `POST /motions/riggings` | ≈ 90 s |
| 4. Motion | AI Motion Capture of the user's own clips (`POST /videos/motion_detections` → BVH), or the V2Fun motion library (`POST /motions/retrievals`, text search) | — | 15 – 30 s |
| 5. Retarget motion onto the rig | AI Animation | `POST /motions/animations` → GLB with the clip embedded | ≈ 25 s |

Every API task is cached in `raw/v2fun-tasks.json` (its id is recorded the moment it is created), so re-running never pays twice.

## Findings

- **Workspace vs API.** The web workspace (used for the first character, screenshots in `raw/process/`) costs 0 credits per image/3D generation but is one-at-a-time by hand. The API runs 6–8 assets in parallel and is what built the bulk of the scene.
- **Credits (API).** Image + textured 3D model: **41 credits** per asset. Retargeting a motion: 5 credits. 20 assets + 9 characters × 2 motions fit comfortably inside the 2,000-credit cap.
- **Rate limit.** Status polling faster than ≈ 1 request/second returns HTTP 429; the client paces all requests through one gate (1.3 s) and polls every 8 s.
- **Image queue.** Some image tasks fail server-side (`292000 Task execution failed, please retry later`) under load; a re-run retries them.
- **Rig joints.** The API wants `joints` as 14 named 3-D points (`head, shoulder_L/R, elbow_L/R, wrist_L/R, pelvis, hip_L/R, knee_L/R, ankle_L/R`). The convention, read from the workspace's own rig request: model centred on its bounding box, largest extent scaled to −1…1, +Y up, character facing +Z, `_L` = the character's own left (+X). The workspace finds them with a 2-D pose model on front/side renders; we compute them from the T-posed mesh (`tools/joints.mjs`; check image with `tools/joints-preview.mjs`).
- **Skeleton.** Rigged output uses Mixamo-style bone names (`Hips, Spine…Spine2, Neck, Head, Left/RightShoulder, Arm, ForeArm, Hand + fingers, Left/RightUpLeg, Leg, Foot`), real-world scale (the walker is 1.79 m tall).
- **One motion per export.** Each `motions/animations` call returns the full rigged model with one clip (`Armature`). `optimize-models.mjs` merges the clips onto one copy of the mesh by bone name, names them after the motion, and pins the hips' horizontal drift so code moves the character (`Character.followPath`).
- **GLB embeds animation** — no FBX/Blender step needed (the planned `fbx2glb.py` was dropped).
- **Size.** Raw V2Fun models are 15–35 MB. After weld → simplify (30k triangles per character, 40–60k per prop) → WebP textures (1024², 2048² for large props) → meshopt compression: **0.3 – 0.8 MB** each.
- **Motion library.** Text search over a HumanML3D-style library returns six candidates per query (e.g. "a man walks forward slowly and calmly"); we use the first.
