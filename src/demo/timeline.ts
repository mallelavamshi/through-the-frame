import type { WorldId } from '../core/types';

/** One scripted beat of the demo video, at `at` seconds. */
export type Cue =
  | { at: number; do: 'intro-click' }
  | { at: number; do: 'enter'; world: WorldId }
  | { at: number; do: 'exit' }
  /** Hold (down) or release (up) walk keys, by KeyboardEvent.code. */
  | { at: number; do: 'keys'; down?: string[]; up?: string[] }
  /** Drag to look: `dx`, `dy` pixels in total, spread evenly over `dur` seconds. */
  | { at: number; do: 'orbit'; dx: number; dy: number; dur: number }
  | { at: number; do: 'hotspot'; id: string }
  | { at: number; do: 'close-note' }
  | { at: number; do: 'behind'; open: boolean }
  /** A lower-third caption; null clears it. */
  | { at: number; do: 'caption'; text: string | null };

/**
 * The 2:20 demo: the museum arrival, then each painting in turn (jump in, walk, look round, click what's there),
 * Behind the Frame, and back out to the gallery. Entering takes about 8 s (frame, dive, tunnel, fall, landing) and
 * leaving about 4 s, which the gaps below allow for.
 */
export const TIMELINE: Cue[] = [
  { at: 2.5, do: 'intro-click' },
  { at: 3.5, do: 'caption', text: 'A museum where you can step inside the paintings' },
  { at: 10, do: 'caption', text: null },
  // the gallery's own card says "Click a painting to step inside"
  { at: 14, do: 'enter', world: 'vangogh' },

  { at: 22.5, do: 'caption', text: 'Vincent van Gogh · Road with Cypress and Star, 1890' },
  // first person walks 2.5 m/s: short walks keep clear of the walkable edge, where the picture turns to bare canvas
  { at: 23, do: 'keys', down: ['KeyW'] },
  { at: 24.5, do: 'keys', up: ['KeyW'] },
  { at: 26.5, do: 'hotspot', id: 'wayfarers' },
  { at: 27, do: 'caption', text: 'Click what you see: the late wayfarers wave back' },
  { at: 31, do: 'caption', text: 'The wayfarers, the horse, the inn, the canes: all made with V2Fun' },
  // a drag to the right and down swings the view left and up: to the cypress and the star
  { at: 31.5, do: 'orbit', dx: 300, dy: 40, dur: 4 },
  { at: 35.5, do: 'caption', text: null },
  { at: 36, do: 'hotspot', id: 'star' },
  { at: 41, do: 'close-note' },
  { at: 41.5, do: 'orbit', dx: -320, dy: -40, dur: 3.5 },
  // a step back, to take in the road once more before leaving
  { at: 45, do: 'keys', down: ['KeyS'] },
  { at: 46.5, do: 'keys', up: ['KeyS'] },
  { at: 48.5, do: 'exit' },

  { at: 53.5, do: 'enter', world: 'hokusai' },
  { at: 62.5, do: 'caption', text: 'Katsushika Hokusai · Under the Wave off Kanagawa, c. 1831' },
  { at: 63, do: 'orbit', dx: 200, dy: 30, dur: 3 },
  { at: 66.5, do: 'hotspot', id: 'wave' },
  { at: 67, do: 'caption', text: 'A live ink-and-woodblock sea; the boats and rowers made with V2Fun' },
  { at: 71.5, do: 'close-note' },
  { at: 72, do: 'caption', text: null },
  { at: 72.5, do: 'hotspot', id: 'rowers' },
  { at: 73, do: 'caption', text: 'The rowers brace for the wave' },
  { at: 76.5, do: 'caption', text: null },
  { at: 77, do: 'orbit', dx: -250, dy: 0, dur: 3 },
  { at: 80.5, do: 'exit' },

  { at: 85.5, do: 'enter', world: 'seurat' },
  { at: 94.5, do: 'caption', text: 'Georges Seurat · A Sunday on La Grande Jatte, 1884–86' },
  { at: 95, do: 'keys', down: ['KeyW'] },
  { at: 97, do: 'keys', up: ['KeyW'] },
  { at: 99, do: 'caption', text: 'All 41 people in the park, alive: modelled, rigged and animated in V2Fun' },
  { at: 100, do: 'orbit', dx: 300, dy: 0, dur: 4 },
  { at: 104.5, do: 'caption', text: null },
  { at: 105, do: 'hotspot', id: 'fisher' },
  { at: 108.5, do: 'behind', open: true },
  { at: 109, do: 'caption', text: 'Behind the Frame: image → 3D model → rig → motion, every step in V2Fun' },
  { at: 116, do: 'behind', open: false },
  { at: 116.5, do: 'caption', text: null },
  { at: 117, do: 'exit' },

  { at: 122, do: 'caption', text: 'V2Fun Museum · built with V2Fun AI 3D · runs in your browser' },
  { at: 127.5, do: 'caption', text: 'Today a browser. Next: whole museum rooms, in VR.' },
  { at: 132.5, do: 'caption', text: null },
];

/** Seconds of video. */
export const DEMO_LENGTH = 134;

/** The cues due in the half-open interval (t0, t1]. */
export function cuesBetween(cues: Cue[], t0: number, t1: number): Cue[] {
  return cues.filter((c) => c.at > t0 && c.at <= t1);
}
