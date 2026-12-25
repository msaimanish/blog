import '@fontsource-variable/dm-sans';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource/dm-mono/400.css';
import './style.css';
import { Vector3, WebGLRenderTarget } from 'three';
import { Player } from './audio/player';
import { Engine } from './engine/engine';
import type { Portal } from './engine/portal';
import { packed } from './engine/post';
import { G, clamp, reduced, smooth } from './engine/shared';
import type { World } from './engine/world';
import { $, UI } from './ui/ui';
import { Finder } from './ui/finder';
import { MAP, type Place } from './worlds/map';
import { Cortex } from './worlds/cortex';
import { Threshold } from './worlds/threshold';

const body = document.body;
const player = new Player();
// Addresses from the previous site, /blog, /blog/<post> and /contact, open the same thing here.
{
  const [, page, slug] = location.pathname.split('/');
  if (page === 'blog' || page === 'contact') history.replaceState(null, '', page === 'contact' ? '/#/contact' : slug ? `/#/notes/${slug}/read` : '/#/notes');
}
const route = () => { const [, place, stop, mode] = location.hash.split('/'); return { place: (place && place in MAP ? place : 'cortex') as Place, stop: stop ?? '', read: mode === 'read' ? stop : '' }; };

let engine: Engine | null = null, cortex: Cortex, ui: UI;
let paused = false, begun = false, moved = 0, returning = false;
/** Asked for in mid-flight: goes there on landing. */
let next: { place: Place; stop: string | number; back: boolean } | null = null;

function find(w: World, id: string) { const i = w.stops.findIndex(s => s.id === id); return Math.max(0, i); }
function go(place: Place, stop: string | number = 0, back = false) {
  const e = engine; if (!e) return;
  if (e.flight) { next = { place, stop, back }; return; }
  const w = e.worlds.get(place)!, i = typeof stop === 'number' ? stop : find(w, stop);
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
  reading(slug) { const to = `#/notes/${slug}/read`; if (route().read) history.replaceState(history.state, '', to); else history.pushState({ over: true }, '', to); },
  done() { const { read } = route(); if (!read) return; if (history.state?.over) history.back(); else history.replaceState(null, '', `#/notes/${read}`); },
});
const finder = new Finder({ go, read: slug => ui.read(slug), worlds: () => engine?.worlds.values() ?? [], here: () => engine?.world.name });

