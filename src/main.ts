import '@fontsource-variable/google-sans';
import '@fontsource-variable/google-sans-code';
import './style.css';
import { Vector3 } from 'three';
import { Player } from './audio/player';
import { Engine } from './engine/engine';
import type { Portal } from './engine/portal';
import { G, clamp, reduced, smooth } from './engine/shared';
import type { World } from './engine/world';
import { address, route } from './content/address';
import { $, UI } from './ui/ui';
import { Finder } from './ui/finder';
import { Gauges } from './ui/gauges';
import { slogan } from './ui/slogan';
import { finds } from './content/finds';
import { MAP, type Place } from './worlds/map';
import { Cortex } from './worlds/cortex';
import { Threshold } from './worlds/threshold';

const body = document.body;
const player = new Player();
/** With sound or without: asked once, then remembered. */
const taste = { get() { try { return localStorage.getItem('sound'); } catch { return null; } }, set(on: boolean) { try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* private window */ } } };
/** Someone who followed a link to a page, or has been here before, goes straight in. The head of index.html decides, before anything is drawn. */
const direct = 'direct' in document.documentElement.dataset;

let gauges: Gauges | undefined;
let engine: Engine | null = null, cortex: Cortex | undefined, ui: UI;
let paused = false, begun = false, moved = 0, returning = false;
/** Asked for in mid-flight: goes there as soon as it can. */
let next: { place: Place; stop: string | number; back: boolean } | null = null;

function find(w: World, id: string) { const i = w.stops.findIndex(s => s.id === id); return Math.max(0, i); }
function go(place: Place, stop: string | number = 0, back = false) {
  const e = engine; if (!e) return;
  if (!e.free) { next = { place, stop, back }; return; }
  const w = e.worlds.get(place); if (!w) { want(place, stop, back); return; }
  if (wanted) { wanted = null; ui.unhint(); }
  const i = typeof stop === 'number' ? stop : find(w, stop);
  ui.unhint(); if (w !== e.world) returning = back;
  e.travel(place, i);
}

ui = new UI({
  go,
  stop: i => engine?.go(i),
  hover: p => { if (engine) for (const x of engine.world.exits) x.hoverGoal = x === p ? 1 : 0; if (p) player.do(s => s.touch(p.to.length)); },
  skill: name => { const w = engine?.world as (World & { light?(n: string | null): void }) | undefined; w?.light?.(name); if (name && w?.light) player.do(s => s.touch(name.length)); },
  pause: on => { paused = on; if (engine) engine.frozen = on; },
  find: only => finder.open(only ? 'Posts' : null),
  // An open post has its own address, and Back closes it.
  reading(slug) { const to = address('notes', slug, true); if (route().read) history.replaceState(history.state, '', to); else history.pushState({ over: true }, '', to); },
  done() { const { read } = route(); if (!read) return; if (history.state?.over) history.back(); else history.replaceState(null, '', address('notes', read)); },
});
/** Set while the browser takes back the step the search added to its history; runs once it has. Only one such step is ever under way, however fast the search opens and closes. */
let settle: (() => void) | null = null;
const finder = new Finder({
  opened() { if (!settle && !history.state?.over) history.pushState({ over: true }, '', location.href); },
  closed(back, then) { if (settle) { if (then) settle = then; } else if (back || !history.state?.over) then?.(); else { settle = then ?? (() => {}); history.back(); } },
  go, read: slug => ui.read(slug), worlds: () => engine?.worlds.values() ?? [], here: () => engine?.world.name, picture: name => engine?.pictures.get(name), still: () => engine?.still(),
  // The world holds still behind the glass.
  pause(on) { if (on || !document.querySelector('.reader[open]') && ui.text.hidden) { paused = on; if (engine) engine.frozen = on; } },
});

const touch = matchMedia('(pointer: coarse)').matches;
let enter = () => {}, walk = (_sound: boolean) => {}, reading = route().read;
/** Asked for before it was ready: goes there once it is. */
let stranded = false;
let wanted: { place: Place; stop: string | number; back: boolean } | null = null;
function want(place: Place, stop: string | number, back = false) {
  if (!begun) { walk(false); return; }
  if (stranded) { history.replaceState(null, '', address(place)); location.reload(); return; } // its files could not be fetched: a fresh start can
  wanted = { place, stop, back }; ui.hint(`Opening ${MAP[place].title}`, 60); }
