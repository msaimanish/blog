import { expect, test } from '@playwright/test';
import { aim, jump, misfits, open, reaches, state, type Handle } from './helpers';

test('scrolling walks through a world and out of its portal', async ({ page }) => {
  const errors = await open(page, '#/toolkit');
  await reaches(page, 'toolkit');
  for (let i = 0; i < 90 && (await state(page)).world === 'toolkit'; i++) { await page.mouse.wheel(0, 140); await page.waitForTimeout(90); }
  await reaches(page, 'milestones');
  expect(errors).toEqual([]);
});
test('one notch of a mouse wheel is enough to move on, and back', async ({ page }) => {
  await open(page, '#/work');
  const index = () => page.evaluate(() => (window.playground as Handle).engine.index);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 100); await expect.poll(index).toBe(1);
  await page.waitForTimeout(1300);
  await page.mouse.wheel(0, -100); await expect.poll(index).toBe(0);
  await page.waitForTimeout(600); expect(await index()).toBe(0);
});
test('portals on the hub can be clicked, by name and by picture', async ({ page }) => {
  await open(page);
  await page.waitForTimeout(2600);
  let at = await aim(page, 'Work'); await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(400);
  at = await aim(page, 'Work'); await page.mouse.click(at.x, at.y);
  await reaches(page, 'work');
  await expect(page).toHaveURL(/#\/work$/);
  await page.keyboard.press('Escape');
  await reaches(page, 'cortex');
  await page.waitForTimeout(500);
  // The orbit turns, so ask where the picture is now, and hover first: that holds it still.
  const spot = () => page.evaluate(() => { const e = (window as any).playground.engine, p = e.world.exits.find((x: any) => x.to === 'work'), v = p.getWorldPosition(p.position.clone()).project(e.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (.5 - v.y * .5) * innerHeight }; });
  at = await spot(); await page.mouse.move(at.x, at.y, { steps: 4 }); await page.waitForTimeout(400);
  at = await spot(); await page.mouse.click(at.x, at.y);
  await reaches(page, 'work');
});
test('the keyboard does everything', async ({ page }) => {
  await open(page, '#/work');
  await reaches(page, 'work');
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(500);
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => page.evaluate(() => (window.playground as Handle).engine.index)).toBe(1);
  await page.keyboard.press('Escape');
  await reaches(page, 'cortex');
});
test('links, back and forward land in the right place', async ({ page }) => {
  await open(page, '#/work/ghostnet');
  await reaches(page, 'work', 'ghostnet');
  await expect(page.locator('#panel')).toContainText('GHOSTNET');
  await jump(page, 'contact');
  await reaches(page, 'contact');
  await page.goBack(); await reaches(page, 'work', 'ghostnet');
  await page.goForward(); await reaches(page, 'contact');
});
test('posts open over the scene and close again', async ({ page }) => {
  await open(page, '#/notes');
  await reaches(page, 'notes');
  await page.keyboard.press('ArrowDown');
  await page.locator('#panel [data-read]').first().click();
  await expect(page.locator('#reader h1')).toBeVisible();
  expect((await page.locator('#reader article').innerText()).length).toBeGreaterThan(800);
  await page.keyboard.press('Escape');
  await expect(page.locator('#reader')).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window.playground as Handle).engine.frozen)).toBe(false);
});
test('the text view is a Tab away, holds everything and closes again', async ({ page }) => {
  await open(page, '#/work');
  await page.locator('[data-text]').focus(); await page.keyboard.press('Enter');
  for (const words of ['GHOSTNET', 'SIFSentinel', 'Curiosity, with', 'Agentic AI', 'EduHacks', 'Thinking out', 'Find me']) await expect(page.locator('#text')).toContainText(words);
  await page.click('[data-text]');
  await expect(page.locator('#text')).toBeHidden();
});
test('the top bar holds where you are, search and Resume on Drive', async ({ page }) => {
  await open(page, '#/work/ghostnet');
  await expect(page.locator('nav')).toHaveCount(0);
  await expect(page.locator('#where')).toHaveText(/^Work\d+ of 11$/);
  await expect(page.locator('.find')).toBeVisible();
  const resume = page.locator('.resume');
  await expect(resume).toHaveAttribute('href', 'https://drive.google.com/file/d/1NwHeAfLlHy0C4XLX3pwSqAOSp6fMOiTP/view');
  await expect(resume).toHaveAttribute('target', '_blank');
});
test('music plays, moves the picture, and can be switched off', async ({ page }) => {
  await open(page, '#/work', '#enter');
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'true');
  const loud = () => page.evaluate(() => { const { player: p } = window.playground as Handle; return p.ctx?.state === 'running' && p.levels.bass + p.levels.mid > .05; });
  await expect.poll(loud, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press('m');
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(() => page.evaluate(() => (window.playground as Handle).player.ctx!.state)).toBe('suspended');
});
test('reduced motion fades between worlds', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '#/work');
  await jump(page, 'about');
  await expect.poll(async () => (await state(page)).world, { timeout: 2500 }).toBe('about');
});
test('without WebGL there is still a site', async ({ page }) => {
  await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return /webgl/.test(kind) ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...rest); } as typeof get; });
  await page.goto('/');
  await page.click('#fallback');
  await expect(page.locator('#text')).toContainText('GHOSTNET');
  await expect(page.locator('#text-contact')).toBeAttached();
});
for (const [width, height] of [[1440, 900], [1024, 600], [920, 700]]) test(`words fit at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await open(page);
  expect(await misfits(page)).toEqual([]);
});
for (const [width, height] of [[931, 1180], [1440, 900], [768, 1024], [360, 640]]) test(`the tagline fits at ${width}x${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await open(page);
  await expect(page.locator('#hero')).toHaveClass(/on/);
  await page.waitForTimeout(300);
  const [words, links] = [(await page.locator('#hero p').boundingBox())!, (await page.locator('#hero .links').boundingBox())!];
  expect(words.x).toBeGreaterThanOrEqual(0);
  expect(words.x + words.width).toBeLessThanOrEqual(width);
  expect(links.y + links.height).toBeLessThan(height - 40);
});

