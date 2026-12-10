import type * as THREE from 'three';
import type { Pass } from 'three/examples/jsm/postprocessing/Pass.js';

export type WorldId = 'vangogh' | 'hokusai' | 'seurat';
export type Vec3 = [number, number, number];
export interface CameraPose { position: Vec3; target: Vec3; fov: number }
/** Walkable XZ disc. */
export interface WalkBounds { center: [number, number]; radius: number; eyeHeight: number }
export interface HotspotDef {
  id: string;
  kind: 'note' | 'react';
  title: string;
  body?: string;
  object: THREE.Object3D;
  onActivate?: () => void | Promise<void>;
}
export interface World {
  id: WorldId;
  scene: THREE.Scene;
  startPose: CameraPose;
  bounds: WalkBounds;
  hotspots: HotspotDef[];
  load(onProgress: (p: number) => void): Promise<void>;
  update(dt: number, t: number): void;
  passes(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): Pass[];
  dispose(): void;
}
export type AppState = 'gallery' | 'entering' | 'world' | 'exiting' | 'error';
export type AppEvent =
  | { type: 'click-painting'; world: WorldId }
  | { type: 'transition-done' }
  | { type: 'exit' }
  | { type: 'load-failed' }
  | { type: 'dismiss-error' };
export interface Quality { pixelRatio: number; postFx: 'full' | 'cheap' }
