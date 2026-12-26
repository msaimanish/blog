import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { everything, open, reaches } from './helpers';

const blind = (page: Page, how: 'none' | 'slow') => page.addInitScript(how => {
  const get = HTMLCanvasElement.prototype.getContext as any;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, o?: any) { return /webgl/.test(type) && (how === 'none' || o?.failIfMajorPerformanceCaveat) ? null : get.call(this, type, o); } as any;
}, how);
const classic = (page: Page) => expect(page.locator('main.site-shell')).toBeVisible({ timeout: 15_000 });

test('one click leaves for the classic site, from the door and from any page, and one leads back', async ({ page }) => {
  await page.goto('/'); await page.locator('.leave a').click(); await classic(page); expect(new URL(page.url()).pathname).toBe('/classic/');
  await expect(page.getByRole('heading', { name: /been building/ })).toBeAttached();
  await page.getByRole('link', { name: '3D site' }).click(); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 });
  await open(page, '#/work'); await reaches(page, 'work'); await page.locator('.skip').click(); await classic(page); expect(page.url()).toMatch(/\/classic\/#projects$/);
});
for (const [from, to] of [['/', '/classic/'], ['/#/toolkit', '/classic/#toolkit'], ['/work/', '/classic/#projects'], ['/blog/#how-i-built-ghostnet', '/classic/blog/how-i-built-ghostnet/'], ['/contact', '/classic/contact/'], ['/blog', '/classic/blog/'], ['/blog/how-i-built-ghostnet/', '/classic/blog/how-i-built-ghostnet/'], ['/#/notes/how-i-built-ghostnet/read', '/classic/blog/how-i-built-ghostnet/']])
  test(`without WebGL, ${from} opens ${to}`, async ({ page }) => {
    await blind(page, 'none'); await page.goto(from); await classic(page); expect(page.url().replace(/^https?:\/\/[^/]+/, '')).toBe(to);
    await page.waitForTimeout(400); await expect(page.locator('.to-3d'), 'no way back to something it can’t show').toHaveCount(0);
  });