const touch = matchMedia('(pointer: coarse)').matches;
let enter = () => {}, walk = (_sound: boolean) => {}, reading = route().read;
async function boot() {
  const load = (x: number) => $('#gate').style.setProperty('--load', String(x));
  load(.08);
  await Promise.all([document.fonts.load('600 64px "DM Sans Variable"'), document.fonts.load('700 40px "Bricolage Grotesque Variable"')]);
  const breathe = () => new Promise(r => setTimeout(r));

  const e = engine = new Engine($<HTMLCanvasElement>('#scene') as unknown as HTMLCanvasElement, {
    arrive(w) {
      if (next) { const n = next; next = null; go(n.place, n.stop, n.back); return; }
      cue(w);
      if (reading && w.name === 'notes') { const slug = reading; setTimeout(() => { if (!paused) ui.read(slug); }, 900); } reading = w.name === 'threshold' ? reading : '';
    },
    leave(from, _to, seconds) { if (from.name === 'threshold') enter(); ui.unhint(); player.do(s => s.depart(seconds)); },
    cross(to) {
      player.arrange(to.name as Place); player.do(s => s.land()); ui.world(to);
      if (!returning) { history.pushState(null, '', to.name === 'cortex' ? '#/' : `#/${to.name}`); if (next?.back) next = null; } // Back was pressed too early to matter
      returning = false;
    },
    stop(w, i) {
      ui.stop(w, i); if (w.name === 'threshold') return;
      if (i !== null && !engine!.flight) { const s = w.stops[i]; history.replaceState(null, '', w.name === 'cortex' ? '#/' : i ? `#/${w.name}/${s.id}` : `#/${w.name}`); if (++moved > 2) ui.unhint(); }
    },
    frame: decorate,
    poke() { player.do(s => s.touch(moved * 5 + Math.floor(G.uTime.value) % 7)); },
    audio: () => player.read(G.uTime.value),
  });

  cortex = new Cortex(e.low); await cortex.load(); e.add(cortex); load(.3); await breathe();
  cortex.onShock = () => player.do(s => s.shock());
  // Break the ice, then follow the project to its place in Work.
  cortex.onOpen = slug => { player.do(s => s.shock()); setTimeout(() => { if (engine?.world === cortex && !engine.flight && !paused) go('work', slug); }, 1150); };
  cortex.onNear = name => { if (name) { ui.hint(`${touch ? "Tap" : "Click"} to open ${name}`, 60); player.do(s => s.touch(name.length)); } else ui.unhint(); };
  cortex.onLetter = i => player.do(s => s.touch(i + 2));
  const later = [
    () => import('./worlds/work').then(m => new m.Work()), () => import('./worlds/about').then(m => new m.About()), () => import('./worlds/toolkit').then(m => new m.Toolkit()),
    () => import('./worlds/milestones').then(m => new m.Milestones()), () => import('./worlds/notes').then(m => new m.Notes(e.low)), () => import('./worlds/contact').then(m => new m.Contact(e.low)),
  ];
  for (const [i, make] of later.entries()) {
    const w = await make();
    // Every object has its own note.
    (w as { onPick?: (i: number) => void }).onPick = k => player.do(s => k >= 20 ? s.tap(k) : s.touch(k * 3));
    e.add(w); load(.3 + .07 * (i + 1)); await breathe();
  }
  for (const w of e.worlds.values()) for (const p of w.exits) {
    p.face.userData.touch = { label: MAP[p.to as Place].title, enter: () => { p.hoverGoal = 1; player.do(s => s.touch(p.to.length)); }, leave: () => { p.hoverGoal = 0; }, tap: () => e.travel(p.to, 0, p) };
  }
  const at = route(), first = e.worlds.get(at.place)!;
  e.camera.aspect = innerWidth / innerHeight;
  // Compile ahead of time, so no flight stutters on a new shader.
  const probe = new WebGLRenderTarget(8, 8, { ...packed });
  let n = 0;
  for (const w of e.worlds.values()) {
    e.renderer.setRenderTarget(probe);
    await Promise.race([e.renderer.compileAsync(w.scene, e.camera), new Promise(r => setTimeout(r, 4000))]);
    e.warm(w); await breathe();
    load(.72 + .28 * ++n / e.worlds.size);
  }
  e.renderer.setRenderTarget(null); probe.dispose();

  // Everyone starts outside, at one doorway. Through it is wherever they were headed.
  const outside = new Threshold(first.name as Place); e.add(outside); e.warm(outside);
  for (const w of e.worlds.values()) { e.ratio = Math.min(devicePixelRatio, 1.5); e.measure(w); await breathe(); }
  if (first === cortex) cortex.wait();
  outside.door.at = find(first, at.stop);
  // However they go in (a button, the doorway, scrolling, a swipe or a key), this happens once.
  enter = () => {
    if (begun) return; begun = true;
    player.arrange(first.name as Place);
    returning = true; // the address already names the place being entered
    body.dataset.state = 'open';
  };
  walk = sound => {
    if (begun) return;
    if (sound) void player.set(true).then(() => player.do(s => s.depart(2)));
    e.travel(first.name, outside.door.at, outside.door);
  };
  outside.door.face.userData.touch = { enter: () => { outside.door.hoverGoal = 1; }, leave: () => { outside.door.hoverGoal = 0; }, tap: () => walk(true) };
  for (const b of [$('#enter'), $('#quiet')]) { b.onpointerenter = b.onfocus = () => { outside.door.hoverGoal = 1; }; b.onpointerleave = b.onblur = () => { outside.door.hoverGoal = 0; }; }
  e.start('threshold');
  $('#enter').onclick = () => walk(true);
  $('#quiet').onclick = () => walk(false);
  body.dataset.state = 'ready';
}

function cue(w: World) {
  if (w.name === 'threshold') return;
  if (moved > 2) return;
  setTimeout(() => { if (engine?.world === w && !engine.flight) ui.hint(w.name === 'cortex' ? (touch ? 'Tap a portal to fly in. Tap the brain to shock it.' : 'Pick a portal to fly in. Click the brain to shock it.') : (touch ? 'Swipe up to keep going' : 'Scroll to keep going')); }, w.name === 'cortex' ? 3200 : 700);
}

// ---- names that follow their portals, and words that sit under the name

