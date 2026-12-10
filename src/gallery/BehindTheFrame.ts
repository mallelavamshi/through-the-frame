import type { WorldId } from '../core/types';
import { url } from '../core/assets';

interface Step { file: string; label: string; note: string }
interface Chain { title: string; steps: Step[] }
interface WorldStory { tab: string; painting: string; chains: Chain[] }

const img = (world: WorldId, asset: string, step: string) => url(`behind/${world}-${asset}-${step}.webp`);

function objectChain(world: WorldId, asset: string, title: string): Chain {
  return {
    title,
    steps: [
      { file: img(world, asset, 'source'), label: 'AI image', note: 'V2Fun AI Image, prompted in the painter’s style' },
      { file: img(world, asset, 'model'), label: '3D model', note: 'V2Fun Image → 3D' },
    ],
  };
}

function characterChain(world: WorldId, asset: string, title: string, motion: string): Chain {
  return {
    title,
    steps: [
      { file: img(world, asset, 'source'), label: 'AI image', note: 'V2Fun AI Image, a T-pose figure' },
      { file: img(world, asset, 'model'), label: '3D model', note: 'V2Fun Image → 3D' },
      { file: img(world, asset, 'rig'), label: 'Auto-rig', note: 'V2Fun auto-rig, 41 bones' },
      { file: img(world, asset, 'motion'), label: 'Motion', note: `V2Fun motion: “${motion}”` },
    ],
  };
}

export const STORIES: Record<WorldId, WorldStory> = {
  vangogh: {
    tab: 'Van Gogh',
    painting: 'Road with Cypress and Star, 1890',
    chains: [
      objectChain('vangogh', 'cypress', 'The cypress'),
      characterChain('vangogh', 'walker1', 'A late wayfarer', 'a man walks forward slowly and naturally'),
    ],
  },
  hokusai: {
    tab: 'Hokusai',
    painting: 'Under the Wave off Kanagawa, c. 1830–32',
    chains: [
      objectChain('hokusai', 'boat', 'The fast cargo boat'),
      characterChain('hokusai', 'rower1', 'A rower', 'kneeling and rowing a boat with an oar'),
    ],
  },
  seurat: {
    tab: 'Seurat',
    painting: 'A Sunday on La Grande Jatte — 1884, 1884–86',
    chains: [
      objectChain('seurat', 'dog', 'The dog'),
      characterChain('seurat', 'parasol_lady', 'The lady with the parasol', 'a woman strolls slowly and elegantly'),
    ],
  },
};

const ORDER: WorldId[] = ['vangogh', 'hokusai', 'seurat'];
let panel: HTMLDivElement | null = null;

function chainHtml(c: Chain): string {
  const steps = c.steps
    .map((s, i) => `${i ? '<span class="behind-arrow" aria-hidden="true">→</span>' : ''}
      <figure><img src="${s.file}" alt="${c.title}: ${s.label}" decoding="async" width="640" height="640">
      <figcaption><b>${i + 1} · ${s.label}</b><span>${s.note}</span></figcaption></figure>`)
    .join('');
  return `<div class="behind-chain"><h4>${c.title}</h4><div class="behind-steps">${steps}</div></div>`;
}

function show(world: WorldId): void {
  if (!panel) return;
  for (const id of ORDER) {
    const tab = panel.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`)!;
    const page = panel.querySelector<HTMLElement>(`[data-page="${id}"]`)!;
    tab.setAttribute('aria-selected', String(id === world));
    tab.tabIndex = id === world ? 0 : -1;
    page.hidden = id !== world;
  }
}

/** Keys go to the panel while it is open: Esc closes it (and does not leave the world). */
function onKey(e: KeyboardEvent): void {
  if (!panel) return;
  e.stopImmediatePropagation();
  if (e.type === 'keydown' && e.key === 'Escape') closeBehindTheFrame();
}

export function closeBehindTheFrame(): void {
  panel?.remove();
  panel = null;
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('keyup', onKey, true);
}

/** The panel showing how V2Fun made each world's figures; opens on `world`'s tab. */
export function openBehindTheFrame(world: WorldId = 'vangogh'): void {
  closeBehindTheFrame();
  panel = document.createElement('div');
  panel.className = 'behind';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Behind the Frame');
  panel.innerHTML = `<div class="behind-card">
    <button class="behind-close" aria-label="Close">×</button>
    <h2>Behind the Frame</h2>
    <p class="behind-lede">Every figure and object you meet inside the paintings was made with V2Fun: an AI image, turned into a 3D model, rigged automatically, then set in motion.</p>
    <div class="behind-tabs" role="tablist">${ORDER.map((id) => `<button role="tab" data-tab="${id}">${STORIES[id].tab}</button>`).join('')}</div>
    ${ORDER.map((id) => `<section role="tabpanel" data-page="${id}" aria-label="${STORIES[id].tab}">
      <p class="behind-painting">${STORIES[id].painting}</p>${STORIES[id].chains.map(chainHtml).join('')}</section>`).join('')}
    <p class="behind-foot">Made with V2Fun AI 3D modeling and AI motion · 20 models, 9 animated characters</p>
  </div>`;
  panel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === panel || t.closest('.behind-close')) closeBehindTheFrame();
    const tab = t.closest<HTMLElement>('[data-tab]');
    if (tab) show(tab.dataset.tab as WorldId);
  });
  document.body.appendChild(panel);
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  show(world);
  panel.querySelector<HTMLButtonElement>(`[data-tab="${world}"]`)!.focus();
}

/** Corner button: in the gallery it opens the first tab, inside a world that world's tab. */
export function addBehindButton(currentWorld: () => WorldId | null): void {
  const btn = document.createElement('button');
  btn.className = 'btn behind-open';
  btn.textContent = 'Behind the Frame';
  btn.addEventListener('click', () => openBehindTheFrame(currentWorld() ?? 'vangogh'));
  document.body.appendChild(btn);
}
