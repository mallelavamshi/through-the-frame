import { url } from './assets';
import type { WorldId } from './types';

/** Where the visitor is, for the ambience. */
export type Place = 'plaza' | 'gallery' | WorldId;

/**
 * Linear gain per sound, from each file's measured mean loudness (ffmpeg volumedetect),
 * so beds sit near -24 dB, footsteps near -30 dB and one-shots near -22 dB.
 */
export const LEVELS: Record<string, number> = {
  plaza: 4.5, doors: 0.78, gallery: 5, gallery_steps: 2.5,
  warp_in: 0.74, warp_out: 0.89, land: 0.7,
  vg_night: 0.78, vg_steps: 1.4, vg_horse: 1.4,
  hk_sea: 0.67, hk_boat: 0.48, hk_crash: 0.7, hk_steps: 1.8,
  se_park: 4.2, se_steps: 1.15, se_horn: 0.13,
};

const BEDS: Record<Place, [string, number][]> = {
  plaza: [['plaza', 1]],
  gallery: [['gallery', 1]],
  vangogh: [['vg_night', 1]],
  hokusai: [['hk_sea', 1], ['hk_boat', 1]],
  seurat: [['se_park', 1]],
};
const STEPS: Record<Place, string | null> = { plaza: null, gallery: 'gallery_steps', vangogh: 'vg_steps', hokusai: 'hk_steps', seurat: 'se_steps' };
/** Now-and-then sounds: the horse and cart passing on Van Gogh's road; the horn player across La Grande Jatte. */
const EXTRAS: Partial<Record<Place, { name: string; every: [number, number] }>> = {
  vangogh: { name: 'vg_horse', every: [18, 36] },
  seurat: { name: 'se_horn', every: [24, 48] },
};
export const extraFor = (p: Place): { name: string; every: [number, number] } | undefined => EXTRAS[p];

export const bedFor = (p: Place): [string, number][] => BEDS[p];
export const stepsFor = (p: Place): string | null => STEPS[p];

/** Start and end (seconds) of the audible part of a buffer: MP3 pads both ends with silence, which clicks in a loop. */
export function loopBounds(data: Float32Array, rate: number, threshold = 1e-3): { start: number; end: number } {
  let a = 0;
  while (a < data.length && Math.abs(data[a]) < threshold) a++;
  if (a >= data.length) return { start: 0, end: data.length / rate };
  let b = data.length - 1;
  while (b > a && Math.abs(data[b]) < threshold) b--;
  return { start: a / rate, end: (b + 1) / rate };
}

interface Voice { src: AudioBufferSourceNode; gain: GainNode }
const MASTER = 0.8;

function storedMute(): boolean {
  try { return globalThis.localStorage?.getItem('ttf-sound') === 'off'; } catch { return false; }
}

/** What the mix did, for rebuilding it offline under the demo video. */
export type SoundEvent =
  | { type: 'place'; place: Place; beds: [string, number][] }
  | { type: 'walk'; on: boolean; name: string }
  | { type: 'shot'; name: string; gain: number; pan: number };

/** Ambience beds that crossfade between places, footsteps while walking, one-shots. Never throws; silent until the first gesture. */
export class Sound {
  muted = storedMute();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private bed: Voice[] = [];
  private steps: Voice | null = null;
  private place: Place | null = null;
  private walking = false;
  private extraIn = 12;
  private recorder: ((e: SoundEvent) => void) | null = null;

  /** Report every mix event to `fn`; extras then run even with no audio device (the demo recorder). */
  record(fn: (e: SoundEvent) => void): void {
    this.recorder = fn;
    if (this.place) fn({ type: 'place', place: this.place, beds: bedFor(this.place) });
  }

  /** Browsers only allow audio after a click or key press: call this from the first one. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      return;
    }
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      return;
    }
    const p = this.place;
    this.place = null;
    if (p) this.setPlace(p);
  }

  get unlocked(): boolean { return this.ctx !== null; }

  /** A hidden tab goes quiet: the frame loop stops there, so nothing would end the footsteps or the beds. */
  setHidden(hidden: boolean): void {
    if (hidden) this.setWalking(false);
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend().catch(() => {});
    else void this.ctx.resume().catch(() => {});
  }

