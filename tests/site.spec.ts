import { expect, test } from '@playwright/test';
import { getPosts } from '../lib/blog';

const site = 'https://www.msaimanish.tech';
const posts = getPosts();

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
});

for (const { slug } of posts) {
  test(`mobile article layout: ${slug}`, async ({ page }) => {
    await page.goto('/blog/' + slug);
    await expect(page.locator('h1')).toHaveCount(1);
    const art = await page.locator('.reading-head canvas').boundingBox();
    const title = await page.locator('.article-title').boundingBox();
    expect(art!.y + art!.height).toBeLessThanOrEqual(title!.y);
    const body = await page.locator('.article-content').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    const heading = page.locator('.article-content h2').first();
    expect(await heading.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(body);
    await expect(heading).toHaveCSS('font-weight', '700');
  });
}

test('the clock clears the chat button before scrolling', async ({ page }) => {
  await page.goto('/');
  const clock = page.locator('.hero time');
  await expect(clock).toContainText('IST');
  for (const width of [320, 375, 430, 450]) {
    await page.setViewportSize({ width, height: 812 });
    const time = await clock.boundingBox();
    const button = await page.locator('.chat-launch').boundingBox();
    expect(time!.x + time!.width).toBeLessThanOrEqual(button!.x);
  }
});

test('public pages have canonical URLs and both preview tags', async ({ page, request }) => {
  const image = await request.get('/opengraph-image');
  expect(image.headers()['content-type']).toContain('image/png');
  const png = await image.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  for (const path of ['/', '/blog', '/contact', ...posts.map(p => '/blog/' + p.slug)]) {
    await page.goto(path);
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', path === '/' ? site : site + path);
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(page.locator(selector)).toHaveAttribute('content', /^https:\/\/www\.msaimanish\.tech\/opengraph-image/);
    }
    if (path === '/contact') {
      await expect(page).toHaveTitle('Contact | Manish');
      await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /Get in touch/);
    }
  }
  for (const path of ['/missing-page', '/blog/missing-post']) {
    await page.goto(path);
    await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
  }
});

test('sitemap dates follow post metadata', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const post of posts) {
    expect(xml).toContain(`<loc>${site}/blog/${post.slug}</loc>\n<lastmod>${post.updated || post.date}</lastmod>`);
  }
  expect(xml).not.toContain('/blog/first-notes');
});

test('chat keeps local links in the tab and displays API errors', async ({ page }) => {
  await page.goto('/');
  await page.locator('.chat-launch').click();
  await page.getByText('What has Manish built?').click();
  await expect(page.locator('body')).not.toContainText(/StoryPop|print-ready books|album renders/i);
  const projects = page.getByRole('link', { name: 'Explore all projects' });
  await expect(projects).toHaveAttribute('href', '/#projects');
  expect(await projects.getAttribute('target')).toBeNull();
  await expect(page.getByRole('link', { name: 'See his experience' })).toHaveAttribute('href', '/#experience');
  await expect(page.locator('#experience article').first()).toContainText('AI Intern · Smartshopz LLP');
  await expect(page.locator('.chat-markdown a[href^="https://"]').first()).toHaveAttribute('target', '_blank');
  await page.route('**/api/chat', route => route.fulfill({ status: 429, json: { message: 'Please wait 42 seconds.' } }));
  await page.getByLabel('Your question').fill('More details?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('.chat-retry')).toContainText('Please wait 42 seconds.');
});

test('two worker failure notifications start one local renderer', async ({ page }) => {
  await page.addInitScript(() => {
    class FailedWorker {
      onerror?: (event: Event) => void;
      onmessage?: (event: MessageEvent) => void;
      terminate() {}
      postMessage() {
        const { onerror, onmessage } = this;
        queueMicrotask(() => {
          onerror?.(new Event('error'));
          onmessage?.(new MessageEvent('message', { data: null }));
        });
      }
    }
    Object.defineProperty(window, 'Worker', { value: FailedWorker });
    const proto = HTMLCanvasElement.prototype;
    proto.getContext = new Proxy(proto.getContext, {
      apply(target, canvas, args) {
        if (args[0] === 'webgl2' && !canvas.isConnected) {
          const root = document.documentElement;
          root.dataset.attempts = String(Number(root.dataset.attempts || 0) + 1);
        }
        return Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto('/blog/raid-relay-twitch-hackathon');
  await expect(page.locator('html')).toHaveAttribute('data-attempts', '1');
});
