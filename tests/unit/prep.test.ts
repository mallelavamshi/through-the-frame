import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Stillness, drawables } from '../../src/core/prep';

describe('Stillness', () => {
  it('counts the view as still only after it has not moved for half a second', () => {
    const cam = new THREE.PerspectiveCamera();
    const s = new Stillness(0.5);
    expect(s.update(cam, 0.3)).toBe(false);
    expect(s.update(cam, 0.3)).toBe(true);
    cam.position.x += 0.01;
    expect(s.update(cam, 0.3)).toBe(false); // it moved: start again
    expect(s.update(cam, 0.3)).toBe(false);
    expect(s.update(cam, 0.3)).toBe(true);
    cam.rotation.y += 0.01;
    cam.updateMatrixWorld();
    expect(s.update(cam, 0.6)).toBe(false); // turning counts as moving
  });
});

describe('drawables', () => {
  it('lists what a scene draws: meshes, sprites, points and lines under visible parents, not hidden ones', () => {
    const scene = new THREE.Scene();
    const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const group = new THREE.Group();
    const inGroup = new THREE.Sprite(new THREE.SpriteMaterial());
    const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial());
    const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
    const hidden = new THREE.Group();
    hidden.visible = false;
    const underHidden = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    const off = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
    off.visible = false;
    group.add(inGroup);
    hidden.add(underHidden);
    scene.add(box, group, points, line, hidden, off, new THREE.AmbientLight());
    expect(drawables(scene)).toEqual([box, inGroup, points, line]);
  });
});
