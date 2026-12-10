/**
 * Adaptive resolution: watches frame times and steps the render scale down while frames are slow
 * (median over ~1 s above `slowMs`) and back up when there is headroom (below `fastMs`).
 */
export class ResolutionGovernor {
  ratio: number;
  private samples: number[] = [];
  private elapsed = 0;

  constructor(
    private readonly max: number,
    private readonly min = 0.6,
    private readonly slowMs = 26,
    private readonly fastMs = 13,
  ) {
    this.ratio = max;
  }

  /** Record one frame's duration; returns the new ratio when it changes, else null. */
  sample(frameMs: number): number | null {
    if (frameMs > 250) return null; // a hidden tab or a loading hitch, not a slow GPU
    this.samples.push(frameMs);
    this.elapsed += frameMs;
    if (this.elapsed < 1000) return null;
    const sorted = this.samples.sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    this.samples = [];
    this.elapsed = 0;
    let next = this.ratio;
    if (median > this.slowMs) next = Math.max(this.min, this.ratio * 0.85);
    else if (median < this.fastMs) next = Math.min(this.max, this.ratio * 1.1);
    if (Math.abs(next - this.ratio) < 1e-6) return null;
    this.ratio = next;
    return next;
  }
}
