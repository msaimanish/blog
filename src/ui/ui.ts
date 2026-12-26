import type { Portal } from '../engine/portal';
import type { World } from '../engine/world';
import * as P from '../content/panels';
import { SITE, day, html, posts } from '../content/posts';
import { MAP, type Place } from '../worlds/map';
import { memory, readPosts, seen } from './finder';
import { finds } from '../content/finds';
import { roll } from './roll';

const found = memory('found');

export const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
/** The clock knows both cities Manish has studied in. */
const city = (name: string, timeZone: string, zone?: string) => {
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }), short = new Intl.DateTimeFormat('en-CA', { timeZone, timeZoneName: 'short' });
  return { name, now: () => `${clock.format(new Date())} ${zone ?? short.formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value ?? ''}` };
};
const cities = [city('Hyderabad, India', 'Asia/Kolkata', 'IST'), city('Toronto, Canada', 'America/Toronto')]; let where = 0;
export function tickClock() {
  for (const t of document.querySelectorAll('[data-clock]')) { t.textContent = cities[where].now(); t.previousSibling!.textContent = `${cities[where].name} `; }
}

type Actions = { go(place: Place, stop?: number): void; stop(i: number): void; hover(p: Portal | null): void; skill(name: string | null): void; pause(on: boolean): void; find(posts: boolean): void; reading(slug: string): void; done(): void };

export class UI {
  panel = $('#panel'); hero = $('#hero'); rail = $('#rail'); labels = $('#labels'); reader = $<HTMLDialogElement>('#reader'); text = $('#text');
  private tags = new Map<Portal, HTMLButtonElement>();
  private wait = 0;

  constructor(private act: Actions) {
    document.addEventListener('click', e => {
      const t = e.target as HTMLElement, go = t.closest<HTMLElement>('[data-go]'), read = t.closest<HTMLElement>('[data-read]'), copy = t.closest<HTMLElement>('[data-copy]'), find = t.closest<HTMLElement>('[data-find]');
      if (find) act.find(find.dataset.find === 'posts');
      if (go) act.go(go.dataset.go as Place);
      if (read) this.read(read.dataset.read!);
      if (copy) void this.copy(copy);
      if (t.closest('[data-city]')) this.city();
      if (t.closest('[data-text]')) this.plain(this.text.hasAttribute('hidden'));
      if (t.closest('[data-close]') || t === this.reader) this.reader.close();
    });
    for (const type of ['pointerover', 'pointerout', 'focusin'] as const) document.addEventListener(type, e => {
      const li = (e.target as HTMLElement).closest<HTMLElement>('[data-skill]'); if (li) act.skill(type === 'pointerout' ? null : li.dataset.skill!);
    });
    this.reader.addEventListener('close', () => { if (this.under) document.title = this.under; act.pause(!this.text.hidden); act.done(); });
    const bar = this.reader.querySelector<HTMLElement>('.progress')!;
    this.reader.addEventListener('scroll', () => { const r = this.reader; bar.style.scale = `${Math.min(1, r.scrollTop / Math.max(1, r.scrollHeight - r.clientHeight))} 1`; }, { passive: true });
    // The glass buttons fill from where the pointer comes in, and drain towards where it leaves.
    for (const b of document.querySelectorAll<HTMLElement>('.glass')) for (const type of ['pointerenter', 'pointerleave'] as const) b.addEventListener(type, e => { const r = b.getBoundingClientRect(); b.style.setProperty('--x', `${e.clientX - r.x}px`); b.style.setProperty('--y', `${e.clientY - r.y}px`); });
    tickClock(); setInterval(tickClock, 15000);
  }

