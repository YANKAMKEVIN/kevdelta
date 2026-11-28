import { expect, type Page } from '@playwright/test';

export interface GameState {
  phase: string;
  gold: number;
  lives: number;
  wave: number;
  gates: number[];
  towers: { id: number; tile: number; level: number; type: string }[];
  levelId: string;
}

export async function state(page: Page): Promise<GameState> {
  return (await page.evaluate(() => window.__kevdelta?.state())) as GameState;
}

/** Touche une case de la carte au doigt (vrai événement tactile). */
export async function tapTile(page: Page, tile: number): Promise<void> {
  const p = await page.evaluate((t) => window.__kevdelta!.tileCenter(t), tile);
  await page.touchscreen.tap(p.x, p.y);
}

export async function collectErrors(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Laisse le bot finir le niveau en avançant la simulation par tranches. */
export async function botFinish(page: Page): Promise<void> {
  await page.evaluate(() => window.__kevdelta!.bot(true));
  for (let i = 0; i < 400; i++) {
    const s = await state(page);
    if (!s || s.phase === 'won' || s.phase === 'lost') break;
    await page.evaluate(() => window.__kevdelta!.fast(20));
  }
  await expect(page.getByTestId('results')).toBeVisible({ timeout: 10_000 });
}

export async function openLevel(page: Page, id: string): Promise<void> {
  await page.getByTestId(`level-${id}`).click();
  await expect(page.getByTestId('briefing')).toBeVisible();
  await page.getByTestId('start').click();
  await expect.poll(async () => (await state(page))?.levelId).toBe(id);
}
