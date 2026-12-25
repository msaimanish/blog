import { expect, test, type Page } from '@playwright/test';
import { everything, open, reaches, state } from './helpers';

const engine = <T>(page: Page, f: (e: any) => T) => page.evaluate(`(${f})(window.playground.engine)`) as Promise<T>;

test('every place to find Manish online has its own object, and opens its own page', async ({ page }) => {
  await page.addInitScript(() => { (window as any).opened = []; window.open = u => { (window as any).opened.push(String(u)); return null; }; });
  await open(page, '#/contact'); await reaches(page, 'contact');
  const shapes = await engine(page, e => e.world.fleet.map((x: any) => { const n: number[] = []; x.f.traverse((o: any) => { if (o.isMesh && o.geometry && o !== x.f.hit) n.push(o.geometry.attributes.position.count); }); return n.join(); }));
  expect(shapes).toHaveLength(5); expect(new Set(shapes).size).toBe(5);
  await engine(page, e => { for (const x of e.world.fleet) { x.f.hit.userData.touch.tap(); } });
  const opened = await page.evaluate(() => (window as any).opened as string[]);
  ['github.com', 'linkedin.com', 'x.com', 'bsky.app', 'devpost.com'].forEach((host, i) => expect(opened[i]).toContain(host));
});
test('back closes the search instead of leaving the page', async ({ page }) => {
  await open(page, '#/work'); await reaches(page, 'work');
  const box = page.locator('#finder');
  await page.keyboard.press('/'); await expect(box).toHaveAttribute('open', ''); await page.goBack(); await expect(box).not.toHaveAttribute('open', '');
  expect(await state(page)).toMatchObject({ world: 'work' });
  await page.keyboard.press('/'); await expect(box).toHaveAttribute('open', ''); await page.keyboard.press('Escape'); await expect(box).not.toHaveAttribute('open', '');
  await expect.poll(() => page.evaluate(() => history.state)).toBeNull();
  // What was chosen in the search opens, and Back returns from there in one step.
  await everything(page); await page.keyboard.press('/'); await page.keyboard.type('toolkit'); await page.keyboard.press('Enter'); await reaches(page, 'toolkit');
  await page.goBack(); await reaches(page, 'work');
});
test('opening and closing the search in a hurry stays on the page', async ({ page }) => {
  await open(page, '#/work'); await reaches(page, 'work'); const box = page.locator('#finder');
  for (let i = 0; i < 8; i++) { await page.keyboard.press('/'); await page.keyboard.press('Escape'); }
  await page.waitForTimeout(600); await expect(box).not.toHaveAttribute('open', ''); expect(await page.evaluate(() => [location.hash, history.state, (window as any).playground.engine.frozen])).toEqual(['#/work', null, false]);
  await page.keyboard.press('/'); await expect(box).toHaveAttribute('open', ''); await page.waitForTimeout(200); await page.goBack(); await expect(box).not.toHaveAttribute('open', ''); expect(await state(page)).toMatchObject({ world: 'work' });
  // Closed by Back and opened again before the browser has reported it.
  await page.waitForTimeout(300); await page.keyboard.press('/'); await page.waitForTimeout(200);
  await page.evaluate(() => new Promise<void>(done => { addEventListener('popstate', () => { dispatchEvent(new KeyboardEvent('keydown', { key: '/' })); done(); }, { once: true }); history.back(); }));
  await expect(box).toHaveAttribute('open', ''); await page.waitForTimeout(200); await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => [location.hash, history.state, (window as any).playground.engine.frozen])).toEqual(['#/work', null, false]);
});
test('an open post names the tab', async ({ page }) => {
  await open(page, '#/notes/how-i-built-ghostnet/read'); await expect(page.locator('#reader')).toHaveAttribute('open', '', { timeout: 15_000 });
  await expect(page).toHaveTitle(/GHOSTNET/); await page.keyboard.press('Escape'); await expect(page).toHaveTitle('Blog | Manish');
});
test('a right click never follows anything', async ({ page }) => {
  await open(page); await page.waitForTimeout(2600);
  const b = (await page.locator('#labels button', { hasText: 'Work' }).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' }); await page.waitForTimeout(700);
  expect(await state(page)).toEqual({ world: 'cortex', stop: 'home', flying: false });
});
test('the portals and their names stay on screen, all the way round', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(2500);
  for (const [width, height] of [[1280, 720], [2300, 960], [844, 390]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(300);
    const far = await engine(page, e => {
      const c = e.world, V = c.exits[0].position.constructor; let far = 0; e.frozen = true; e.step(1 / 60);
      for (let k = 0; k < 36; k++) { c.angle = k / 36 * Math.PI / 3; c.extra = c.speed = 0; e.step(1 / 600); e.camera.updateMatrixWorld();
        for (const p of c.exits) { p.updateWorldMatrix(true, true); p.traverse((o: any) => { if (!o.isMesh || !o.visible || o === p.face || !o.geometry?.attributes?.position) return; o.geometry.computeBoundingBox(); const q = o.geometry.boundingBox; if (!isFinite(q.min.x) || q.max.x - q.min.x > 6) return;
          for (const x of [q.min.x, q.max.x]) for (const y of [q.min.y, q.max.y]) { const v = new V(x, y, 0).applyMatrix4(o.matrixWorld).project(e.camera); far = Math.max(far, v.x, Math.abs(v.y)); } }); } }
      e.frozen = false; return far;
    });
    expect(far, `${width}x${height}`).toBeLessThan(1.04); // the corners of a curved name's box are empty
  }
});
test('names in the scene wait for their typeface', async ({ page }) => {
  const widths = () => engine(page, e => e.worlds.get('contact').fleet.map((x: any) => +x.tag.scale.x.toFixed(3)));
  await open(page); await everything(page); const right = await widths();
  await page.route(/\.woff2/, async r => { await new Promise(f => setTimeout(f, 9000)); await r.continue(); });
  await page.context().clearCookies(); const cdp = await page.context().newCDPSession(page); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.reload(); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); await page.click('#quiet'); await everything(page);
  await expect.poll(widths, { timeout: 20_000 }).toEqual(right);
});