test('the opening invites people in, and leaves the introduction to the home page', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 });
  const gate = page.locator('#gate'); await expect(gate.locator('.line')).toHaveText(/^\s*Step\s+inside\.\s*$/);
  // Two words and two buttons, nothing more to read.
  expect((await gate.innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(6);
  await expect(gate).not.toContainText('Manish'); await expect(gate).not.toContainText('Hello');
  expect((await state(page)).world).toBe('threshold');
  await expect.poll(() => page.evaluate(() => (window as any).playground.engine.world.door.open)).toBeGreaterThan(.95);
  // The brain that gathers in the doorway is the one you arrive at: nothing resets on the way in.
  await page.click('#quiet');
  await reaches(page, 'cortex');
  expect(await page.evaluate(() => (window as any).playground.engine.world.brain.material.uniforms.uForm.value)).toBeGreaterThan(.5);
  await expect(page.locator('#gate')).toBeHidden();
  expect(page.url()).not.toContain('threshold');
});

test('the portals turn evenly, and stop under the pointer', async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(() => {
    const e = (window as any).playground.engine, w = e.world, turn = () => { const a = w.angle; for (let i = 0; i < 60; i++) e.step(1 / 60); return w.angle - a; };
    e.frozen = true; for (let i = 0; i < 300; i++) e.step(1 / 30);
    const free = [turn(), turn(), turn()]; w.exits[2].hoverGoal = 1; turn(); turn();
    return { free, held: turn() };
  });
  for (const x of seen.free) expect(x).toBeCloseTo(.085, 3);
  expect(seen.held).toBeLessThan(.001);
});

test('only the object being read is on show', async ({ page }) => {
  await open(page, '#/work/ghostnet');
  await reaches(page, 'work', 'ghostnet');
  const shown = await page.evaluate(() => {
    const e = (window as any).playground.engine; e.frozen = true; for (let i = 0; i < 90; i++) e.step(1 / 30);
    return e.world.items.map((x: any) => x.figure.visible && x.figure.here > .5);
  });
  expect(shown.filter(Boolean)).toHaveLength(1);
});

test('addresses from the previous site still open the right thing', async ({ page, request }) => {
  await page.goto('/blog/how-i-built-ghostnet');
  await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); await page.click('#quiet');
  await expect(page.locator('dialog[open] article h1')).toContainText('GHOSTNET', { timeout: 30_000 });
  expect(page.url()).toContain('/#/notes/how-i-built-ghostnet/read');
  await page.goto('/contact'); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); await page.click('#quiet');
  await reaches(page, 'contact');
  await page.goto('/blog'); await page.waitForSelector('body[data-state=ready]', { timeout: 30_000 }); await page.click('#quiet');
  await reaches(page, 'notes');
  const map = await (await request.get('/sitemap.xml')).text(), links = [...map.matchAll(/<loc>https:\/\/www\.msaimanish\.tech(.*?)<\/loc>/g)].map(m => m[1]);
  expect(links).toHaveLength(8);
  // The local server only finds a folder's own page with a slash at the end; Vercel finds it either way.
  for (const link of links) expect(await (await request.get(link.replace(/\/?$/, '/'))).text()).toContain(`<link rel="canonical" href="https://www.msaimanish.tech${link}"`);
});
test('shared links carry a title, a description and a picture', async ({ request }) => {
  const post = await (await request.get('/blog/how-i-built-ghostnet/')).text();
  expect(post).toContain('<meta property="og:title" content="How I Built GHOSTNET');
  expect(post).toContain('<meta property="og:type" content="article"');
  expect(post).toMatch(/<noscript><article><h1>[\s\S]{1500,}<\/noscript>/);
  const picture = await request.get('/og.jpg'); expect(picture.headers()['content-type']).toBe('image/jpeg');
});