/** When each letter of the name was last touched. */
const letters = new Map<number, number>();
/** Pass on something found. The last one of all sets the sky dancing the next time Home is in view. */
let party = false;
function tell(id: string) {
  const beads = engine?.worlds.get('about') as { beads?: number } | undefined;
  if (ui.aside(id, { beads: (beads?.beads ?? 0).toLocaleString('en') })) party = true;
  if (party && engine?.world === cortex) { party = false; cortex!.celebrate(); }
}
/** The object at this stop has something to add the second time it is tapped. */
let tapped = { at: '', times: 0 };
function again() {
  const e = engine; if (!e || e.flight) return; const at = `${e.world.name}/${e.world.stops[e.index].id}`;
  tapped = { at, times: tapped.at === at ? tapped.times + 1 : 1 };
  if (tapped.times % 2 === 0) { const f = finds.find(x => x.at === at); if (f) tell(f.id); }
}
const makers: Record<Place, (low: boolean) => Promise<World>> = {
  async cortex(low) {
    cortex = new Cortex(low); await cortex.load();
    cortex.onShock = () => player.do(s => s.shock());
    // Break the ice, then follow the project to its place in Work.
    cortex.onOpen = slug => { player.do(s => s.shock()); setTimeout(() => { const e = engine; if (e && e.world === cortex && !e.flight && !paused) go('work', slug); }, 800); };
    cortex.onNear = name => { if (name) { ui.hint(touch ? `Tap to open ${name}` : `Click to open ${name}${cortex!.frozen.some(f => f.slid) ? '' : ', or slide it over the ice'}`, 60); player.do(s => s.touch(name.length)); } else ui.unhint(); };
    cortex.onLetter = i => { player.do(s => s.touch(i + 2)); letters.set(i, G.uTime.value); if (letters.size === 6 && [...letters.values()].every(t => G.uTime.value - t < 9)) { letters.clear(); cortex!.lettering!.wave(); tell('name'); } };
    cortex.onSing = (note, loud) => player.do(s => loud ? s.tap(note) : s.touch(note));
    cortex.onKnock = force => player.do(s => s.touch(Math.round(9 - Math.min(force, 8))));
    cortex.onFind = id => tell(id);
    gauges = new Gauges(cortex);
    cortex.onLead = p => engine!.travel(p.to, 0, p);
    return cortex;
  },
  work: () => import('./worlds/work').then(m => new m.Work()), about: () => import('./worlds/about').then(m => new m.About()), toolkit: () => import('./worlds/toolkit').then(m => new m.Toolkit()),
  milestones: () => import('./worlds/milestones').then(m => new m.Milestones()), notes: low => import('./worlds/notes').then(m => new m.Notes(low)), contact: low => import('./worlds/contact').then(m => new m.Contact(low)),
};
async function prepare(name: Place, urgent: boolean, first?: (w: World) => void) {
  const e = engine!, w = await makers[name](e.low);
  // Every object has its own note.
  if (name !== 'cortex') (w as { onPick?: (i: number) => void }).onPick = k => { player.do(s => k >= 20 ? s.tap(k) : s.touch(k * 3)); if (k >= 20) again(); };
  for (const p of w.exits) p.face.userData.touch = { label: MAP[p.to as Place].title, enter: () => { p.hoverGoal = 1; player.do(s => s.touch(p.to.length)); }, leave: () => { p.hoverGoal = 0; }, tap: () => e.travel(p.to, 0, p) };
  first?.(w); await e.add(w, true, !urgent);
  return w;
}
/** Everything beyond the first world, one at a time, while the visitor is already inside. */
async function rest(first: Place) {
  const left = (['cortex', 'work', 'about', 'toolkit', 'milestones', 'notes', 'contact'] as Place[]).filter(p => p !== first); let misses = 0;
  while (left.length && misses < 12) {
    const name = left.find(p => p === wanted?.place) ?? left[0];
    // A dropped connection is no reason to give up on a page.
    try { await prepare(name, false); } catch (err) { console.warn(err); misses++; left.push(left.splice(left.indexOf(name), 1)[0]); await new Promise(r => setTimeout(r, 1500)); continue; }
    left.splice(left.indexOf(name), 1); engine!.sit(name); finder.refresh();
    if (wanted?.place === name) { const n = wanted; wanted = null; ui.unhint(); go(n.place, n.stop, n.back); }
  }
  if (left.length) { stranded = true; if (wanted) want(wanted.place, wanted.stop); }
}