  private async copy(el: HTMLElement) {
    const was = el.dataset.was ??= el.textContent!;
    try { await navigator.clipboard.writeText(el.dataset.copy!); el.textContent = 'Copied'; } catch { el.textContent = el.dataset.copy!; }
    setTimeout(() => { el.textContent = was; }, 2400);
  }
  private under = '';
  read(slug: string) {
    const p = posts.find(x => x.slug === slug); if (!p) return;
    this.reader.querySelector('article')!.innerHTML = `<h1>${p.title}</h1><p class="about">${day(p.date)} / ${p.minutes} min read</p>${html(p)}<p class="after"><button data-copy="${SITE}/blog/${p.slug}">Copy link</button></p>
      <nav aria-label="More posts">${[[posts[posts.indexOf(p) - 1], 'Newer'], [posts[posts.indexOf(p) + 1], 'Older']].map(([x, w]) => x ? `<button data-read="${(x as typeof p).slug}"><small>${w}</small>${(x as typeof p).title}</button>` : '').join('')}</nav>`;
    if (!this.reader.open) this.under = document.title; document.title = `${p.title} | Manish`;
    this.act.pause(true); this.act.reading(slug); readPosts.add(slug);
    if (!this.reader.open) this.reader.showModal(); this.reader.scrollTop = 0; this.reader.querySelector<HTMLElement>('.progress')!.style.scale = '0 1';
  }
  plain(on: boolean) {
    if (on && !this.text.innerHTML) {
      const art = (list: string[]) => list.map(x => `<article>${x}</article>`).join('');
      const strip = (s: string) => s.replace(/<ul class="chips">[\s\S]*?<\/ul>/g, m => `<p class="tech">${[...m.matchAll(/data-skill="(.*?)"/g)].map(x => x[1]).join(' · ')}</p>`);
      this.text.innerHTML = `<div><section id="text-cortex"><h1>Manish</h1><p>I build things, break things, learn new things, and occasionally make something cool.</p></section>
        <section id="text-work">${P.intro.work}${art(P.projects.map((_, i) => P.project(i)))}</section><section id="text-about">${P.about.join('')}</section><section>${P.experience.join('')}</section><section>${P.open}</section>
        <section id="text-toolkit">${P.toolkit}${art(P.skills.map((_, i) => strip(P.skill(i))))}</section><section id="text-milestones"><h2>Milestones</h2>${art(P.milestones.map((_, i) => P.milestone(i)))}</section><section>${P.school}</section>
        <section id="text-notes">${P.notes}${art(P.posts.map((_, i) => P.note(i)))}</section><section id="text-contact">${P.contact}</section><section>${P.online}</section></div>`;
      tickClock();
    }
    this.text.hidden = !on; document.body.classList.toggle('plain-text', on); $('[data-text]').textContent = on ? '3D view' : 'Text view'; $('[data-text]').classList.toggle('on', on);
    this.act.pause(on);
    if (on) { this.text.tabIndex = -1; this.text.focus(); }
  }

