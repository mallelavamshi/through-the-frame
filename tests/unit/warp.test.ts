import { describe, it, expect } from 'vitest';
import { warpLook, fallPose, JUMP, type WarpPhase } from '../../src/core/Warp';
import { TIMING } from '../../src/core/SceneManager';

const close = (a: object, b: object) => {
  for (const k of Object.keys(a) as (keyof typeof a)[]) expect(a[k], String(k)).toBeCloseTo(b[k] as number, 5);
};

describe('warpLook: the overlay through the jump', () => {
  it('starts as the flat painting in its frame and ends fully faded into the world', () => {
    expect(warpLook('dive', 0)).toMatchObject({ zoom: 0, tunnel: 0, flash: 0, alpha: 1 });
    expect(warpLook('dive', 1).zoom).toBe(1);
    expect(warpLook('warp', 1)).toMatchObject({ tunnel: 1, flash: 1 });
    expect(warpLook('fall', 1).alpha).toBe(0);
  });

  it('is continuous across phase boundaries, both ways', () => {
    const pairs: [WarpPhase, WarpPhase][] = [['dive', 'warp'], ['warp', 'fall'], ['rise', 'unzoom']];
    for (const [a, b] of pairs) close(warpLook(a, 1), warpLook(b, 0));
  });

  it('flashes white at the end of the tunnel, and the white fades out early in the fall', () => {
    expect(warpLook('warp', 0.5).flash).toBeLessThan(0.2);
    expect(warpLook('fall', 0.5).alpha).toBe(0);
  });

  it('the way out mirrors it: tunnel, flash, then the painting shrinks back into its frame', () => {
    expect(warpLook('rise', 0)).toMatchObject({ tunnel: 0, alpha: 0 });
    expect(warpLook('rise', 1)).toMatchObject({ tunnel: 1, flash: 1, alpha: 1, zoom: 1 });
    expect(warpLook('unzoom', 1)).toMatchObject({ zoom: 0, tunnel: 0, flash: 0, alpha: 1 });
  });

  it('has a positive duration for every phase', () => {
    for (const v of Object.values(JUMP)) expect(v).toBeGreaterThan(0);
  });

  it('takes you from the click to walking in about five seconds, and back out in under three', () => {
    const into = TIMING.toFrame + JUMP.dive + JUMP.warp + JUMP.fall + JUMP.land + JUMP.pull;
    expect(into).toBeGreaterThanOrEqual(4.5);
    expect(into).toBeLessThanOrEqual(5.5);
    expect(JUMP.rise + JUMP.unzoom + TIMING.pullBack).toBeLessThanOrEqual(3);
  });
});

describe('fallPose: the first-person drop into the world', () => {
  const at = { x: 2, z: -3 };
  it('starts 16 m up looking down, lands at eye height looking ahead', () => {
    const top = fallPose(at, 0.5, 0, 0);
    expect(top.position[1]).toBeCloseTo(0.5 + 1.6 + 16);
    expect(top.target[1]).toBeLessThan(top.position[1] - 0.5);
    const end = fallPose(at, 0.5, 0, 1);
    expect(end.position).toEqual([2, 0.5 + 1.6, -3]);
    expect(Math.abs(end.target[1] - end.position[1])).toBeLessThan(0.15);
    expect(end.target[2]).toBeGreaterThan(end.position[2]); // facing 0 = +z
  });
  it('falls faster and faster (gravity), never rising', () => {
    let prev = Infinity, prevStep = 0;
    for (let i = 0; i <= 10; i++) {
      const y = fallPose(at, 0, 1, i / 10).position[1];
      expect(y).toBeLessThan(prev + 1e-9);
      if (i > 0) { expect(prev - y).toBeGreaterThan(prevStep - 1e-9); prevStep = prev - y; }
      prev = y;
    }
  });
});

describe('Dust', () => {
  it('is drawn as camera-facing sprites, not GL points (ANGLE on Direct3D stalls for seconds on huge points)', async () => {
    const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, fillStyle: '' };
    (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
    const THREE = await import('three');
    const { Dust } = await import('../../src/core/Warp');
    const d = new Dust();
    expect(d.root.children.length).toBeGreaterThan(20);
    expect(d.root.children.every((c) => c instanceof THREE.Sprite)).toBe(true);
    const parent = new THREE.Group();
    d.burst(parent, { x: 1, z: 2 }, 0);
    expect(d.root.parent).toBe(parent);
    expect(d.root.visible).toBe(true);
    for (let i = 0; i < 100; i++) d.update(0.05);
    expect(d.root.parent).toBeNull();
    expect(d.root.visible).toBe(false);
  });
});

describe('Warp.prepare', () => {
  it('draws the hidden overlay once, to the screen, so its shader is built before a jump needs it, and leaves it hidden', async () => {
    const { Warp } = await import('../../src/core/Warp');
    const warp = new Warp();
    const calls: { target: unknown }[] = [];
    let target: unknown = { isRenderTarget: true };
    const renderer = {
      autoClear: true,
      getSize: (v: { set: (x: number, y: number) => unknown }) => v.set(1920, 1080),
      clearDepth: () => {},
      getRenderTarget: () => target,
      setRenderTarget: (t: unknown) => { target = t; },
      render: () => { calls.push({ target }); },
    };
    expect(warp.visible).toBe(false);
    warp.prepare(renderer as never);
    expect(calls).toEqual([{ target: null }]);
    expect(warp.visible).toBe(false);
    expect(target).toEqual({ isRenderTarget: true });
  });
});
