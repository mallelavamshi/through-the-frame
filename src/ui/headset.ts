/**
 * The opening: index.html shows "Let's put on our VR headset" (and to turn the sound up) before any script runs.
 * Once the museum behind it is ready, and the card has been up long enough to read, two lenses open onto it, as if a
 * headset had just gone on; a click or key opens them at once. From then on a badge in the top right says what you
 * are looking at: a simulated headset view, on an ordinary screen.
 */
export function openHeadset(opts: { ready: Promise<unknown>; minMs: number }): Promise<void> {
  const card = document.getElementById('headset');
  if (!card) { showHeadsetBadge(); return Promise.resolve(); }
  return new Promise((done) => {
    let opening = false;
    const open = (): void => {
      if (opening) return;
      opening = true;
      window.removeEventListener('keydown', open, true);
      card.classList.add('opening');
      // the text fades, then the two lenses widen, slowly at first so they read as lenses, until they cover the screen
      // (each is centred a seventh of the width from the middle; the farthest corner is that far plus half the width)
      const far = Math.hypot(window.innerWidth * 0.64, window.innerHeight / 2) + 40;
      const t0 = performance.now() + 250;
      const step = (now: number): void => {
        const k = Math.min(1, Math.max(0, (now - t0) / 1200));
        const e = k * k * k;
        card.style.setProperty('--r', `${(e * far).toFixed(1)}px`);
        if (k < 1) requestAnimationFrame(step);
        else { card.remove(); showHeadsetBadge(); done(); }
      };
      requestAnimationFrame(step);
    };
    // a click on the card is only for the card: it must not also count as the click to enter
    card.addEventListener('pointerdown', (e) => { e.stopPropagation(); open(); });
    window.addEventListener('keydown', open, true);
    const shown = new Promise((r) => setTimeout(r, Math.max(0, opts.minMs - performance.now())));
    void Promise.all([shown, opts.ready]).then(open);
  });
}

export function removeHeadset(): void {
  document.getElementById('headset')?.remove();
}

export function showHeadsetBadge(): void {
  if (document.getElementById('vr-badge')) return;
  const el = document.createElement('div');
  el.id = 'vr-badge';
  el.textContent = 'Simulated VR headset view';
  document.body.appendChild(el);
}
