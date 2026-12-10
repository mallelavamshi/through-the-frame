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
