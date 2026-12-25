import { expect, test, type Page } from '@playwright/test';
import { aim, misfits, open, reaches } from './helpers';

async function swipe(page: Page, dx: number, dy: number, from?: { x: number; y: number }) {
  const touch = await page.context().newCDPSession(page), { width, height } = page.viewportSize()!, { x, y } = from ?? { x: width / 2, y: height * .45 };
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 8, y: y + dy * i / 8 }] }); await page.waitForTimeout(16); }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
test('swiping moves on and back', async ({ page }) => {
  await open(page, '#/about');
  await reaches(page, 'about'); await expect(page.locator('#gate')).toBeHidden();
  const index = () => page.evaluate(() => (window.playground as { engine: { index: number } }).engine.index);
  await swipe(page, 0, -140); await expect.poll(index).toBe(1);
  await page.waitForTimeout(1200);
  await swipe(page, 0, 140); await expect.poll(index).toBe(0);
});
test('portals open with a tap, and Resume is in reach', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(3200);
  const at = await aim(page, 'Work'); await page.touchscreen.tap(at.x, at.y);
  await reaches(page, 'work');
  await expect(page.locator('.resume')).toBeInViewport();
});
test('swiping in from the opening leaves the opening behind', async ({ page }) => {
  await page.goto('/'); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 });
  await page.waitForTimeout(600); await swipe(page, 0, -150);
  await reaches(page, 'cortex'); await expect(page.locator('#gate')).toBeHidden();
});
for (const [width, height] of [[412, 839], [360, 640]]) test(`words fit at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await open(page);
  expect(await misfits(page)).toEqual([]);
});
test('the ice breaks with a tap and leads to its project', async ({ page }) => {
  await open(page); await page.waitForTimeout(3600);
  const at = await page.evaluate(() => { const e = (window as any).playground.engine, v = e.world.frozen[2].ice.getWorldPosition(e.camera.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; });
  await page.touchscreen.tap(at.x, at.y); await reaches(page, 'work', 'ghostnet');
});
for (const [width, height] of [[412, 839], [360, 640], [320, 568]]) test(`the opening fits at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await page.goto('/'); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); await page.waitForTimeout(1500);
  const boxes = await page.evaluate(() => ['.line', '.dare', '.choices'].map(q => { const n = document.querySelector('#gate ' + q)!, r = document.createRange(); r.selectNodeContents(n); const kids = n.children.length ? [...n.children].filter(c => c.tagName !== 'BR').map(c => c.getBoundingClientRect()) : [r.getBoundingClientRect()]; return { l: Math.min(...kids.map(k => k.left)), r: Math.max(...kids.map(k => k.right)), t: Math.min(...kids.map(k => k.top)), b: Math.max(...kids.map(k => k.bottom)) }; }));
  for (const b of boxes) { expect(b.l).toBeGreaterThanOrEqual(8); expect(b.r).toBeLessThanOrEqual(width - 8); }
  expect(boxes[1].b).toBeLessThanOrEqual(boxes[2].t); expect(boxes[2].b).toBeLessThanOrEqual(height);
});
test('a swipe up on Home leads to Work, wherever it begins', async ({ page }) => {
  await open(page); await page.waitForTimeout(2500);
  const button = (await page.locator('#hero .button').boundingBox())!, starts = [{ x: 40, y: 420 }, { x: 206, y: 260 }, { x: button.x + 40, y: button.y + 20 }];
  for (const from of starts) { await swipe(page, 20, -190, from); await reaches(page, 'work'); await page.evaluate(() => (window as any).playground.engine.travel('cortex')); await reaches(page, 'cortex'); await page.waitForTimeout(1200); }
});
for (const [width, height] of [[390, 664], [360, 640], [412, 839]]) test(`Home keeps its parts apart at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await open(page); await page.waitForTimeout(2500);
  const gap = await page.evaluate(() => {
    const e = (window as any).playground.engine, w = e.world; let top = Infinity, low = -Infinity, high = Infinity;
    const y = (v: any) => (.5 - v.project(e.camera).y / 2) * innerHeight;
    w.lettering.traverse((o: any) => { if (!o.isMesh || !o.geometry) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; top = Math.min(top, y(o.localToWorld(b.max.clone()))); });
    // Follow the orbit all the way round, names included.
    e.frozen = true; for (let i = 0; i < 90; i++) { e.step(1); for (const p of w.exits) p.word.traverse((o: any) => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; for (const c of [b.min, b.max]) { const at = y(o.localToWorld(c.clone())); low = Math.max(low, at); high = Math.min(high, at); } }); }
    return { below: top - low, above: high - document.querySelector('.top')!.getBoundingClientRect().bottom };
  });
  expect(gap.below).toBeGreaterThan(-4); expect(gap.above).toBeGreaterThan(-4);
  const [links, hint] = [(await page.locator('#hero .links').boundingBox())!, (await page.locator('#hint').boundingBox())!];
  expect(links.y + links.height).toBeLessThanOrEqual(hint.y + 2);
});
