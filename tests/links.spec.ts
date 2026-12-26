import { expect, test } from '@playwright/test';
import { entered, jump, open, reaches, state } from './helpers';

const heading = 'main > h1';
for (const [path, place, stop, title] of [['/work/', 'work', 'intro', 'Work'], ['/work/#nexcord', 'work', 'nexcord', 'Work'], ['/about/', 'about', 'intro', 'About'], ['/toolkit/', 'toolkit', 'intro', 'Toolkit'], ['/milestones/', 'milestones', 'intro', 'Milestones'], ['/contact/', 'contact', 'write', 'Contact'], ['/#/work/nexcord', 'work', 'nexcord', 'Work']])
  test(`${path} opens straight away, and says what it is`, async ({ page }) => {
    await page.goto(path); expect(await entered(page), 'no opening in the way').toBe(false);
    await reaches(page, place); if (stop !== 'intro') expect((await state(page)).stop).toBe(stop);
    await expect(page).toHaveTitle(`${title} | Manish`); await expect(page.locator(heading)).toHaveText(title); await expect(page.locator('#panel h2')).toBeVisible();
    expect(page.url()).not.toContain('/#/');
  });
test('the address follows along, and Back retraces it', async ({ page }) => {
  await open(page); await jump(page, 'about'); await reaches(page, 'about'); await expect(page).toHaveURL(/[^#]\/about$/);
  await page.keyboard.press('ArrowRight'); await expect(page).toHaveURL(/\/about#\S+$/);
  await page.goBack(); await reaches(page, 'cortex'); await expect(page.locator(heading)).toHaveText('Hello, I’m Manish');
});
test('with sound or without is asked once', async ({ page }) => {
  await open(page, '', '#enter'); await page.reload(); expect(await entered(page)).toBe(false); await reaches(page, 'cortex');
  // Nothing may play before a touch, so the button doesn't claim it does.
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.click(20, 400); await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#sound').click(); await page.reload(); await entered(page); await reaches(page, 'cortex'); await page.mouse.click(20, 400); await page.waitForTimeout(300); await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
});
test('one flick of a trackpad moves one stop, and scrolling on keeps going', async ({ page }) => {
  await open(page, 'work/'); await page.waitForTimeout(800);
  const roll = (list: number[]) => page.evaluate(async list => { const e = (window as any).playground.engine; e.go(0); await new Promise(r => setTimeout(r, 1700)); for (const deltaY of list) { document.querySelector('#scene')!.dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true })); await new Promise(r => setTimeout(r, 16)); } await new Promise(r => setTimeout(r, 1200)); return e.index; }, list);
  const flick = (peak: number) => [...Array(6)].map((_, i) => peak * (i + 1) / 6).concat([...Array(70)].map((_, i) => Math.max(1, peak * Math.exp(-i / 16))));
  for (const peak of [30, 70, 140]) expect(await roll(flick(peak)), `a flick of ${peak}`).toBe(1);
  expect(await roll([...Array(170)].map((_, i) => 26 + 8 * Math.sin(i)))).toBeGreaterThan(1);
});
test('phones that darken pages leave both sites alone, and every control shows its focus', async ({ page }) => {
  const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
  await page.goto('/classic/'); expect(await scheme()).toMatch(/only/); await expect(page.locator('.nav-link').first()).toHaveText('Home');
  const lit = () => page.evaluate(() => { const s = getComputedStyle(document.activeElement!); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 2, s.outlineColor]; });
  await page.keyboard.press('Tab'); const [style, thick, colour] = await lit(); expect([style, thick]).toEqual(['solid', true]); expect(colour, 'not white on cream').not.toBe('rgb(255, 255, 255)');
  await page.goto('/'); await page.waitForSelector('body[data-state=ready]'); expect(await scheme()).toMatch(/only/);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); expect((await lit()).slice(0, 2)).toEqual(['solid', true]); }
});
