import { expect, test, type Page } from '@playwright/test';
import { aim, everything, jump, open, reaches, state } from './helpers';

const ready = async (page: Page, hash = '') => { await page.goto('/' + hash); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); };
const inside = async (page: Page, world: string) => {
  await reaches(page, world);
  await expect(page.locator('#gate')).toBeHidden(); await expect(page.locator('#gate')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('body')).toHaveAttribute('data-state', 'open');
};
const brain = (page: Page) => page.evaluate(() => { const e = (window as any).playground.engine, v = e.world.brain.getWorldPosition(e.camera.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; });

test('scrolling in from the opening leaves the opening behind', async ({ page }) => {
  await ready(page); await page.mouse.move(600, 300);
  for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60); }
  await inside(page, 'cortex');
  await page.waitForTimeout(700); await page.mouse.wheel(0, -400); await page.waitForTimeout(400);
  expect((await state(page)).world).toBe('cortex');
});
test('a key walks in', async ({ page }) => {
  await ready(page); await page.keyboard.press('ArrowDown'); await inside(page, 'cortex');
});
test('nothing is needed from other servers', async ({ page }) => {
  const outside: string[] = []; page.on('request', r => { if (/^http/.test(r.url()) && !r.url().includes('localhost')) outside.push(r.url()); });
  await open(page); expect(outside).toEqual([]);
});
for (const [width, height] of [[1440, 900], [1024, 700], [820, 1180]]) test(`the name stays put wherever the pointer goes at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await open(page); await page.waitForTimeout(3000);
  for (const [x, y] of [[width - 60, 30], [10, 10], [width - 5, height - 5], [5, height - 5]]) {
    await page.mouse.move(x, y); await page.waitForTimeout(1300);
    const seen = await page.evaluate(() => {
      const e = (window as any).playground.engine, n = e.world.lettering; let l = 9, r = -9; n.updateWorldMatrix(true, true);
      for (const { mesh: m } of n.letters) { const b = m.geometry.boundingBox; for (const px of [b.min.x, b.max.x]) for (const py of [b.min.y, b.max.y]) for (const pz of [b.min.z, b.max.z]) { const v = b.min.clone().set(px, py, pz).applyMatrix4(m.matrixWorld).project(e.camera); l = Math.min(l, v.x); r = Math.max(r, v.x); } }
      const h = document.querySelector('#hero')!.getBoundingClientRect(); return { l: (l * .5 + .5) * innerWidth, r: (r * .5 + .5) * innerWidth, hl: h.left, hr: h.right };
    });
    expect(seen.l, `left edge, pointer at ${x},${y}`).toBeGreaterThan(8); expect(seen.hl).toBeGreaterThan(8);
    expect(seen.r).toBeLessThan(width); expect(seen.hr).toBeLessThan(width);
  }
});
test('clicking the brain shocks it red and stirs the stock', async ({ page }) => {
  await open(page); await page.waitForTimeout(1500);
  // The tape's position wraps at every candle, so add up its steps.
  await page.evaluate(() => { const b = (window as any).playground.engine.world.brain, was = b.tick; let last = b.phase; b.run = 0; b.tick = function (...a: unknown[]) { was.apply(b, a); b.run += (b.phase - last + 1) % 1; last = b.phase; }; });
  const read = () => page.evaluate(() => { const w = (window as any).playground.engine.world; return { phase: w.brain.run, energy: w.brain.energy, flare: w.flare.material.uniforms.uP.value }; });
  const a = await read(); await page.waitForTimeout(1000); const b = await read();
  expect(b.phase - a.phase, 'the tape runs on its own').toBeGreaterThan(1);
  const at = await brain(page); await page.mouse.move(at.x, at.y, { steps: 3 }); await page.mouse.click(at.x, at.y); await page.waitForTimeout(350);
  const c = await read(); expect(c.energy).toBeGreaterThan(.5); expect(c.flare).toBeGreaterThan(.2);
  await page.waitForTimeout(650); expect((await read()).phase - c.phase, 'and races after a shock').toBeGreaterThan(2.5);
});
test('what moves inside every portal is drawn every frame', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(1500);
  const n = await page.evaluate(() => {
    const e = (window as any).playground.engine, count: Record<string, number> = {}; e.frozen = true; e.windows = 6;
    for (const p of e.world.exits) { const was = p.capture; p.capture = function (...a: unknown[]) { count[p.to] = (count[p.to] ?? 0) + 1; return was.apply(p, a); }; }
    for (let i = 0; i < 30; i++) e.step(1 / 60); return Object.values(count);
  });
  expect(n).toEqual([30, 30, 30, 30, 30, 30]);
});
test('the portrait parts around the pointer, scatters on a click and heals', async ({ page }) => {
  await open(page, '#/about'); await page.waitForTimeout(800);
  const at = await page.evaluate(() => { const e = (window as any).playground.engine, v = e.world.portrait.mesh.getWorldPosition(e.camera.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; });
  const moved = () => page.evaluate(() => (window as any).playground.engine.world.portrait.moved);
  await page.mouse.move(at.x - 60, at.y); await page.mouse.move(at.x, at.y, { steps: 8 }); await expect.poll(moved).toBeGreaterThan(.08);
  await page.mouse.click(at.x, at.y); await expect.poll(moved, { intervals: [60] }).toBeGreaterThan(.4);
  await page.mouse.move(1250, 700); await expect.poll(moved, { timeout: 12_000 }).toBeLessThan(.01);
});
test('every model answers a tap in its own way', async ({ page }) => {
  await open(page); await everything(page);
  const still = await page.evaluate(() => {
    const e = (window as any).playground.engine, dull: string[] = []; let n = 0; e.frozen = true;
    for (const w of e.worlds.values()) w.scene.traverse((f: any) => {
      if (!Array.isArray(f.parts) || !f.parts.length || !('since' in f)) return; n++;
      const pose = (s: number) => { for (const p of f.parts) p(5, 0, s); let out = ''; f.traverse((o: any) => { out += [...o.position.toArray(), o.quaternion.x, o.quaternion.y, o.quaternion.z, ...o.scale.toArray()].map((x: number) => x.toFixed(3)); }); return out; };
      if ([.2, .45, .8].every(s => pose(s) === pose(99))) dull.push(w.name + ':' + (f.kind ?? f.uuid));
    });
    return { n, dull };
  });
  expect(still.n).toBeGreaterThan(15); expect(still.dull).toEqual([]);
});
test('only what is on show can be pointed at', async ({ page }) => {
  await open(page, '#/work/ghostnet'); await reaches(page, 'work', 'ghostnet'); await page.waitForTimeout(900);
  const found = new Set<string>();
  for (let y = 120; y < 700; y += 95) for (let x = 60; x < 1260; x += 150) { await page.mouse.move(x, y); await page.waitForTimeout(24); found.add(await page.evaluate(() => (window as any).playground.engine.hovered?.userData.touch.label ?? '')); }
  found.delete(''); expect([...found]).toEqual(['GHOSTNET']);
});
test('the portals turn again after the pointer leaves the window', async ({ page }) => {
  await open(page); await page.waitForTimeout(2600);
  const at = await aim(page, 'Work'); await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(300);
  await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave')));
  expect(await page.evaluate(() => (window as any).playground.engine.hovered)).toBeNull();
});
test('search finds posts, projects and pages', async ({ page }) => {
  await open(page); await page.keyboard.press('/');
  const box = page.locator('#finder'); await expect(box).toBeVisible();
  await expect(box.locator('[aria-current=page]')).toContainText('Home');
  await page.keyboard.type('conformal zzz'); await expect(box.locator('.found')).toContainText('No matches');
  await box.locator('input').fill('nexcord'); await expect(box.locator('.on')).toContainText('NexCord');
  await page.keyboard.press('Enter'); await expect(box).toBeHidden(); await reaches(page, 'work', 'nexcord');
  await page.click('.find'); await box.locator('input').fill('matplotlib'); await box.getByRole('button', { name: /First.*Matplotlib/i }).first().click();
  await expect(page.locator('#reader h1')).toContainText('Matplotlib');
});
test('the Blog page searches posts only', async ({ page }) => {
  await open(page, '#/notes'); await page.getByRole('button', { name: 'Search posts' }).click();
  await expect(page.locator('#finder [data-hit]')).toHaveCount(5); await expect(page.locator('#finder h2')).toHaveText(['Posts']);
});
test('a post has its own address, and Back closes it', async ({ page }) => {
  await open(page, '#/notes/how-i-built-ghostnet/read');
  await expect(page.locator('#reader h1')).toContainText('GHOSTNET', { timeout: 10_000 });
  await page.locator('#reader nav button').first().click(); await expect(page.locator('#reader h1')).not.toContainText('GHOSTNET');
  await page.keyboard.press('Escape'); await expect(page.locator('#reader')).toBeHidden(); await expect(page).toHaveURL(/\/blog#/);
  await page.keyboard.press('ArrowDown'); await page.locator('#panel [data-read]').first().click(); await expect(page).toHaveURL(/\/blog\/[a-z-]+$/);
  await page.goBack(); await expect(page.locator('#reader')).toBeHidden(); expect((await state(page)).world).toBe('notes');
});
test('every portal is named in solid letters, with nothing painted behind them', async ({ page }) => {
  await open(page);
  // A name turns over to the other side of its rim as the portal passes the brain, so wait for a moment when none is turning.
  await expect.poll(() => page.evaluate(() => (window as any).playground.engine.world.exits.filter((p: any) => p.word.shown > .9 && p.word.visible).length), { timeout: 6000, intervals: [100] }).toBe(6);
  for (const b of await page.locator('#labels button').all()) { await expect(b).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)'); expect((await b.textContent())!.length).toBeGreaterThan(3); }
  await page.locator('#labels button').first().focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe('none');
});
const block = (page: Page, i: number) => page.evaluate(i => { const e = (window as any).playground.engine, v = e.world.frozen[i].ice.getWorldPosition(e.camera.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; }, i);
test('a block of ice names its project, breaks at a click, and leads there', async ({ page }) => {
  await open(page); await page.waitForTimeout(3600);
  for (const i of [0, 1, 2]) { const at = await block(page, i); await page.mouse.move(at.x, at.y, { steps: 4 }); await expect(page.locator('#hint')).toContainText(['NexCord', 'Invoice', 'GHOSTNET'][i], { ignoreCase: true }); }
  const at = await block(page, 1); await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(150); await page.mouse.click(at.x, at.y); await page.waitForTimeout(250);
  expect(await page.evaluate(() => { const f = (window as any).playground.engine.world.frozen[1]; return { ice: f.ice.visible, chips: f.chips.visible }; })).toEqual({ ice: false, chips: true });
  await reaches(page, 'work', 'invoice-reviewer');
  await page.keyboard.press('Escape'); await reaches(page, 'cortex'); await page.waitForTimeout(600);
  await expect.poll(() => page.evaluate(() => (window as any).playground.engine.world.frozen[1].ice.visible), { timeout: 8000 }).toBe(true);
});
test('breaking the ice never pulls a visitor back who has already left', async ({ page }) => {
  await open(page); await page.waitForTimeout(3600);
  const at = await block(page, 0); await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(150); await page.mouse.click(at.x, at.y);
  await page.evaluate(() => { location.hash = '#/about'; }); await reaches(page, 'about'); await page.waitForTimeout(1500);
  expect(await state(page)).toMatchObject({ world: 'about', flying: false });
});
test('the doorway has no second name hiding behind the first', async ({ page }) => {
  await ready(page); expect(await page.evaluate(() => (window as any).playground.engine.world.door.word)).toBeNull();
});
test('drifting balls trail the pointer instead of snapping to it', async ({ page }) => {
  await ready(page); await page.mouse.move(100, 300); await page.waitForTimeout(1500);
  // The wake they follow must lag well behind a quick move, and still arrive.
  const seen = await page.evaluate(() => {
    const e = (window as any).playground.engine, u = e.world.scene.children.find((o: any) => o.isPoints).material.uniforms, gap = () => u.uWakeD.value.angleTo(u.uRayD.value); e.frozen = true;
    e.renderer.domElement.dispatchEvent(new PointerEvent('pointermove', { clientX: 1100, clientY: 400, bubbles: true, pointerId: 1 }));
    for (let i = 0; i < 12; i++) e.step(1 / 60); const early = gap(); for (let i = 0; i < 240; i++) e.step(1 / 60); return { early, late: gap() };
  });
  expect(seen.early).toBeGreaterThan(.1); expect(seen.late).toBeLessThan(.02);
});
test('one notch of the wheel leaves Home for Work', async ({ page }) => {
  await open(page); await page.waitForTimeout(500);
  await page.mouse.wheel(0, 100); await reaches(page, 'work');
});
test('a page asked for before it is ready still opens', async ({ page }) => {
  // Hold every page's own code back for a while, as a slow connection would.
  await page.route(/assets\/contact-.*\.js/, async r => { await new Promise(d => setTimeout(d, 4000)); await r.continue(); });
  await open(page); await jump(page, 'contact'); await reaches(page, 'contact');
});
test('walking in before the world is ready works, and happens once', async ({ page }) => {
  // The brain is the heavy part of Home: hold its first step back.
  await page.addInitScript(() => { const real = window.setTimeout; let held = true; (window as any).release = () => { held = false; }; window.setTimeout = ((f: any, ms: number, ...a: any[]) => ms === 12 && held ? real(function wait() { held ? real(wait, 50) : f(...a); }, 50) : real(f, ms, ...a)) as any; });
  await ready(page);
  await page.click('#quiet'); await expect(page.locator('.wait')).toHaveText('Opening'); await expect(page.locator('.wait')).toBeVisible();
  await page.evaluate(() => (window as any).release()); await inside(page, 'cortex');
});
test('the name holds still while the brain beats', async ({ page }) => {
  await open(page);
  const [calm, beat] = await page.evaluate(() => {
    const e = (window as any).playground.engine; e.frozen = true;
    const shot = (kick: number) => { e.on.audio = () => ({ bass: 0, mid: 0, high: 0, kick, note: 0 }); e.step(0); return JSON.stringify([e.world.lettering.letters.map((l: any) => l.mesh.scale.toArray()), e.post.u.uGlow.value]); };
    return [shot(0), shot(1)];
  });
  expect(beat).toBe(calm);
});
test('the search shows every page through its window, lights the ones that match, and goes there', async ({ page }) => {
  await open(page); await page.waitForFunction(() => (window as any).playground.engine.pictures.size === 7, null, { timeout: 40_000 });
  await page.click('.find'); const doors = page.locator('#finder [data-door]');
  await expect(doors).toHaveCount(7); await expect(page.locator('#finder [data-door] canvas')).toHaveCount(7);
  await page.keyboard.type('nexcord'); await expect(page.locator('[data-door=work]')).toContainText('match'); await expect(page.locator('[data-door=contact]')).toHaveClass(/dim/);
  await page.keyboard.press('Escape'); await expect(page.locator('#finder')).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as any).playground.engine.frozen)).toBe(false);
  await page.click('.find'); await page.click('[data-door=toolkit]'); await reaches(page, 'toolkit');
});
test('all six portals open on arrival, showing their places, before those have loaded', async ({ page }) => {
  await page.route(/assets\/(work|about|toolkit|milestones|notes|contact)-.*\.js/, async r => { await new Promise(d => setTimeout(d, 6000)); await r.continue().catch(() => {}); });
  await open(page);
  await expect.poll(() => page.evaluate(() => (window as any).playground.engine.world.exits.map((p: any) => p.open > .9 && p.face.material.uniforms.uGlimpse.value > .9)), { timeout: 2500 }).toEqual(Array(6).fill(true));
  expect(await page.evaluate(() => (window as any).playground.engine.worlds.size)).toBe(2);
});
test('search closes the way it opened, can be called back, and keeps results that stay', async ({ page }) => {
  await open(page); const box = page.locator('#finder'); await page.click('.find'); await box.locator('input').fill('re');
  await box.locator('[data-hit]').first().waitFor();
  const kept = await page.evaluate(() => { const q = (s: string) => [...document.querySelectorAll<HTMLElement>(s)], input = document.querySelector<HTMLInputElement>('#finder input')!, before = new Map(q('[data-hit]').map(b => [b.querySelector('b')!.textContent, b])); input.value = 'react'; input.dispatchEvent(new Event('input', { bubbles: true })); const same = q('[data-hit]').filter(b => before.has(b.querySelector('b')!.textContent)); return { same: same.length, kept: same.filter(b => before.get(b.querySelector('b')!.textContent) === b).length }; });
  expect(kept.same).toBeGreaterThan(0); expect(kept.kept).toBe(kept.same);
  // Every result is listed once, whatever is typed.
  for (const word of ['a', 'e', 'python']) { await box.locator('input').fill(word); const n = await box.locator('[data-hit]').count(); expect(await box.locator('[data-hit]').evaluateAll(l => new Set(l.map(b => b.id)).size)).toBe(n); expect(n).toBeGreaterThan(0); }
  await page.keyboard.press('Escape'); await expect(box).toHaveClass(/closing/);
  await page.evaluate(() => document.querySelector<HTMLElement>('.find')!.click()); await page.waitForTimeout(500); await expect(box).toBeVisible(); await expect(box).not.toHaveClass(/closing/);
  await page.keyboard.press('Escape'); await expect(box).toBeHidden(); await expect.poll(() => page.evaluate(() => (window as any).playground.engine.frozen)).toBe(false);
});
