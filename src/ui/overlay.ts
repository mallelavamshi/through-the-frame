/** First-visit title card. Fades out on the first click or drag. */
export function showIntro(): void {
  const el = document.createElement('div');
  el.className = 'intro';
  el.innerHTML = `
    <h1>V2Fun Museum</h1>
    <p class="lede">Click a painting to step inside</p>
    <p class="hint">Drag to look &nbsp;·&nbsp; W A S D to walk &nbsp;·&nbsp; Esc to come back</p>`;
  document.body.appendChild(el);
  const hide = () => {
    el.classList.add('gone');
    setTimeout(() => el.remove(), 900);
    window.removeEventListener('pointerdown', hide);
  };
  window.addEventListener('pointerdown', hide);
}

let progressEl: HTMLDivElement | null = null;
/** Loading indicator while a world downloads. null hides it. */
/** The arrival's invitation, over the museum front: the click that unlocks sound and starts the flight. */
export function showEnterPrompt(): () => void {
  const el = document.createElement('div');
  el.className = 'enter-prompt';
  el.textContent = 'Click to enter';
  document.body.appendChild(el);
  return () => el.remove();
}

export function setProgress(p: number | null): void {
  if (p === null) { progressEl?.remove(); progressEl = null; return; }
  if (!progressEl) {
    progressEl = document.createElement('div');
    progressEl.className = 'progress';
    progressEl.innerHTML = '<div class="ring"></div><span></span>';
    document.body.appendChild(progressEl);
  }
  progressEl.querySelector('span')!.textContent = `Stepping inside… ${Math.round(p * 100)}%`;
}

/**
 * A quiet line on the jump's white flash, while a world is drawn for the first time (a pause of a few seconds on a
 * first visit). The page cannot repaint during that pause, so it is shown first and left as the frame on screen.
 */
export function showSettling(on: boolean): void {
  document.querySelector('.settling')?.remove();
  if (!on) return;
  const el = document.createElement('div');
  el.className = 'settling';
  el.textContent = 'Stepping inside…';
  document.body.appendChild(el);
}

let errorEl: HTMLDivElement | null = null;
export function showError(onBack: () => void): void {
  hideError();
  errorEl = document.createElement('div');
  errorEl.className = 'error-card';
  errorEl.setAttribute('role', 'alert');
  errorEl.innerHTML = `<h3>Couldn't load this world</h3><p>Check your connection and try again.</p><button class="btn">← Back to gallery</button>`;
  errorEl.querySelector('button')!.addEventListener('click', onBack);
  document.body.appendChild(errorEl);
}
export function hideError(): void { errorEl?.remove(); errorEl = null; }

let backEl: HTMLButtonElement | null = null;
export function setBackButton(visible: boolean, onClick?: () => void): void {
  if (!visible) { backEl?.remove(); backEl = null; return; }
  if (backEl) return;
  backEl = document.createElement('button');
  backEl.className = 'btn back';
  backEl.textContent = '← Back to gallery';
  backEl.addEventListener('click', () => onClick?.());
  document.body.appendChild(backEl);
}

/** Where the demo video is linked from (the project page, until the video has its own address). */
export const DEMO_VIDEO_URL = 'https://github.com/mallelavamshi/v2fun-museum#readme';

/** Shown instead of the gallery when the browser has no WebGL. */
export function showNoWebGL(): void {
  document.getElementById('headset')?.remove();
  const el = document.createElement('div');
  el.className = 'nowebgl';
  el.setAttribute('role', 'alert');
  el.innerHTML = `<h1>V2Fun Museum</h1>
    <p>V2Fun Museum needs WebGL. Watch the demo video instead.</p>
    <a class="btn" href="${DEMO_VIDEO_URL}">Watch the demo</a>`;
  document.body.appendChild(el);
  document.body.dataset.appReady = '1';
}

/** Small corner switch between full and light rendering; the choice reloads the page with ?fx=. */
export function addQualityToggle(current: 'full' | 'cheap'): void {
  const btn = document.createElement('button');
  btn.className = 'btn quality';
  btn.textContent = current === 'full' ? 'Quality: High' : 'Quality: Low';
  btn.title = current === 'full' ? 'Switch to lighter rendering for slower computers' : 'Switch to full rendering';
  btn.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.set('fx', current === 'full' ? 'cheap' : 'full');
    location.href = url.toString();
  });
  document.body.appendChild(btn);
}

/** "Sound: On / Off" corner switch; the choice is remembered. */
export function addSoundToggle(s: { muted: boolean; setMuted(m: boolean): void }): void {
  const btn = document.createElement('button');
  btn.className = 'btn sound-toggle';
  const label = () => { btn.textContent = s.muted ? 'Sound: Off' : 'Sound: On'; };
  label();
  btn.addEventListener('click', () => { s.setMuted(!s.muted); label(); });
  document.body.appendChild(btn);
}
