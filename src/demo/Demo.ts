import type { SoundEvent } from '../core/Sound';
import type { WorldId } from '../core/types';
import { DEMO_LENGTH, TIMELINE, cuesBetween, type Cue } from './timeline';

/** What the demo drives: the app, stepped by hand instead of by the display. */
export interface DemoHost {
  /** Advance everything by dt seconds (scene time t) and render one frame. */
  step(dt: number, t: number): void;
  canvas: HTMLCanvasElement;
  enter(id: WorldId): Promise<void>;
  exit(): Promise<void>;
  activateHotspot(id: string): void;
  sound: { record(fn: (e: SoundEvent) => void): void };
  /** Resolves when everything the video shows is loaded, so no frame is spent waiting. */
  ready(): Promise<void>;
}

export type TimedSoundEvent = SoundEvent & { t: number };

const FPS = 30;

/**
 * `?demo=1`: the timeline plays one fixed 1/30 s frame per `frame(i)` call, so the recorder gets a perfectly
 * smooth video however long each frame takes to render. Input is synthesised (keys, drags, clicks) and goes
 * through the app's own handlers; every sound event is logged with its time for the offline mix.
 */
export function createDemo(host: DemoHost) {
  const log: TimedSoundEvent[] = [];
  let now = 0;
  host.sound.record((e) => log.push({ ...e, t: Math.round(now * 1000) / 1000 }));

  document.body.classList.add('demo');
  const caption = document.createElement('div');
  caption.className = 'demo-caption';
  document.body.appendChild(caption);
  // captions fade over 0.3 s of video time (CSS transitions would run on the wall clock)
  let capShown = 0, capWant = 0;

  const POINTER = 7;
  let orbit: { dx: number; dy: number; left: number; x: number; y: number } | null = null;
  const pointer = (type: string, x: number, y: number, target: EventTarget) =>
    target.dispatchEvent(new PointerEvent(type, { pointerId: POINTER, clientX: x, clientY: y, buttons: type === 'pointerup' ? 0 : 1, bubbles: true }));
  const key = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Escape' ? 'Escape' : '' }));
  const press = (sel: string) => document.querySelector<HTMLElement>(sel)?.click();

  const run = (c: Cue): void => {
    switch (c.do) {
      case 'intro-click': window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: POINTER + 1 })); break;
      case 'enter':
        // as a visitor's click on the painting would, the press first dismisses the title card
        window.dispatchEvent(new PointerEvent('pointerdown', { pointerId: POINTER + 1 }));
        void host.enter(c.world);
        break;
      case 'exit': void host.exit(); break;
      case 'keys':
        for (const k of c.down ?? []) key('keydown', k);
        for (const k of c.up ?? []) key('keyup', k);
        break;
      case 'orbit': {
        const frames = Math.max(1, Math.round(c.dur * FPS));
        const x = innerWidth / 2, y = innerHeight / 2;
        pointer('pointerdown', x, y, host.canvas);
        orbit = { dx: c.dx / frames, dy: c.dy / frames, left: frames, x, y };
        break;
      }
      case 'hotspot': host.activateHotspot(c.id); break;
      case 'close-note': press('.note-close'); break;
      case 'behind': press(c.open ? '.behind-open' : '.behind-close'); break;
      case 'caption':
        if (c.text) caption.textContent = c.text;
        capWant = c.text ? 1 : 0;
        break;
    }
  };

  return {
    fps: FPS,
    frames: Math.round(DEMO_LENGTH * FPS),
    ready: () => host.ready(),
    /** Render frame i (call in order from 0). */
    async frame(i: number): Promise<void> {
      const t = i / FPS;
      for (const c of cuesBetween(TIMELINE, i === 0 ? -1 : t - 1 / FPS, t)) run(c);
      if (orbit) {
        orbit.x += orbit.dx;
        orbit.y += orbit.dy;
        pointer('pointermove', orbit.x, orbit.y, window);
        if (--orbit.left <= 0) { pointer('pointerup', orbit.x, orbit.y, window); orbit = null; }
      }
      capShown += Math.max(-1 / 9, Math.min(1 / 9, capWant - capShown));
      caption.style.opacity = capShown.toFixed(3);
      now = t;
      host.step(1 / FPS, t);
      // let the transitions' promises move on before the next frame
      await new Promise((r) => setTimeout(r, 0));
    },
    soundLog: (): TimedSoundEvent[] => log,
  };
}
