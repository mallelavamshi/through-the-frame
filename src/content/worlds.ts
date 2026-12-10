import type { WorldId } from '../core/types';

export interface WorldInfo {
  title: string;
  artist: string;
  year: string;
  museum: string;
  /** Path under public/. */
  painting: string;
  /** width / height of the painting image. */
  aspect: number;
}

export const WORLD_IDS: WorldId[] = ['hokusai', 'vangogh', 'seurat'];

export const WORLD_INFO: Record<WorldId, WorldInfo> = {
  vangogh: {
    title: 'Road with Cypress and Star',
    artist: 'Vincent van Gogh',
    year: '1890',
    museum: 'Kröller-Müller Museum, Otterlo',
    painting: 'paintings/vangogh.jpg',
    aspect: 1626 / 2048,
  },
  hokusai: {
    title: 'Under the Wave off Kanagawa',
    artist: 'Katsushika Hokusai',
    year: 'c. 1830–32',
    museum: 'Woodblock print · Thirty-six Views of Mount Fuji',
    painting: 'paintings/hokusai.jpg',
    aspect: 2048 / 1376,
  },
  seurat: {
    title: 'A Sunday on La Grande Jatte',
    artist: 'Georges Seurat',
    year: '1884–86',
    museum: 'Art Institute of Chicago',
    painting: 'paintings/seurat.jpg',
    aspect: 2048 / 1364,
  },
};

/** The two lines of lettering on the wall above a painting: its title, then "Artist · year". */
export function titleLines(id: WorldId): [string, string] {
  const i = WORLD_INFO[id];
  return [i.title, `${i.artist} · ${i.year}`];
}