  /** New surroundings: title, rail and portal names. */
  world(w: World) {
    document.body.style.setProperty('--veil', w.veil); document.body.dataset.place = w.name;
    this.where(w, 0); if (w.name in MAP) seen.add(w.name);
    document.title = w.name === 'cortex' ? 'Manish' : `${w.title} | Manish`; $('main > h1').textContent = w.name === 'cortex' ? 'Hello, I’m Manish' : w.title;
    this.rail.innerHTML = w.stops.length > 1 ? w.stops.map((s, i) => `<li><button data-stop="${i}"><span>${s.label}</span></button></li>`).join('') : '';
    this.rail.querySelectorAll<HTMLElement>('button').forEach(b => { b.setAttribute('aria-label', b.textContent!); b.onclick = () => this.act.stop(Number(b.dataset.stop)); });
    this.labels.innerHTML = ''; this.tags.clear();
    for (const p of w.exits) {
      const b = document.createElement('button'); b.textContent = MAP[p.to as Place].title;
      b.onclick = () => this.act.go(p.to as Place); b.onpointerenter = b.onfocus = () => this.act.hover(p); b.onpointerleave = b.onblur = () => this.act.hover(null);
      this.labels.append(b); this.tags.set(p, b);
    }
  }
  stop(w: World, i: number | null) {
    clearTimeout(this.wait); if (i === null) this.hush();
    if (i !== null) this.where(w, i);
    const s = i === null ? null : w.stops[i], home = w.name === 'cortex';
    this.hero.classList.toggle('on', home && i !== null); this.hero.inert = !(home && i !== null); $('#local').classList.toggle('on', home && i !== null);
    this.panel.classList.remove('on'); this.panel.inert = true;
    this.rail.querySelectorAll('li').forEach((li, k) => k === i ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current'));
    if (s?.accent) document.body.style.setProperty('--accent', `color-mix(in srgb, ${s.accent} 62%, #fff)`);
    else document.body.style.removeProperty('--accent');
    if (!s?.panel) return;
    this.wait = window.setTimeout(() => {
      this.panel.className = `panel ${s.side} on`; this.panel.inert = false; this.panel.querySelector('.inner')!.innerHTML = s.panel!; tickClock();
      const grade = this.panel.querySelector<HTMLElement>('.grade strong');
      if (grade) { this.panel.setAttribute('aria-busy', 'true'); roll(grade, grade.textContent!, 900); setTimeout(() => this.panel.removeAttribute('aria-busy'), 1000); }
    }, 40);
  }
  /** Which world this is, and how far through it. */
  private where(w: World, i: number) {
    const n = w.stops.filter(s => s.panel).length, el = $('#where');
    el.querySelector('b')!.textContent = w.title; el.querySelector('span')!.textContent = n > 1 && i < n ? `${i + 1} of ${n}` : '';
    el.setAttribute('aria-label', `You are on ${w.title}. Show all pages`);
  }
  label(p: Portal, x: number, y: number, alpha: number, front: number) {
    const b = this.tags.get(p); if (!b) return;
    b.style.opacity = alpha.toFixed(2); b.style.visibility = alpha < .05 ? 'hidden' : 'visible'; b.style.zIndex = String(Math.round(front));
    b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }
  private hintTimer = 0;
  hint(text: string, seconds = 6) {
    this.hush(); const h = $('#hint'); h.textContent = text; h.classList.add('on'); clearTimeout(this.hintTimer); this.hintTimer = window.setTimeout(() => h.classList.remove('on'), seconds * 1000);
  }
  private asideTimer = 0;
  /** Something small and true, found by playing. It counts what has been found, and never asks for more. */
  aside(id: string, fill: Record<string, string> = {}) {
    const f = finds.find(x => x.id === id); if (!f) return;
    const roomy = innerWidth / innerHeight > 1.3, all = finds.filter(x => !x.wide || roomy || found.has(x.id)), fresh = !found.has(id); found.add(id);
    const n = all.filter(x => found.has(x.id)).length, el = $('#aside'), text = f.text.replace(/\{(\w+)\}/g, (_, k: string) => fill[k] ?? ''), last = fresh && n === all.length;
    // Read out once, whole; the tumbling digits are for the eye only.
    const words = document.createElement(f.href ? 'a' : 'span'); if (f.href) { words.setAttribute('href', f.href); words.setAttribute('target', '_blank'); words.setAttribute('rel', 'noreferrer'); }
    const count = document.createElement('small'); words.textContent = text; count.textContent = last ? 'That was the last one. Thanks for looking so closely.' : `${n} of ${all.length} found`;
    el.replaceChildren(words, count); el.setAttribute('aria-busy', 'true'); roll(words, text); if (!last) roll(count, count.textContent, 500);
    setTimeout(() => el.removeAttribute('aria-busy'), 700);
    el.classList.add('on'); $('#hint').classList.remove('on'); clearTimeout(this.asideTimer); this.asideTimer = window.setTimeout(() => this.hush(), 5600);
    return last;
  }
  hush() { clearTimeout(this.asideTimer); $('#aside').classList.remove('on'); }
  private city() {
    where = 1 - where; tickClock();
    for (const t of document.querySelectorAll<HTMLElement>('[data-city] time')) roll(t, cities[where].now(), 480);
    if (where) this.aside('toronto');
  }
  unhint() { $('#hint').classList.remove('on'); }
}