test('a browser that would draw by processor alone gets the classic site, and 3D if it insists', async ({ page }) => {
  await blind(page, 'slow'); await page.goto('/'); await classic(page);
  await page.getByRole('link', { name: '3D site' }).click(); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); expect(new URL(page.url()).pathname).toBe('/');
});
test('files that never arrive lead to the classic site', async ({ page }) => {
  await page.route(/\/assets\/index-.*\.js/, r => r.abort()); await page.goto('/#/about'); await classic(page); expect(page.url()).toMatch(/\/classic\/#about$/);
});
test('so does waiting twenty seconds for them', async ({ page }) => {
  await page.route(/\/assets\/index-.*\.js/, () => { /* never answered */ }); await page.goto('/', { waitUntil: 'commit' });
  await page.waitForTimeout(12_000); expect(new URL(page.url()).pathname, 'not too soon').toBe('/'); await expect(page.locator('.leave a'), 'and the way out is there from the start').toBeVisible(); await classic(page);
});
test('search engines are never sent away', async ({ browser }) => {
  const c = await browser.newContext({ userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }), page = await c.newPage(); await blind(page, 'none');
  await page.goto('/'); await page.waitForTimeout(3000); expect(new URL(page.url()).pathname).toBe('/'); await c.close();
});
test('the classic site is whole: every page, picture and link', async ({ page }) => {
  const missing: string[] = []; page.on('response', r => { if (r.url().includes('localhost') && r.status() >= 400) missing.push(r.url()); });
  await page.goto('/classic/'); await classic(page);
  for (const img of await page.locator('img').all()) { await img.scrollIntoViewIfNeeded(); await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0); }
  await page.getByRole('link', { name: 'Blog', exact: true }).click(); await expect(page).toHaveURL(/\/classic\/blog$/); await page.locator('a[href*="how-i-built-ghostnet"]').first().click();
  await expect(page.locator('.article-title')).toContainText('GHOSTNET'); await page.getByRole('link', { name: 'Contact', exact: true }).click(); await expect(page).toHaveURL(/\/classic\/contact$/);
  expect(missing).toEqual([]);
  expect(await (await page.request.get('/classic.txt')).text(), 'the data its links to Home load').not.toContain('<!doctype html');
});
test('the way back to 3D never covers the bar, the switch, the chat or the words, however far the page is scrolled', async ({ page }) => {
  test.setTimeout(90_000); const covered: string[] = [];
  for (const [width, height] of [[390, 780], [900, 700], [1319, 800], [1320, 800], [1440, 820], [1920, 1000]]) for (const path of ['', 'blog/', 'contact/', 'blog/how-i-built-ghostnet/']) {
    await page.setViewportSize({ width, height }); await page.goto(`/classic/${path}`); await page.waitForSelector('.to-3d');
    covered.push(...(await page.evaluate(async () => {
      const t = document.querySelector('.to-3d')!, bad = new Set<string>(), wide = innerWidth >= 1320;
      const look = (y: number) => { const a = t.getBoundingClientRect(); if (a.left < 0 || a.right > innerWidth) bad.add('off the side');
        // On narrower windows the words pass under the whole top row, bar and switch included.
        for (const x of document.querySelectorAll(`.nav-glass, .theme-toggle, .chat-launch${wide || getComputedStyle(t).position !== 'fixed' ? ', main :is(h1, h2, h3, p, a, button, img)' : ''}`)) { const c = x.getBoundingClientRect(); if (c.width && c.left < a.right && c.right > a.left && c.top < a.bottom && c.bottom > a.top && !(getComputedStyle(t).position !== 'fixed' && x.matches('.nav-glass, .theme-toggle, .chat-launch'))) bad.add(`${x.tagName}.${x.className} "${x.textContent!.trim().slice(0, 24)}" at ${y}`); } };
      for (const y of [0, 130, 1200, 1e6, 0]) { scrollTo({ top: y, behavior: 'instant' }); for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 40)); look(y); } }
      return [...bad];
    })).map(x => `${width} /${path} ${x}`));
  }
  expect(covered).toEqual([]);
});
test('the chat of the classic site is packed from its latest source, and answers', async () => {
  const { pack } = await import('../tools/chat.mjs' as string), made = readFileSync('api/chat.mjs', 'utf8');
  expect(await pack(), 'run npm run chat').toBe(made);
  const { POST } = await import('../api/chat.mjs' as string), r = await POST(new Request('http://localhost/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: 'What has Manish built?' }] }) }));
  expect(r.status).toBe(200); expect((await r.json()).message).toContain('NexCord');
});
test('Toolkit’s window has something in it from every place on the ring', async ({ page }) => {
  await open(page); await everything(page); await page.waitForTimeout(1500);
  const off = await page.evaluate(() => {
    const e = (window as any).playground.engine, w = e.world, V = e.camera.position.constructor, p = w.exits.find((x: any) => x.to === 'toolkit'), t = e.worlds.get('toolkit'), out: number[] = []; e.frozen = true;
    for (let k = 0; k < 12; k++) {
      w.angle = k / 12 * Math.PI * 2; for (let i = 0; i < 12; i++) e.step(1 / 60);
      e.beyond(p, t); e.far.updateMatrixWorld(); const a = p.getWorldPosition(new V()), d = -a.clone().applyMatrix4(e.camera.matrixWorldInverse).z, c = a.project(e.camera), R = p.radius * p.getWorldScale(new V()).x * e.camera.projectionMatrix.elements[5] / d;
      const b = t.clusters[0].group.getWorldPosition(new V()).applyMatrix4(e.far.matrixWorldInverse).applyMatrix4(e.camera.projectionMatrix); out.push(Math.hypot((b.x - c.x) * e.camera.aspect, b.y - c.y) / R);
    }
    return out;
  });
  for (const x of off) expect(x, 'distance from the middle of the window, 1 being its rim').toBeLessThan(.6);
});
test('on phones the classic site ends with its page, with no strip below for the way back', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true }), page = await c.newPage();
  for (const path of ['', 'blog/', 'contact/', 'blog/how-i-built-ghostnet/']) {
    await page.goto(`/classic/${path}`); await page.waitForSelector('.to-3d');
    const r = await page.evaluate(() => { const b = document.querySelector('.to-3d')!.getBoundingClientRect(), m = document.querySelector('main')!.getBoundingClientRect(); return { extra: document.documentElement.scrollHeight - Math.round(m.bottom + scrollY), inside: b.bottom <= m.bottom }; });
    expect(r, path).toEqual({ extra: 0, inside: true });
  }
  await c.close();
});
test('the way back opens the same page of the 3D site', async ({ page }) => {
  await page.goto('/classic/blog/how-i-built-ghostnet/'); await expect(page.locator('.to-3d')).toHaveAttribute('href', '/blog/how-i-built-ghostnet');
  await page.goto('/classic/contact/'); await page.locator('.to-3d').click(); await expect(page).toHaveURL(/[^c]\/contact$/); await reaches(page, 'contact');
});
for (const [width, height] of [[390, 780], [1024, 700], [1440, 820]]) test(`a link in a chat answer shows the part it leads to at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await page.route('**/api/chat', r => r.fulfill({ json: { message: '[See his experience](/#experience)' } }));
  await page.goto('/classic/'); await page.locator('.chat-launch').click(); await page.locator('.chat-starters button').first().click(); await page.locator('.chat-markdown a').click();
  await expect(page.locator('.chat-panel')).toHaveCount(0); await page.waitForTimeout(1200);
  const r = await page.evaluate(() => { const k = document.querySelector('#experience .section-kicker')!.getBoundingClientRect(), n = document.querySelector('.nav-glass')!.getBoundingClientRect(); return { under: k.top < n.bottom && k.left < n.right && k.right > n.left, top: k.top }; });
  expect(r.under, 'its heading is clear of the bar').toBe(false); expect(r.top).toBeLessThan(height / 2);
});
test('links in chat answers lead where they say, written out or not', async ({ page }) => {
  const drive = 'https://drive.google.com/file/d/abc_1/view', message = `Resume: ${drive}. [Site](https://www.msaimanish.tech) [Home](/) [Work](/#projects) [Blog](/#blog) [Post](https://www.msaimanish.tech/blog/how-i-built-ghostnet) [Classic](https://www.msaimanish.tech/classic) [${drive}](${drive})`;
  await page.route('**/api/chat', r => r.fulfill({ json: { message } })); await page.goto('/classic/'); await page.locator('.chat-launch').click(); await page.locator('.chat-starters button').first().click(); await page.waitForSelector('.chat-markdown a');
  expect(await page.locator('.chat-markdown a').evaluateAll(all => all.map(a => a.getAttribute('href')))).toEqual([drive, '/', '/classic/', '/classic/#projects', '/classic/blog', '/classic/blog/how-i-built-ghostnet', '/classic', drive]);
});
test('without JavaScript there is a way to the classic site, and posts can be read', async ({ browser }) => {
  const c = await browser.newContext({ javaScriptEnabled: false }), page = await c.newPage();
  await page.goto('/'); await expect(page.locator('.gate')).toBeHidden(); await page.getByRole('link', { name: 'Open the classic site' }).click(); expect(new URL(page.url()).pathname).toBe('/classic/');
  await page.goto('/blog/how-i-built-ghostnet/'); await expect(page.getByRole('heading', { name: /GHOSTNET/ }).first()).toBeVisible(); await expect(page.getByRole('link', { name: 'Open the classic site' })).toHaveAttribute('href', '/classic/blog/how-i-built-ghostnet/'); await c.close();
});
test('a wrong address leads somewhere', async ({ page }) => {
  await page.goto('/404.html'); await expect(page.getByRole('link', { name: 'Go Home' })).toHaveAttribute('href', '/'); await expect(page.getByRole('link', { name: 'Classic site' })).toBeVisible();
});