async function boot() {
  await new Promise(r => setTimeout(r));
  const e = engine = new Engine($<HTMLCanvasElement>('#scene') as unknown as HTMLCanvasElement, {
    arrive(w) {
      if (next) { const n = next; next = null; go(n.place, n.stop, n.back); return; }
      cue(w);
      if (reading && w.name === 'notes') { const slug = reading; setTimeout(() => { if (!paused) ui.read(slug); }, direct ? 350 : 900); } reading = w.name === 'threshold' ? reading : '';
    },
    leave(from, _to, seconds) { next = null; if (from.name === 'threshold') enter(); ui.unhint(); player.do(s => s.depart(seconds)); },
    cross(to) {
      player.arrange(to.name as Place); player.do(s => s.land()); ui.world(to); if (party && to === cortex) { party = false; setTimeout(() => cortex!.celebrate(), 900); }
      if (!returning) { history.pushState(null, '', address(to.name as Place)); if (next?.back) next = null; } // Back was pressed too early to matter
      returning = false;
    },
    stop(w, i) {
      ui.stop(w, i); if (w.name === 'threshold') return;
      if (i !== null && engine!.free) { const s = w.stops[i]; history.replaceState(null, '', address(w.name as Place, w.name !== 'cortex' && i ? s.id : '')); if (++moved > 2) ui.unhint(); }
    },
    frame: decorate,
    want: (name, at) => want(name as Place, at),
    poke() { if (engine!.world === cortex) cortex!.wish(G.uTapO.value, G.uTapD.value); player.do(s => s.touch(moved * 5 + Math.floor(G.uTime.value) % 7)); },
    audio: () => player.read(G.uTime.value),
  });

  // Phones take the graphics away from pages left in the background. Nothing can be drawn after that, so begin again at the same address.
  $('#scene').addEventListener('webglcontextlost', ev => {
    ev.preventDefault(); e.halt();
    const again = () => { let last = 0; try { last = Number(sessionStorage.getItem('lost')); sessionStorage.setItem('lost', String(Date.now())); } catch { /* private window */ }
      if (Date.now() - last > 20_000) location.reload(); else window.classic.go('slow'); };
    if (document.hidden) document.addEventListener('visibilitychange', again, { once: true }); else again();
  });
  e.camera.aspect = innerWidth / innerHeight;
  const at = route(), name = at.place;
  // A dropped connection gets a few more tries before giving up.
  const first = async (ready?: (w: World) => void) => { for (let tries = 0; ; tries++) try { return await prepare(name, true, ready); } catch (err) { if (tries > 4) throw err; await new Promise(r => setTimeout(r, 1200)); } };
  if (direct) {
    $('.wait').textContent = `Opening ${MAP[name].title}`;
    const w = await first(); e.measure(w);
    begun = true; player.arrange(name); ui.world(w); e.start(name, find(w, at.stop)); body.dataset.state = 'open'; e.sit(name);
    // Browsers keep a page silent until it is touched, so the music waits for that.
    if (taste.get() === 'on') { const wake = (ev: Event) => { removeEventListener('pointerup', wake, true); removeEventListener('keydown', wake, true); if (!player.on && !(ev.target as Element).closest?.('#sound')) void player.set(true); }; addEventListener('pointerup', wake, true); addEventListener('keydown', wake, true); }
    void rest(name); return;
  }

  // A first visit starts outside, at one doorway, and only the doorway is needed to begin. The world behind it takes shape while they look.
  const outside = new Threshold(name);
  await e.add(outside); e.measure(outside);
  // However they go in (a button, the doorway, scrolling, a swipe or a key), this happens once.
  enter = () => {
    if (begun) return; begun = true;
    player.arrange(name);
    returning = true; // the address already names the place being entered
    body.dataset.state = 'open';
  };
  let early = false;
  walk = sound => {
    if (begun || early && !e.worlds.has(name)) return;
    if (sound) void player.set(true).then(() => player.do(s => s.depart(2)));
    if (!e.worlds.has(name)) { early = true; body.dataset.early = ''; $('.wait').textContent = 'Opening'; outside.door.hoverGoal = 1; return; }
    e.travel(name, outside.door.at, outside.door);
  };
  outside.door.face.userData.touch = { enter: () => { outside.door.hoverGoal = 1; }, leave: () => { outside.door.hoverGoal = 0; }, tap: () => walk(true) };
  for (const b of [$('#enter'), $('#quiet')]) { b.onpointerenter = b.onfocus = () => { outside.door.hoverGoal = 1; }; b.onpointerleave = b.onblur = () => { outside.door.hoverGoal = 0; }; }
  e.start('threshold');
  $('#enter').onclick = () => { taste.set(true); walk(true); };
  $('#quiet').onclick = () => { taste.set(false); walk(false); };
  // Once the first picture is really there.
  await new Promise<void>(r => { setTimeout(r, 400); requestAnimationFrame(() => requestAnimationFrame(() => r())); });
  body.dataset.state = 'ready';

  const w = await first(w => { if (w === cortex) cortex.wait(); });
  await e.gauge(w); e.sit(name);
  outside.door.at = find(w, at.stop);
  if (early) setTimeout(() => walk(false), 120);
  void rest(name);
}

