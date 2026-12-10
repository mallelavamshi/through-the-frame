/** First-visit title card. Fades out on the first click or drag. */
export function showIntro(): void {
  const el = document.createElement('div');
  el.className = 'intro';
  el.innerHTML = `
    <h1>Through the Frame</h1>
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
