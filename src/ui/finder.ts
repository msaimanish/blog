import type { World } from '../engine/world';
import { day, posts } from '../content/posts';
import { reduced } from '../engine/shared';
import { glimpse } from '../content/windows';
import { MAP, ORDER, type Place } from '../worlds/map';

type Entry = { group: 'Pages' | 'Posts' | 'Work' | 'About' | 'Toolkit' | 'Milestones' | 'Contact'; title: string; note: string; text: string; tags: string; run: () => void };
type Act = { opened(): void; closed(back: boolean, then?: () => void): void; go(place: Place, stop?: number): void; read(slug: string): void; worlds(): Iterable<World>; here(): string | undefined; picture(name: string): HTMLCanvasElement | undefined; still(): HTMLCanvasElement | undefined; pause(on: boolean): void };

export const memory = (key: string) => {
  let set = new Set<string>(); try { set = new Set(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { /* private window */ }
  return { has: (x: string) => set.has(x), get size() { return set.size; }, add(x: string) { if (set.has(x)) return; set.add(x); try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* private window */ } } };
};
/** What this visitor has already seen, kept in their own browser. */
export const seen = memory('seen-worlds'), readPosts = memory('read-posts');

const safe = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const words = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.replace(/<(\/(p|h\d|li)|br)[^>]*>/g, ' $&'); t.content.querySelectorAll('h2, h3, .links').forEach((x, i) => { if (x.matches('.links') || !i) x.remove(); }); return t.content.textContent!.replace(/\s+/g, ' ').trim(); };
const prose = (md: string) => md.replace(/```[\s\S]*?```/g, ' ').replace(/!\[.*?\]\(.*?\)/g, ' ').replace(/\[(.*?)\]\(.*?\)/g, '$1').replace(/<[^>]+>/g, ' ').replace(/[#>*_`|]+/g, ' ').replace(/\s+/g, ' ').trim();
const told = new Map<string, string>(), written = (p: (typeof posts)[number]) => { let t = told.get(p.slug); if (t === undefined) told.set(p.slug, t = `${p.summary} ${prose(p.body)}`); return t; };
const pattern = (terms: string[]) => new RegExp(`(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
const mark = (s: string, terms: string[]) => terms.length ? s.split(pattern(terms)).map((x, i) => i % 2 ? `<mark>${safe(x)}</mark>` : safe(x)).join('') : safe(s);

/** One box that finds any page, project or post, and says where you are. */
export class Finder {
  private box = document.querySelector<HTMLDialogElement>('#finder')!;
  private input = this.box.querySelector('input')!;
  private list = this.box.querySelector<HTMLElement>('.found')!;
  private doors = this.box.querySelector<HTMLElement>('.doors')!;
  private all: Entry[] = []; private shown: Entry[] = []; private at = 0; private only: 'Posts' | null = null;

  constructor(private act: Act) {
    this.doors.innerHTML = (['cortex', ...ORDER] as Place[]).map((id, i) => `<button type="button" data-door="${id}" style="--n:${i};--a:${MAP[id].a};--b:${MAP[id].b}${glimpse(id) ? `;--pic:url('${glimpse(id)}')` : ''}"><i></i><b>${MAP[id].title}</b><small></small></button>`).join('');
    this.doors.addEventListener('click', e => { const to = (e.target as HTMLElement).closest<HTMLElement>('[data-door]'); if (to) this.shut(() => this.act.go(to.dataset.door as Place)); });
    this.box.addEventListener('cancel', e => { e.preventDefault(); this.shut(); });
    this.box.addEventListener('close', () => { if (this.box.open) return; // opened again before this was reported
      this.stay();
      const { back, then } = this; this.back = false; this.then = undefined; this.act.pause(false); this.act.closed(back, then); });
    this.input.addEventListener('input', () => this.search());
    this.box.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); this.pick(this.at + (e.key === 'ArrowDown' ? 1 : -1), true); }
      else if (e.key === 'Enter' && e.target === this.input) { e.preventDefault(); this.choose(this.at); }
    });
    // On phones the keyboard covers the results: leave room to scroll past it, and put it away once they are being read.
    window.visualViewport?.addEventListener('resize', () => this.box.style.setProperty('--keys', `${Math.max(0, innerHeight - visualViewport!.height)}px`));
    this.list.addEventListener('touchmove', () => { if (document.activeElement === this.input) this.input.blur(); }, { passive: true });
    this.box.addEventListener('click', e => {
      const t = e.target as HTMLElement, hit = t.closest<HTMLElement>('[data-hit]');
      if (hit) this.choose(Number(hit.dataset.hit)); else if (t === this.box || t.closest('.shut')) this.shut();
    });
    // Results sliding under a resting pointer aren't a choice.
    this.list.addEventListener('pointermove', e => { if (!e.movementX && !e.movementY) return; const hit = (e.target as HTMLElement).closest<HTMLElement>('[data-hit]'); if (hit) this.pick(Number(hit.dataset.hit)); });
  }

  private closing = 0;
  /** Called off: it is open again, or already gone. */
  private stay() { clearTimeout(this.closing); this.closing = 0; this.box.classList.remove('closing'); }
  get isOpen() { return this.box.open; }
  /** Closed by the browser's Back. */
  hide() { this.back = true; this.shut(); }
  private back = false; private then?: () => void;
  open(only: 'Posts' | null = null) {
    const again = this.box.open; if (again) { if (!this.closing) return; this.stay(); }
    this.back = false; this.then = undefined;
    this.only = only; this.index();
    const what = only ? 'Search posts' : 'Search posts, projects and pages';
    this.input.value = ''; this.input.placeholder = innerWidth < 600 && !only ? 'Search' : what; this.input.setAttribute('aria-label', what);
    // It opens like a portal, out of the button that called it.
    const from = document.querySelector('.find')!.getBoundingClientRect(), x = from.width ? from.x + from.width / 2 : innerWidth / 2, y = from.width ? from.y + from.height / 2 : 0;
    this.box.style.setProperty('--x', `${x}px`); this.box.style.setProperty('--y', `${y}px`); this.box.style.setProperty('--r', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40}px`);
    this.box.classList.toggle('posts', !!only);
    this.rows.clear(); this.list.replaceChildren(); this.light.className = 'light'; this.search();
    const still = again ? null : this.act.still(); if (still) { still.className = 'scene'; this.box.querySelector('.scene')?.remove(); this.box.querySelector('.desk')!.prepend(still); }
    this.act.pause(true); this.act.opened(); if (!again) this.box.showModal(); this.input.focus({ preventScroll: true });
    this.pick(0);
  }

  /** More pages have finished loading. */
  refresh() { if (!this.box.open) { setTimeout(() => { if (!this.box.open) this.index(); }, 200); return; } const at = this.at; this.index(); this.search(); this.pick(at); }

  private shut(then?: () => void) {
    this.then = then ?? this.then; if (this.closing) return;
    this.act.pause(false); this.box.classList.add('closing'); this.input.blur();
    this.closing = window.setTimeout(() => this.box.close(), reduced.matches ? 0 : 250);
  }

  /** The words of a page never change, so they are only read out once. */
  private read = new Map<string, string>();
  private words(panel: string) { let t = this.read.get(panel); if (t === undefined) this.read.set(panel, t = words(panel)); return t; }
  private index() {
    const here = this.act.here();
    const pages = (['cortex', ...ORDER] as Place[]).map((id): Entry => ({ group: 'Pages', title: MAP[id].title, note: id === here ? 'You are here' : seen.has(id) ? 'Visited' : '', text: '', tags: '', run: () => this.act.go(id) }));
    const notes = posts.map((p): Entry => ({ group: 'Posts', title: p.title, note: `${day(p.date)} / ${p.minutes} min read${readPosts.has(p.slug) ? ' / Read' : ''}`, text: written(p), tags: p.tags.join(' '), run: () => this.act.read(p.slug) }));
    const rest: Entry[] = [];
    for (const w of this.act.worlds()) {
      if (w.name === 'notes') continue;
      w.stops.forEach((s, i) => { if (s.panel && s.id !== 'intro') rest.push({ group: w.title as Entry['group'], title: s.label, note: '', text: this.words(s.panel), tags: '', run: () => this.act.go(w.name as Place, i) }); });
    }
    this.all = [...pages, ...notes, ...rest];
  }

  private search() {
    const terms = this.input.value.toLowerCase().split(/\s+/).filter(Boolean), pool = this.only ? this.all.filter(e => e.group === this.only) : this.all;
    if (!terms.length) this.shown = pool.filter(e => e.group === 'Posts'); // the windows above are the pages
    else {
      const scored = pool.map(e => {
        const title = e.title.toLowerCase(), tags = e.tags.toLowerCase(), text = e.text.toLowerCase();
        let score = 0;
        for (const t of terms) {
          const s = title.startsWith(t) ? 12 : title.includes(' ' + t) ? 9 : title.includes(t) ? 6 : tags.includes(t) ? 5 : text.includes(' ' + t) ? 2 : text.includes(t) ? 1 : 0;
          if (!s) return { e, score: 0 };
          score += s;
        }
        return { e, score };
      }).filter(x => x.score);
      this.matches = scored.map(x => x.e);
      // Keep groups together, the best match's group first.
      const best = new Map<string, number>(); for (const x of scored) best.set(x.e.group, Math.max(best.get(x.e.group) ?? 0, x.score));
      this.shown = scored.sort((a, b) => best.get(b.e.group)! - best.get(a.e.group)! || a.e.group.localeCompare(b.e.group) || b.score - a.score).slice(0, 14).map(x => x.e);
    }
    this.windows(terms);
    this.show(terms);
    this.list.scrollTop = 0; this.pick(0);
  }
  private rows = new Map<string, HTMLElement>(); private light = Object.assign(document.createElement('i'), { className: 'light' });
  /** Results that stay slide to their new place, and new ones fade in, so the eye never loses its spot. */
  private show(terms: string[]) {
    const was = new Map<HTMLElement, number>(), top = () => this.list.getBoundingClientRect().top, still = reduced.matches || !this.box.open;
    if (!still) { const t = top(); for (const row of this.rows.values()) was.set(row, row.getBoundingClientRect().top - t); }
    const rows = new Map<string, HTMLElement>(), sections: HTMLElement[] = [];
    const keep = (key: string, make: () => HTMLElement) => { const row = this.rows.get(key) ?? make(); rows.set(key, row); return row; };
    let group = '';
    this.shown.forEach((e, i) => {
      if (e.group !== group) { group = e.group; const s = document.createElement('section'); s.append(keep(`# ${group}`, () => Object.assign(document.createElement('h2'), { textContent: e.group }))); sections.push(s); }
      const row = keep(`${group}/${e.title}`, () => Object.assign(document.createElement('button'), { type: 'button' }));
      const html = `<b>${mark(e.title, terms)}</b>${e.note ? `<small>${safe(e.note)}</small>` : ''}${this.quote(e, terms)}`;
      if (row.innerHTML !== html) row.innerHTML = html;
      row.id = `hit-${i}`; row.dataset.hit = String(i); if (e.note === 'You are here') row.setAttribute('aria-current', 'page');
      sections.at(-1)!.append(row);
    });
    if (!sections.length) { const p = document.createElement('p'); p.textContent = `No matches for “${this.input.value.trim()}”. Try a tool, a project or a topic.`; this.list.replaceChildren(p); }
    else this.list.replaceChildren(this.light, ...sections);
    this.rows = rows; if (still) return;
    const t = top(), ease = 'cubic-bezier(.2, .75, .2, 1)', all = [...rows.values()], now = all.map(row => { row.getAnimations().forEach(a => a.cancel()); return row.getBoundingClientRect().top - t; });
    all.forEach((row, i) => {
      const from = was.get(row);
      if (from === undefined) row.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 220, easing: ease });
      else if (Math.abs(from - now[i]) > 1) row.animate([{ translate: `0 ${from - now[i]}px` }, { translate: '0 0' }], { duration: 300, easing: ease });
    });
  }
  /** The words around the first match, when the title alone doesn't explain it. */
  private quote(e: Entry, terms: string[]) {
    if (!terms.length || !e.text || terms.every(t => e.title.toLowerCase().includes(t))) return '';
    const at = Math.max(0, Math.min(...terms.map(t => e.text.toLowerCase().indexOf(t)).filter(i => i >= 0), e.text.length)); if (at === e.text.length) return '';
    const from = at < 50 ? 0 : e.text.indexOf(' ', at - 45) + 1;
    return `<span>${from ? '…' : ''}${mark(e.text.slice(from, from + 130).replace(from + 130 < e.text.length ? /\s+\S*$/ : /$/, ''), terms)}${from + 130 < e.text.length ? '…' : ''}</span>`;
  }
  private pick(i: number, scroll = false) {
    if (!this.shown.length) { this.input.removeAttribute('aria-activedescendant'); return; }
    this.at = (i + this.shown.length) % this.shown.length;
    this.list.querySelectorAll<HTMLElement>('[data-hit]').forEach((b, k) => { b.classList.toggle('on', k === this.at); if (k === this.at && scroll) b.scrollIntoView({ block: 'nearest', behavior: reduced.matches ? 'auto' : 'smooth' });
      if (k === this.at && b.offsetWidth) { const l = this.light, lit = l.classList.contains('lit'); l.classList.toggle('glide', lit); l.style.cssText = `width:${b.offsetWidth}px;height:${b.offsetHeight}px;transform:translate(${b.offsetLeft}px,${b.offsetTop}px)`; l.classList.add('lit'); } });
    this.input.setAttribute('aria-activedescendant', `hit-${this.at}`);
  }
  private choose(i: number) { const e = this.shown[i]; if (e) this.shut(e.run); }
  /** Each page is a window onto its world. While searching, the ones that hold a match light up. */
  private windows(terms: string[]) {
    const here = this.act.here(); let led = false; // where the row is too long for the screen, it moves to the first match
    for (const b of this.doors.querySelectorAll<HTMLElement>('[data-door]')) {
      const id = b.dataset.door as Place, title = MAP[id].title, lens = b.querySelector('i')!, pic = this.act.picture(id);
      if (pic && !lens.firstChild) lens.append(pic);
      const n = terms.length ? this.matches.filter(e => e.group === title || id === 'notes' && e.group === 'Posts' || e.group === 'Pages' && e.title === title).length : 0;
      b.classList.toggle('dim', !!terms.length && !n); b.toggleAttribute('aria-current', id === here); if (id === here) b.setAttribute('aria-current', 'page');
      if (n && !led && this.doors.scrollWidth > this.doors.clientWidth) { led = true; this.doors.scrollTo({ left: b.offsetLeft - 20, behavior: reduced.matches ? 'auto' : 'smooth' }); }
      b.querySelector('small')!.textContent = n ? `${n} ${n === 1 ? 'match' : 'matches'}` : terms.length ? '' : id === here ? 'You are here' : seen.has(id) ? 'Visited' : '';
    }
  }
  private matches: Entry[] = [];
}
