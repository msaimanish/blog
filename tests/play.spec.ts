import { expect, test, type Page } from '@playwright/test';
import { everything, open, reaches } from './helpers';
import { finds, gauges } from '../src/content/finds';
import { projects } from '../src/content/portfolio';

const where = (page: Page, what: string) => page.evaluate(what => { const e = (window as any).playground.engine, v = new Function('w', `return ${what}`)(e.world).getWorldPosition(e.camera.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; }, what);
const spot = (page: Page) => page.evaluate(() => { const e = (window as any).playground.engine, v = e.world.stops[e.index].focus.clone().project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; });
const block = (page: Page) => page.evaluate(() => { const f = (window as any).playground.engine.world.frozen[0]; return { x: f.position.x, z: f.position.z, homeX: f.home.x, homeZ: f.home.z, pace: f.pace }; });

test('a block of ice follows the hand, slides on, shows its speed, and drifts home', async ({ page }, info) => {
  test.skip(info.project.name === 'phone'); await open(page); await page.waitForTimeout(3600);
  const at = await where(page, 'w.frozen[0].ice'); await expect(page.locator('#gauges b').first()).toHaveText('54 of 54');
  await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(150); await page.mouse.down();
  for (let i = 1; i <= 10; i++) { await page.mouse.move(at.x - i * 6, at.y + i * 8); await page.waitForTimeout(16); }
  await page.waitForTimeout(90); const held = await where(page, 'w.frozen[0].ice'); expect(Math.hypot(held.x - at.x + 60, held.y - at.y - 80)).toBeLessThan(60);
  for (let i = 1; i <= 8; i++) { await page.mouse.move(at.x - 60 + i * 14, at.y + 80); await page.waitForTimeout(16); }
  await page.mouse.up(); await expect(page.locator('#gauges b').first()).toHaveText(/^\d+\.\d\d m\/s$/);
  const thrown = await block(page); expect(thrown.pace).toBeGreaterThan(.6);
  await page.mouse.move(20, 300); await expect.poll(async () => { const b = await block(page); return Math.hypot(b.x - b.homeX, b.z - b.homeZ); }, { timeout: 25_000 }).toBeLessThan(.15);
  await expect(page.locator('#gauges b').first()).toHaveText('54 of 54'); await reaches(page, 'cortex');
});
test('blocks never leave the lake or the view, however hard they are thrown', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(() => {
    const e = (window as any).playground.engine, w = e.world; e.frozen = true; let worst = 0, broken = 0;
    for (let n = 0; n < 24; n++) { w.frozen.forEach((f: any, i: number) => f.shove(Math.sin(n * 2.1 + i) * 14, Math.cos(n * 1.7 + i * 2) * 14)); for (let k = 0; k < 20; k++) { e.step(1 / 30); for (const f of w.frozen) { if (!f.visible) continue; const v = f.position.clone(); f.getWorldPosition(v).project(e.camera); if (!Number.isFinite(v.x + v.y)) broken++; worst = Math.max(worst, Math.abs(v.x)); } } }
    e.frozen = false; return { worst, broken };
  });
  expect(out.broken).toBe(0); expect(out.worst).toBeLessThan(1.02);
});
test('the numbers beside the ice are the ones each project recorded', () => {
  const proof = (slug: string) => (projects.find(p => p.artwork === slug) as { proof?: string }).proof ?? '';
  expect(proof('nexcord')).toContain('54 simulated scenarios, every one ended as expected'); expect(gauges.nexcord[0]).toBe('54 of 54');
  expect(proof('invoice-reviewer')).toMatch(/four known errors.*all four once the matches were confirmed/); expect(gauges['invoice-reviewer'].join(' ')).toBe('4 of 4 errors found, once matches were confirmed');
  expect(proof('ghostnet')).toContain('1,000 malformed messages'); expect(gauges.ghostnet[0]).toBe('1,000');
});
test('every hidden fact belongs to a stop that exists, and a second tap tells it', async ({ page }) => {
  const errors = await open(page, 'milestones#pay'); await everything(page);
  const stops = await page.evaluate(() => [...(window as any).playground.engine.worlds.values()].flatMap((w: any) => w.stops.map((s: any) => `${w.name}/${s.id}`)));
  for (const f of finds) if (f.at) expect(stops, f.id).toContain(f.at);
  await reaches(page, 'milestones', 'pay'); await page.waitForTimeout(900); const at = await spot(page), tap = () => page.viewportSize()!.width < 600 ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y);
  await tap(); await page.waitForTimeout(300); await expect(page.locator('#aside')).not.toHaveClass(/on/);
  await tap(); await expect(page.locator('#aside')).toHaveClass(/on/); await expect(page.locator('#aside')).toContainText('tPay learned from more than 3,000 images.'); await expect(page.locator('#aside small')).toHaveText(/^1 of \d+ found$/);
  const box = (await page.locator('#aside').boundingBox())!, bar = (await page.locator('.resume').boundingBox())!, view = page.viewportSize()!;
  expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(view.width); expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  expect(errors).toEqual([]);
});
test('touching all six letters tells the whole name, and the last find is thanked once', async ({ page }) => {
  await page.addInitScript(ids => localStorage.setItem('found', JSON.stringify(ids)), finds.map(f => f.id).filter(id => id !== 'name'));
  await open(page); await page.waitForTimeout(2600);
  for (let i = 0; i < 6; i++) { const at = await where(page, `w.lettering.letters[${i}].mesh.children[0]`); if (page.viewportSize()!.width < 600) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y); }
  await expect(page.locator('#aside')).toContainText('Sai Manish Reddy M'); await expect(page.locator('#aside small')).toContainText('the last one');
});
test('the clock changes city and back', async ({ page }, info) => {
  await open(page, info.project.name === 'phone' ? 'contact' : ''); const b = page.locator('[data-city]:visible').first(); await expect(b).toHaveText(/Hyderabad, India \d\d:\d\d IST/);
  await b.click(); await expect(b).toHaveText(/Toronto, Canada \d\d:\d\d E[SD]T/); await b.click(); await expect(b).toHaveText(/Hyderabad, India \d\d:\d\d IST/);
});
test('the letters of the line under the name swell near the pointer and settle back', async ({ page }) => {
  const errors = await open(page), line = page.locator('#hero p'), phone = page.viewportSize()!.width < 600;
  const said = 'I build things, break things, learn new things, and occasionally make something cool.';
  await expect(line.locator('.sr-only')).toHaveText(said); expect(await line.locator('[aria-hidden]').evaluate(e => e.textContent)).toBe(said);
  await page.waitForTimeout(3000); const box = (await line.boundingBox())!, at = { x: box.x + box.width * .3, y: box.y + box.height * .4 };
  const swollen = () => line.evaluate(p => [...p.querySelectorAll<HTMLElement>('.word span')].map(l => { const m = l.style.transform.match(/scale\((.*)\)/); return m ? Number(m[1]) : 1; }));
  if (phone) await line.evaluate((_, p) => document.querySelector('#scene')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: p.x, clientY: p.y, pointerType: 'touch', pointerId: 7, isPrimary: true })), at); else await page.mouse.move(at.x, at.y, { steps: 5 });
  await expect.poll(async () => Math.max(...await swollen())).toBeGreaterThan(1.15);
  expect((await swollen()).filter(s => s === 1).length, 'only the letters nearby').toBeGreaterThan(30);
  const now = (await line.boundingBox())!; expect(Math.abs(now.height - box.height), 'the lines do not reflow').toBeLessThan(1);
  if (phone) await page.evaluate(() => document.querySelector('#scene')!.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch', pointerId: 7, isPrimary: true }))); else await page.mouse.move(20, 300);
  await expect.poll(async () => Math.max(...await swollen())).toBe(1); await reaches(page, 'cortex'); expect(errors).toEqual([]);
});
test('with reduced motion the line under the name stays still', async ({ page }, info) => {
  test.skip(info.project.name === 'phone'); await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.waitForTimeout(1500);
  const box = (await page.locator('#hero p').boundingBox())!; await page.mouse.move(box.x + 60, box.y + 20, { steps: 4 }); await page.waitForTimeout(400);
  expect(await page.locator('#hero .word span[style*=scale]').count()).toBe(0); await expect(page.locator('#hero p')).toHaveCSS('opacity', '1');
});