function cue(w: World) {
  if (w.name === 'threshold') return;
  if (moved > 2) return;
  setTimeout(() => { if (engine?.world === w && !engine.flight) ui.hint(w.name === 'cortex' ? (touch ? 'Swipe up, or tap a portal' : 'Scroll to begin, or pick a portal') : (touch ? 'Swipe up to keep going' : 'Scroll to keep going')); }, w.name === 'cortex' ? 1800 : 700);
}

// ---- names that follow their portals, and words that sit under the name

const v = new Vector3(), c = new Vector3();
function decorate() {
  const e = engine!, w = e.world, cam = e.camera, W = innerWidth, H = innerHeight;
  // Asked for in mid-flight: off again as soon as this place is in view.
  if (next && e.flight && e.free) { const n = next; next = null; go(n.place, n.stop, n.back); }
  for (const p of w.exits) {
    p.getWorldPosition(c); v.copy(c).applyMatrix4(cam.matrixWorldInverse);
    const depth = -v.z; if (depth < .5 || !e.free) { ui.label(p, 0, 0, 0, 0); if (p.word) p.word.on = false; continue; }
    const scale = p.getWorldScale(new Vector3()).x, size = p.radius * scale * p.open * cam.projectionMatrix.elements[5] / depth * H / 2;
    v.applyMatrix4(cam.projectionMatrix);
    const high = w.name === 'cortex' ? smooth(p.position.y, .9, 1.15) : 0; // names sit above the far portals, clear of the brain
    const alpha = Math.min(1, Math.abs(high - .5) * 2.4) * smooth(p.open, .7, 1) * (w.name === 'cortex' ? smooth(depth, 27, 15) * .75 + .25 : smooth(depth, 26, 16)) * (Math.abs(v.x) < 1.1 ? 1 : 0);
    // The name itself is solid letters around the rim; the button over it is for hands, keys and screen readers.
    if (p.word) { p.word.on = p.open > .7; p.word.top = high > (p.word.top ? .15 : .85); p.word.em = clamp((W < 700 ? 19 : 25) / size, .3, .74); }
    const arc = size * (1.17 + .44 * (p.word?.em ?? .4));
    ui.label(p, clamp((v.x * .5 + .5) * W, 40, W - 40), Math.min(H - 20, (.5 - v.y * .5) * H + ((p.word?.top ?? high > .5) ? -arc : arc)), alpha, 1000 - depth * 10);
  }
  if (cortex && w === cortex) {
    v.copy(cortex.anchor).project(cam); ui.hero.style.maxWidth = `${Math.round(W - (v.x * .5 + .5) * W - 22)}px`; ui.hero.style.transform = `translate(${((v.x * .5 + .5) * W).toFixed(1)}px, ${((.5 - v.y * .5) * H).toFixed(1)}px)`;
  }
  gauges?.tick(cam, G.uTime.value, w === cortex && !e.flight);
  meter();
}

// ---- the sound button draws the band of strands

