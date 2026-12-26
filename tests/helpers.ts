import { expect, type Page } from '@playwright/test';

type Handle = { engine: { world: { name: string; end: number; progress: number; stops: { id: string; panel?: string }[] }; index: number; goal: number; flight: unknown; frozen: boolean; step(dt: number): void }; player: { on: boolean; ctx: AudioContext | null; levels: Record<string, number> } };
declare global { interface Window { playground: unknown } }

/** True at the opening, which only a first visit to Home gets. Anything else is already inside. */
export async function entered(page: Page) { await page.waitForSelector('body:is([data-state=ready], [data-state=open])', { timeout: 30_000 }); return page.evaluate(() => document.body.dataset.state === 'ready'); }
export async function open(page: Page, hash = '', button = '#quiet') {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/' + hash);
  if (await entered(page)) await page.click(button); else if (button === '#enter') await page.click('#sound');
  // Everyone walks in through the doorway first.
  await expect.poll(async () => { const s = await state(page); return s.flying ? 'flying' : s.world; }, { timeout: 20_000 }).not.toMatch(/threshold|flying/);
  return errors;
}
/** Where a portal's name is right now: the orbit never stops, so aim like a hand would. */
export async function aim(page: Page, name: string) { const b = (await page.locator('#labels button', { hasText: name }).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }
/** Follow a link to another world. */
export const jump = (page: Page, place: string) => page.evaluate(p => { location.hash = `#/${p}`; }, place);
export const state = (page: Page) => page.evaluate(() => { const e = (window.playground as Handle | undefined)?.engine; return e?.world ? { world: e.world.name, stop: e.world.stops[e.index].id, flying: !!e.flight } : { world: 'loading', stop: '', flying: false }; });
export const reaches = (page: Page, world: string, stop?: string) => expect.poll(async () => { const s = await state(page); return s.flying ? 'flying' : stop ? `${s.world}/${s.stop}` : s.world; }, { timeout: 15_000 }).toBe(stop ? `${world}/${stop}` : world);

/** The other worlds are built while the visitor looks around. */
export const everything = (page: Page) => page.waitForFunction(() => (window.playground as any).engine?.worlds.size === ('direct' in document.documentElement.dataset ? 7 : 8), null, { timeout: 40_000 });

/** Visit every stop and report words that leave the screen or run under the controls. */
export async function misfits(page: Page) {
  await everything(page);
  return page.evaluate(async () => {
    const bad: string[] = [], { engine: e } = window.playground as Handle, worlds = (e as unknown as { worlds: Map<string, Handle['engine']['world']> }).worlds;
    const ui = document.querySelector<HTMLElement>('#panel')!, inner = ui.querySelector<HTMLElement>('.inner')!;
    e.frozen = true;
    for (const w of worlds.values()) for (const s of w.stops as { id: string; side: string; panel?: string }[]) {
      if (!s.panel) continue;
      ui.className = `panel ${s.side} on`; inner.innerHTML = s.panel;
      const r = inner.getBoundingClientRect(), top = document.querySelector('.top')!.getBoundingClientRect().bottom - 1, sound = document.querySelector('#sound')!.getBoundingClientRect();
      if (r.top < top || r.left < 0 || r.right > innerWidth || inner.scrollWidth > inner.clientWidth + 1) bad.push(`${w.name}/${s.id} top ${Math.round(r.top)} right ${Math.round(r.right)}`);
      if (r.bottom > sound.top && r.top < sound.bottom && r.right > sound.left && r.left < sound.right || r.bottom > innerHeight) bad.push(`${w.name}/${s.id} bottom ${Math.round(r.bottom)}`);
    }
    return bad;
  });
}
export type { Handle };
