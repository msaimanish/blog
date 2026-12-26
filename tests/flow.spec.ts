import { expect, test, type Page } from '@playwright/test';
import { everything, open, reaches, state } from './helpers';

/** Step the scene by hand, so times are the site's own and not this machine's. */
const film = <T,>(page: Page, run: string) => page.evaluate(src => { const e = (window as any).playground.engine; e.frozen = true; const V = e.camera.position.constructor; return new Function('e', 'V', src)(e, V); }, run) as Promise<T>;

test('scrolling on from Home goes to the portal where it shows, wherever it is on the ring', async ({ page }) => {
  const errors = await open(page); await everything(page); await page.waitForTimeout(1500);
  const r = await film<{ from: number; path: number[]; crossed: number; done: number }[]>(page, `
    const off = p => { const q = p.getWorldPosition(new V()).project(e.camera); return Math.hypot(q.x * e.camera.aspect, q.y); };
    return [.3, 2, 3.6, 5].map(angle => {
      if (e.world.name !== 'cortex') e.travel('cortex'); for (let i = 0; i < 400; i++) e.step(1 / 60);
      const w = e.world, work = w.exits[0], path = []; w.angle = angle; w.speed = 0; for (let i = 0; i < 3; i++) e.step(1 / 60);
      const from = off(work); w.lead(); let t = 0, crossed = 0;
      while (t < 6) { e.step(1 / 60); t += 1 / 60; if (e.world !== w && !crossed) crossed = t; if (e.flight && e.flight.phase === 'out') path.push(off(e.flight.portal)); if (crossed && !e.flight) break; }
      return { from, path, crossed, done: t };
    });`);
  for (const { from, path, crossed, done } of r) {
    expect(Math.abs(path[0] - from), 'no jump as it sets off').toBeLessThan(.04);
    for (let i = 1; i < path.length; i++) expect(path[i] - path[i - 1], 'only ever nearer the middle').toBeLessThan(.012);
    expect(path.at(-1), 'in the middle on the way through').toBeLessThan(.03);
    expect(crossed).toBeLessThan(1.15); expect(done).toBeLessThan(2.3);
  }
  expect(errors).toEqual([]);
});

test('scrolling back from the start of a page backs out through its own portal', async ({ page }) => {
  await open(page, '#/about'); await everything(page); await page.waitForTimeout(1200);
  const r = await film<{ phases: string[]; portal: string; showed: boolean; crossed: number; done: number }>(page, `
    for (let i = 0; i < 200; i++) e.step(1 / 60); e.travel('cortex'); const from = e.world, phases = [], portal = e.flight.portal.to; let t = 0, crossed = 0, showed = false;
    while (t < 6 && e.flight) { if (!phases.includes(e.flight.phase)) phases.push(e.flight.phase); e.step(1 / 60); t += 1 / 60; if (e.world !== from && !crossed) { crossed = t; const q = e.flight.portal.getWorldPosition(new V()).project(e.camera); showed = Math.hypot(q.x, q.y) < .1; } }
    return { phases, portal, showed, crossed, done: t };`);
  expect(r.phases).toEqual(['pull', 'rise']); expect(r.portal).toBe('about'); expect(r.showed).toBe(true); expect(r.crossed).toBeLessThan(.7); expect(r.done).toBeLessThan(1.8);
});

test('a page answers scrolling before the arrival has finished', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(1200);
  const r = await film<{ early: boolean; goal: number; at: number; jump: number }>(page, `
    e.travel('work'); while (!(e.flight?.phase === 'in' && e.flight.t > .35)) e.step(1 / 60);
    e.frozen = false; e.nudge(1); e.frozen = true; const early = !!e.flight, goal = e.goal; let jump = 0, was = e.camera.position.clone(), v = null;
    for (let i = 0; i < 240; i++) { e.step(1 / 60); const d = e.camera.position.distanceTo(was); if (v !== null) jump = Math.max(jump, Math.abs(d - v)); v = d; was.copy(e.camera.position); }
    return { early, goal, at: e.world.progress, jump };`);
  expect(r.early).toBe(true); expect(r.goal).toBeGreaterThan(.9); expect(r.at).toBeCloseTo(1, 1); expect(r.jump, 'and the view never lurches').toBeLessThan(.2);
});

test('the site is set in its own typefaces, in the page and in 3D', async ({ page }) => {
  await open(page, '#/work'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => ({ h: getComputedStyle(document.querySelector('#panel h2')!).fontFamily, p: getComputedStyle(document.body).fontFamily, ready: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')) }));
  expect(r.h).toMatch(/^"?Google Sans Flex Rounded/); expect(r.p).toMatch(/^"?Google Sans Variable/); expect(r.ready).toEqual(expect.arrayContaining(['Google Sans Flex Rounded', 'Google Sans Variable']));
});

test('the last place asked for in mid-flight is the one that opens, and only once', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(1000);
  await page.evaluate(() => { location.hash = '#/work'; }); await page.waitForTimeout(250);
  await page.evaluate(() => { location.hash = '#/about'; }); await page.waitForTimeout(60); await page.evaluate(() => { location.hash = '#/contact'; });
  await reaches(page, 'contact'); await page.waitForTimeout(2500); expect((await state(page)).world).toBe('contact'); expect(page.url()).toContain('#/contact');
});
