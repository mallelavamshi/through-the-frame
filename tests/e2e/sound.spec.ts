import { test, expect } from '@playwright/test';
import { boot } from './helpers';

test('sound: the gallery ambience starts after the first click; the switch turns it off and remembers', async ({ page }) => {
  const audio: string[] = [];
  page.on('response', (r) => { if (r.url().includes('/audio/')) audio.push(`${r.url().split('/').pop()} ${r.status()}`); });
  await boot(page, '?stub=1'); // boot's click dismisses the intro card: the first gesture
  await expect.poll(() => audio, { timeout: 15_000 }).toContain('gallery.mp3 200');
  await page.getByRole('button', { name: 'Sound: On' }).click();
  await expect(page.getByRole('button', { name: 'Sound: Off' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound: Off' })).toBeVisible();
});