  setPlace(p: Place): void {
    if (p === this.place) return;
    this.place = p;
    const ex = EXTRAS[p];
    this.extraIn = ex ? ex.every[0] * 0.5 + Math.random() * 6 : 0;
    this.recorder?.({ type: 'place', place: p, beds: bedFor(p) });
    if (!this.ctx) return;
    for (const v of this.bed) this.stop(v, 1.5);
    this.bed = [];
    if (this.steps) { this.stop(this.steps, 0.2); this.steps = null; }
    for (const [name, gain] of bedFor(p)) {
      void this.voice(name, { loop: true, gain, fade: 1.5 }).then((v) => {
        if (!v) return;
        if (this.place !== p) this.stop(v, 0.3); else this.bed.push(v);
      });
    }
    if (this.walking) { this.walking = false; this.setWalking(true); }
  }

  setWalking(on: boolean): void {
    if (on === this.walking) return;
    this.walking = on;
    const steps = this.place ? stepsFor(this.place) : null;
    if (steps) this.recorder?.({ type: 'walk', on, name: steps });
    if (!this.ctx || !this.place) return;
    if (!on) {
      if (this.steps) { this.stop(this.steps, 0.15); this.steps = null; }
      return;
    }
    const name = stepsFor(this.place);
    if (!name) return;
    const place = this.place;
    void this.voice(name, { loop: true, fade: 0.1 }).then((v) => {
      if (!v) return;
      if (!this.walking || this.place !== place || this.steps) this.stop(v, 0.1); else this.steps = v;
    });
  }

  oneShot(name: string, gain = 1, pan = 0): void {
    this.recorder?.({ type: 'shot', name, gain, pan });
    if (this.ctx) void this.voice(name, { gain, pan, fade: 0.01 });
  }

  update(dt: number): void {
    const ex = this.place ? EXTRAS[this.place] : undefined;
    if (!ex || (!this.ctx && !this.recorder)) return;
    this.extraIn -= dt;
    if (this.extraIn <= 0) {
      this.oneShot(ex.name, 1, (Math.random() - 0.5) * 1.2);
      this.extraIn = ex.every[0] + Math.random() * (ex.every[1] - ex.every[0]);
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try { globalThis.localStorage?.setItem('ttf-sound', m ? 'off' : 'on'); } catch { /* private mode */ }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(this.master.gain.value, now);
      this.master.gain.linearRampToValueAtTime(m ? 0 : MASTER, now + 0.3);
    }
  }

  private load(name: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(name);
    if (!p) {
      const ctx = this.ctx!;
      p = fetch(url(`audio/${name}.mp3`))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  private async voice(name: string, o: { loop?: boolean; gain?: number; pan?: number; fade: number }): Promise<Voice | null> {
    if (!this.ctx || !this.master) return null;
    const buf = await this.load(name);
    const ctx = this.ctx;
    if (!buf || !ctx || !this.master) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    let offset = 0;
    if (o.loop) {
      const b = loopBounds(buf.getChannelData(0), buf.sampleRate);
      src.loop = true;
      src.loopStart = b.start;
      src.loopEnd = b.end;
      offset = b.start;
    }
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime((o.gain ?? 1) * (LEVELS[name] ?? 1), now + o.fade);
    let tail: AudioNode = gain;
    if (o.pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = o.pan;
      gain.connect(p);
      tail = p;
    }
    src.connect(gain);
    tail.connect(this.master);
    src.start(now, offset);
    return { src, gain };
  }

  private stop(v: Voice, fade: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setValueAtTime(v.gain.gain.value, now);
    v.gain.gain.linearRampToValueAtTime(0, now + fade);
    try { v.src.stop(now + fade + 0.05); } catch { /* already stopped */ }
  }
}

/** One shared instance: worlds call sound.oneShot('hk_crash') from their hotspots. */
export const sound = new Sound();