const soundButton = $('#sound'), ctx = soundButton.querySelector('canvas')!.getContext('2d')!;
function meter() {
  const { bass, mid, high } = player.levels, t = G.uTime.value, on = player.on ? 1 : 0;
  ctx.clearRect(0, 0, 96, 44); ctx.lineWidth = 2; ctx.strokeStyle = '#d5cfe3';
  for (let k = 0; k < 4; k++) {
    ctx.globalAlpha = .35 + .2 * k; ctx.beginPath();
    for (let x = 0; x <= 96; x += 4) { const u = x / 96, a = Math.sin(u * Math.PI) * on; ctx.lineTo(x, 22 + a * (Math.sin(u * 9 + t * 3 + k * .7) * (3 + bass * 26) + Math.sin(u * 21 - t * 5 + k) * (mid * 9 + high * 5))); }
    ctx.stroke();
  }
}
player.changed = on => { soundButton.setAttribute('aria-pressed', String(on)); soundButton.querySelector('span')!.textContent = on ? 'Sound on' : 'Sound off'; };
soundButton.onclick = () => { taste.set(!player.on); void player.set(!player.on); };

// ---- keyboard and history

addEventListener('keydown', ev => {
  const e = engine; if (!e || body.dataset.state === 'loading' || document.querySelector('dialog[open]:not(.closing)')) return;
  if (begun && (ev.key.toLowerCase() === 'k' && (ev.metaKey || ev.ctrlKey) || ev.key === '/')) { ev.preventDefault(); finder.open(); return; }
  if (paused || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const t = ev.target as HTMLElement, press = t.closest?.('button, a, input');
  if (!begun) { if (!press && ['ArrowDown', 'ArrowRight', 'PageDown', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); walk(true); } return; }
  const ahead = () => { if (!e.free) return; if (e.world.lead) { e.world.lead(); return; } const p = e.forward(); if (e.index >= e.world.end) { if (p) e.travel(p.to, 0, p); } else e.go(e.index + 1); };
  const home = e.world === cortex;
  switch (ev.key) {
    case 'ArrowRight': home ? cortex!.turn(1) : ahead(); break;
    case 'ArrowLeft': home ? cortex!.turn(-1) : e.go(e.index - 1); break;
    case 'ArrowDown': case 'PageDown': ahead(); break;
    case 'ArrowUp': case 'PageUp': e.index > 0 ? e.go(e.index - 1) : !home && e.travel('cortex'); break;
    case ' ': if (press) return; ahead(); break;
    case 'Escape': if (!home) go('cortex'); break;
    case 'm': case 'M': soundButton.click(); break;
    default: return;
  }
  ev.preventDefault();
});
addEventListener('popstate', () => {
  const e = engine; if (!e) return;
  if (!begun) { location.reload(); return; } // the doorway leads where the address says
  if (settle) { const then = settle; settle = null; if (finder.isOpen && !history.state?.over) history.pushState({ over: true }, '', location.href); then(); return; }
  // Back closes the search, and nothing else.
  if (finder.isOpen) { finder.hide(); return; }
  const { place, stop, read } = route();
  if (read) { ui.read(read); return; }
  if (ui.reader.open) ui.reader.close();
  go(place, stop, true);
});

boot().catch(err => {
  console.error(err);
  const drew = !!engine?.world; engine?.halt(); engine = null;
  if (!drew) { window.classic.go('none'); return; }
  body.dataset.state = 'loading';
  const box = $('#trouble'); box.hidden = false;
  box.innerHTML = 'The 3D version didn’t finish loading. <button id="again">Try again</button> or <a href="/classic/" data-classic>open the classic site</a>.';
  $('#again').onclick = () => location.reload();
});
// The classic site opens at the page being looked at, and its own way back leads here.
document.addEventListener('click', e => { const a = (e.target as Element).closest<HTMLAnchorElement>('[data-classic]'); if (!a) return; a.href = window.classic.where(); try { sessionStorage.removeItem('no3d'); } catch { /* private window */ } });

declare global { interface Window { playground: unknown; classic: { where(): string; go(why: 'none' | 'slow'): void } } }
slogan($('#hero p'), () => ui.hero.classList.contains('on'));
// For whoever opens the console: they are the kind of visitor who will want the source.
console.info('%cHello. Everything here is readable at https://github.com/msaimanish/blog', 'font: 600 14px system-ui; color: #9160ff');
window.playground = { get engine() { return engine; }, player, get moved() { return moved; }, reduced: () => reduced.matches } as { engine: Engine | null; player: Player };
export type { Portal };
