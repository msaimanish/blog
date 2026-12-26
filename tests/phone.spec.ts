import { expect, test, type Page } from '@playwright/test';
import { aim, everything, misfits, open, reaches } from './helpers';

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
  const boxes = await page.evaluate(() => ['.line', '.choices'].map(q => { const n = document.querySelector('#gate ' + q)!, r = document.createRange(); r.selectNodeContents(n); const kids = n.children.length ? [...n.children].filter(c => c.tagName !== 'BR').map(c => c.getBoundingClientRect()) : [r.getBoundingClientRect()]; return { l: Math.min(...kids.map(k => k.left)), r: Math.max(...kids.map(k => k.right)), t: Math.min(...kids.map(k => k.top)), b: Math.max(...kids.map(k => k.bottom)) }; }));
  for (const b of boxes) { expect(b.l).toBeGreaterThanOrEqual(8); expect(b.r).toBeLessThanOrEqual(width - 8); }
  expect(boxes[0].b).toBeLessThanOrEqual(boxes[1].t); expect(boxes[1].b).toBeLessThanOrEqual(height);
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

const engine = <T>(page: Page, f: (e: any) => T) => page.evaluate(`(${f})(window.playground.engine)`) as Promise<T>;
for (const [name, width, height, dpr] of [['a phone', 390, 664, 3], ['an iPad', 820, 1106, 2], ['an iPad on its side', 1180, 746, 2]] as const) test(`the picture is sharp on ${name}`, async ({ browser }) => {
  const page = await (await browser.newContext({ baseURL: 'http://localhost:5198', viewport: { width, height }, deviceScaleFactor: dpr, isMobile: true, hasTouch: true })).newPage();
  await open(page);
  const drawn = await engine(page, e => ({ page: e.renderer.domElement.width / innerWidth, scene: e.post.target.width / innerWidth, least: e.coarsest() }));
  expect(drawn.page).toBeCloseTo(dpr, 1); expect(drawn.scene).toBeGreaterThanOrEqual(drawn.least - .02); expect(drawn.least).toBeGreaterThan(1.05);
  await page.context().close();
});
test('a battery saver never blurs the picture, and a slow phone gets a lighter one', async ({ page }) => {
  await open(page); await engine(page, e => e.worlds.size === 8); await page.waitForFunction(() => (window.playground as any).engine.worlds.size === 8, null, { timeout: 40_000 });
  const r = await engine(page, e => {
    const w = e.world, top = e.finest(); e.frozen = true;
    const run = (fps: () => number, readings: number) => { e.cap = top; w.ratio = top; w.settled = false; e.redraw(top); e.windows = 6; e.strain = e.calm = e.held = e.pending = e.slow = e.frames = 0; e.trial = null; e.spared = false; e.ease = -1; for (let i = 0; i < readings * 50; i++) e.adapt(1 / fps()); return { ratio: e.ratio, windows: e.windows }; };
    const saver = run(() => 30, 30), slow = run(() => Math.min(60, 60 * (top * .7 / e.ratio) ** 2), 30);
    return { top, saver, slow, least: e.coarsest() };
  });
  expect(r.saver).toEqual({ ratio: r.top, windows: 6 }); expect(r.slow.ratio).toBeLessThan(r.top * .9); expect(r.slow.ratio).toBeGreaterThanOrEqual(r.least - .01);
});
test('two fingers never move the scene, and one still does after', async ({ page }) => {
  await open(page); await page.waitForTimeout(2500); const c = await page.context().newCDPSession(page), touch = (type: string, touchPoints: object[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
  await touch('touchStart', [{ x: 120, y: 520, id: 1 }]); await touch('touchStart', [{ x: 120, y: 520, id: 1 }, { x: 280, y: 420, id: 2 }]);
  for (let i = 1; i < 10; i++) await touch('touchMove', [{ x: 120, y: 520 - i * 20, id: 1 }, { x: 280, y: 420 - i * 20, id: 2 }]);
  await touch('touchEnd', []); await page.waitForTimeout(1500); expect(await engine(page, e => [e.world.name, !!e.flight])).toEqual(['cortex', false]);
  await swipe(page, 0, -190); await reaches(page, 'work');
});
test('it begins again when the phone takes the graphics away', async ({ page }) => {
  await open(page, '#/about'); await reaches(page, 'about');
  const again = page.waitForEvent('load'); await engine(page, e => { e.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); }); await again;
  await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); expect(page.url()).toContain('#/about');
});
test('turning the portals with a finger is steady: no jumps, no swinging view, no picture slipping in its frame', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(3500);
  const r = await page.evaluate(() => {
    const e = (window as any).playground.engine, w = e.world, el = e.renderer.domElement, V = e.camera.position.constructor; e.frozen = true;
    const send = (type: string, x: number) => (type === 'pointerdown' ? el : window).dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: x, clientY: 330, button: 0, buttons: 1 }));
    // A finger's events come unevenly: some frames none, some several at once. Only every third portal is redrawn each frame, as on a real phone.
    const jumps = [5, 9, 0, 6, 4, 11, 0, 5], angle: number[] = [], yaw: number[] = [], last = new Map<string, number>(); let x = 340, slip = 0; e.windows = 2;
    for (let i = 0; i < 10; i++) e.step(1 / 60);
    send('pointerdown', x); for (let i = 0; i < 240; i++) e.step(1 / 60); // the test's own mouse click leaves the view leaning; let that settle
    for (let i = 0; i < 50; i++) {
      x -= jumps[i % 8]; if (jumps[i % 8]) send('pointermove', x); e.step(1 / 60); angle.push(w.angle); yaw.push(e.camera.getWorldDirection(new V()).x);
      for (const p of w.exits) { p.face.updateWorldMatrix(true, false); const u = p.face.material.uniforms, q = new V().applyMatrix4(u.uCapture.value.clone().multiply(u.uAnchor.value)).x; if (last.has(p.to)) slip = Math.max(slip, Math.abs(q - last.get(p.to)!)); last.set(p.to, q); }
    }
    send('pointerup', x); const speed = angle.slice(1).map((a, i) => Math.abs(a - angle[i])).slice(6), mean = speed.reduce((a, b) => a + b) / speed.length;
    return { turned: Math.abs(angle.at(-1)! - angle[0]), uneven: speed.slice(1).reduce((a, s, i) => a + Math.abs(s - speed[i]), 0) / (speed.length - 1) / mean, swing: Math.max(...yaw) - Math.min(...yaw), slip };
  });
  expect(r.turned).toBeGreaterThan(.8); expect(r.uneven).toBeLessThan(.3); expect(r.swing).toBeLessThan(.001); expect(r.slip).toBeLessThan(.01);
});
test('a slow swipe up leaves Home as surely as a quick one', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(1500); const c = await page.context().newCDPSession(page), touch = (type: string, touchPoints: object[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
  await touch('touchStart', [{ x: 206, y: 400 }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: 206, y: 400 - i * 19 }]); await page.waitForTimeout(130); } await touch('touchEnd', []);
  await reaches(page, 'work');
});
test('one swipe moves one stop, however long it is', async ({ page }) => {
  await open(page, '#/work'); await reaches(page, 'work'); await page.waitForTimeout(1200);
  await engine(page, e => { e.go(1); }); await expect.poll(() => engine(page, e => Math.abs(e.world.progress - 1) < .02)).toBe(true);
  const c = await page.context().newCDPSession(page), touch = (type: string, touchPoints: object[]) => c.send('Input.dispatchTouchEvent', { type, touchPoints } as never);
  for (const [from, by, to] of [[760, -23, 2], [120, 23, 1]]) {
    await touch('touchStart', [{ x: 206, y: from }]); for (let i = 1; i <= 28; i++) { await touch('touchMove', [{ x: 206, y: from + i * by }]); await page.waitForTimeout(30); } await touch('touchEnd', []);
    await page.waitForTimeout(1300); expect(await engine(page, e => Math.round(e.world.progress * 100) / 100)).toBeCloseTo(to, 1);
  }
});
for (const [width, height] of [[667, 375], [844, 390], [320, 568]]) test(`everything fits at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await open(page); expect(await misfits(page)).toEqual([]);
  const r = await page.evaluate(() => { const box = (s: string) => { const b = document.querySelector(s)!.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom }; }; return { hero: box('.hero .links'), where: box('.where'), sound: box('#sound'), find: box('.find') }; });
  expect(r.hero.r).toBeLessThanOrEqual(width); expect(r.hero.b).toBeLessThanOrEqual(height); expect(r.where.r).toBeLessThanOrEqual(r.find.l);
});
test('the way out of 3D is on every page of a phone, clear of the words, the sound and the stops', async ({ page }) => {
  await open(page); const bad: string[] = [];
  for (const w of ['work', 'contact']) {
    await page.evaluate(w => { location.hash = `#/${w}`; }, w); await reaches(page, w); await page.waitForTimeout(600); await page.evaluate(() => { const h = document.querySelector('#hint')!; h.textContent = 'Swipe up to keep going'; h.classList.add('on'); });
    bad.push(...await page.evaluate(w => { const box = (s: string) => document.querySelector(s)!.getBoundingClientRect(), k = box('.skip'); return ['.panel .inner', '#sound', '#rail', '.where', '#hint'].filter(s => { const c = box(s); return k.left < c.right && k.right > c.left && k.top < c.bottom && k.bottom > c.top; }).map(s => `${w} ${s}`).concat(k.width < 60 || k.left < 0 || k.bottom > innerHeight ? [`${w} size`] : []); }, w));
  }
  expect(bad).toEqual([]);
  await page.locator('.skip').tap(); await expect(page).toHaveURL(/\/classic\/contact\/$/);
});