const v = new Vector3(), c = new Vector3();
function decorate() {
  const e = engine!, w = e.world, cam = e.camera, W = innerWidth, H = innerHeight;
  for (const p of w.exits) {
    p.getWorldPosition(c); v.copy(c).applyMatrix4(cam.matrixWorldInverse);
    const depth = -v.z; if (depth < .5 || e.flight) { ui.label(p, 0, 0, 0, 0); if (p.word) p.word.on = false; continue; }
    const scale = p.getWorldScale(new Vector3()).x, size = p.radius * scale * p.open * cam.projectionMatrix.elements[5] / depth * H / 2;
    v.applyMatrix4(cam.projectionMatrix);
    const high = w.name === 'cortex' ? smooth(p.position.y, .9, 1.15) : 0; // names sit above the far portals, clear of the brain
    const alpha = Math.min(1, Math.abs(high - .5) * 2.4) * smooth(p.open, .7, 1) * (w.name === 'cortex' ? smooth(depth, 27, 15) * .75 + .25 : smooth(depth, 26, 16)) * (Math.abs(v.x) < 1.1 ? 1 : 0);
    // The name itself is solid letters around the rim; the button over it is for hands, keys and screen readers.
    if (p.word) { p.word.on = p.open > .7; p.word.top = high > .5; p.word.em = clamp((W < 700 ? 19 : 25) / size, .3, .74); }
    const arc = size * (1.17 + .44 * (p.word?.em ?? .4));
    ui.label(p, clamp((v.x * .5 + .5) * W, 40, W - 40), Math.min(H - 20, (.5 - v.y * .5) * H + (high > .5 ? -arc : arc)), alpha, 1000 - depth * 10);
  }
  if (w === cortex) {
    v.copy(cortex.anchor).project(cam); ui.hero.style.maxWidth = `${Math.round(W - (v.x * .5 + .5) * W - 22)}px`; ui.hero.style.transform = `translate(${((v.x * .5 + .5) * W).toFixed(1)}px, ${((.5 - v.y * .5) * H).toFixed(1)}px)`;
  }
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
soundButton.onclick = () => void player.set(!player.on);

// ---- keyboard and history

addEventListener('keydown', ev => {
  const e = engine; if (!e || body.dataset.state === 'loading' || document.querySelector('dialog[open]')) return;
  if (begun && (ev.key.toLowerCase() === 'k' && (ev.metaKey || ev.ctrlKey) || ev.key === '/')) { ev.preventDefault(); finder.open(); return; }
  if (paused || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const t = ev.target as HTMLElement, press = t.closest?.('button, a, input');
  if (!begun) { if (!press && ['ArrowDown', 'ArrowRight', 'PageDown', 'Enter', ' '].includes(ev.key)) { ev.preventDefault(); walk(true); } return; }
  const ahead = () => { if (e.flight) return; const p = e.forward(); if (e.index >= e.world.end) { if (p) e.travel(p.to, 0, p); } else e.go(e.index + 1); };
  const home = e.world === cortex;
  switch (ev.key) {
    case 'ArrowRight': home ? cortex.turn(1) : ahead(); break;
    case 'ArrowLeft': home ? cortex.turn(-1) : e.go(e.index - 1); break;
    case 'ArrowDown': case 'PageDown': ahead(); break;
    case 'ArrowUp': case 'PageUp': e.index > 0 ? e.go(e.index - 1) : !home && e.travel('cortex'); break;
    case ' ': if (press) return; ahead(); break;
    case 'Escape': if (!home) go('cortex'); break;
    case 'm': case 'M': void player.set(!player.on); break;
    default: return;
  }
  ev.preventDefault();
});
addEventListener('popstate', () => {
  const e = engine; if (!e) return;
  if (!begun) { location.reload(); return; } // the doorway leads where the address says
  const { place, stop, read } = route();
  if (read) { ui.read(read); return; }
  if (ui.reader.open) ui.reader.close();
  go(place, stop, true);
});

boot().catch(err => {
  console.error(err);
  engine = null;
  const box = $('#trouble'); box.hidden = false;
  box.innerHTML = 'This browser can’t draw the 3D version. <button id="fallback">Read the text view</button> instead.';
  $('#fallback').onclick = () => { body.dataset.state = 'text'; ui.plain(true); $('[data-text]').hidden = true; };
});

declare global { interface Window { playground: unknown } }
window.playground = { get engine() { return engine; }, player, get moved() { return moved; }, reduced: () => reduced.matches } as { engine: Engine | null; player: Player };
export type { Portal };
