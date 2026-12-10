// Quick summary of GLBs: triangles, skins, joints, clips, textures.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const r = (await io.read(f)).getRoot();
  const tris = r.listMeshes().flatMap((m) => m.listPrimitives()).reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
  const skinned = r.listNodes().filter((n) => n.getMesh() && n.getSkin()).length;
  console.log(f, { tris: Math.round(tris), meshes: r.listMeshes().length, skins: r.listSkins().length, skinnedNodes: skinned, joints: r.listSkins()[0]?.listJoints().length ?? 0,
    clips: r.listAnimations().map((a) => `${a.getName()}(${a.listChannels().length}ch, ${Math.max(...a.listSamplers().map((s) => s.getInput().getMax([])[0] ?? 0)).toFixed(2)}s)`),
    textures: r.listTextures().map((t) => `${t.getMimeType()} ${t.getSize()}`) });
}
