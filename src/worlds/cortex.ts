import { DirectionalLight, Euler, Group, PerspectiveCamera, SphereGeometry, Mesh, MeshBasicMaterial, Vector3, type Object3D, type WebGLRenderer } from 'three';
import { Portal } from '../engine/portal';
import { G, damp, reduced, smooth, tau } from '../engine/shared';
import { World } from '../engine/world';
import { Brain } from '../objects/brain';
import { Name, halo } from '../objects/lettering';
import { Frozen, Lake, bake, cold, crystals, lake as ice, lights, ridges, snow } from '../objects/frost';
import { Meteors } from '../objects/meteor';
import { village } from '../objects/village';
import { beads, sky } from '../objects/scenery';
import { projects } from '../content/portfolio';
import { MAP, ORDER } from './map';

/** The stands of crystals around the brain: x, z, spread, height, how many. */
const STANDS: [number, number, number, number, number][] = [[-3.6, -3.4, 1.5, 2.5, 9], [3.9, -3.8, 1.6, 2.9, 10], [.4, -5.6, 1.9, 2.2, 10], [-6.4, -8, 1.7, 2.4, 7], [7.6, -9, 1.9, 3, 8], [-1.2, -1.2, .8, 1.1, 6], [1.9, -.9, .9, 1.3, 6]];
/** Left to right, so running the pointer along them climbs a scale. */
const SCALE = STANDS.map((s, i) => [s[0], i]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

export class Cortex extends World {
  first = true; eager = 3.4; // one swipe, or one notch of a wheel, is enough
  name = 'cortex'; title = 'Home'; accent = '#9160ff';
  grade = { bloom: .45, threshold: .88, vignette: .4 };
  lighting = { key: '#fff1e0', power: 1.7 };
  stage = new Group();
  brain: Brain;
  lettering: Name | null = null;
  anchor = new Vector3();
  /** The orbit: one slow, even turn, with the six portals spaced equally. */
  private angle = 0; private speed = 0; private extra = 0; private held = 0; private waiting = false; private R = 5.5; private tilt = .46;
  private lantern = halo('#7a5cff', 9, .3); private flare = halo('#ff2238', 11, 0);
  /** Everything that stands on the frozen lake. */
  private ground = new Group(); private lake = new Lake(); private crown: Group; private flakes: Object3D; frozen: Frozen[] = [];
  /** Not a finished project yet, so it stays out on the far ice. */
  unfinished: Frozen; private stands: Mesh[] = []; private sung = new Set<number>(); private meteors = new Meteors(); private dance = 0; private rolled = -1;
  onSing?: (note: number, loud: boolean) => void; onKnock?: (force: number) => void; onFind?: (id: string) => void;
  onOpen?: (slug: string) => void; onNear?: (name: string | null) => void;
  private hit = new Mesh(new SphereGeometry(1, 20, 14), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  private born = -1; private near = 0; private feel = new Vector3(0, 0, 9);
  onShock?: () => void;
  onLetter?: (i: number) => void;

  constructor(low: boolean) {
    super();
    this.scene.add(sky({ top: '#05040d', mid: '#161a3d', low: '#0b0d1f', a: '#2b1d7a', b: '#0d5a55', strength: .1, glow: '#1d2150', glowAt: [.35, .02, -1], glowSize: 7, stars: .55, last: true }));
    this.brain = new Brain(low ? 24000 : 42000);
    this.brain.scale.setScalar(2.2);
    this.lantern.position.set(0, .2, -3); this.flare.position.set(0, .1, -2.6); this.stage.add(this.brain, this.lantern, this.flare);
    this.crown = new Group();
    this.crown.add(crystals(STANDS));
    this.frozen = ([['nexcord', 1.02], ['invoice-reviewer', .95], ['ghostnet', .9]] as const).map(([slug, size], i) => {
      const name = projects.find(p => p.artwork === slug)!.name;
      return new Frozen(slug, name, slug, size, i + 2, { enter: () => this.onNear?.(name), leave: () => this.onNear?.(null), open: () => this.onOpen?.(slug) });
    });
    this.unfinished = new Frozen('echoes', 'ECHOES', 'echoes', .8, 6, { enter: () => this.onSing?.(1, false), leave() {}, open: () => this.onFind?.('echoes') }, village());
    // Each stand of crystals sounds its own note: run the pointer along them, or tap one.
    this.stands = STANDS.map(([x, z, spread, tall], i) => {
      const m = new Mesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })), note = SCALE.indexOf(i);
      m.position.set(x, tall * .42, z); m.scale.set(spread * .62, tall * .46, spread * .5); m.renderOrder = -1; this.crown.add(m);
      m.userData.touch = { label: 'Crystals', ready: () => this.born >= 0, enter: () => this.sing(note, false), tap: () => this.sing(note, true) };
      return m;
    });
    this.ground.add(this.unfinished, this.meteors, ridges(), lights(), this.lake, this.crown, crystals([[15, -20, 3, 4.4, 9], [4, -31, 3.4, 3.6, 8]], 21), ...this.frozen);
    this.scene.add(this.stage, this.ground, beads(low ? 26 : 40, [40, 16, 14], [0, 3, -8]), this.flakes = snow(low ? 260 : 620, [44, 20, 34], [0, 3, -6]));
    const key = new DirectionalLight('#fff3e6', 1.2); key.position.set(-5, 4, 8);
    const rim = new DirectionalLight('#7b5cff', 1.1); rim.position.set(6, -2, -4);
    this.scene.add(key, rim);
    this.exits = ORDER.map(id => new Portal(id, 1, MAP[id].a, MAP[id].b));
    for (const p of this.exits) this.stage.add(p);
    this.stops = [{ id: 'home', label: 'Home', focus: new Vector3(0, 0, 0), dist: 15, side: 'center' }];
    // The brain itself: point to stir it, drag to turn it, tap to shock it.
    this.hit.scale.set(1.16, .92, .92); this.hit.position.y = .04; this.hit.renderOrder = -1; this.brain.add(this.hit);
    this.hit.userData.touch = {
      label: 'Brain', ready: () => this.born >= 0, enter: () => { this.near = 1; }, leave: () => { this.near = 0; },
      move: (at: Vector3) => { this.feel.copy(at); }, drag: (dx: number, dy: number) => this.brain.drag(dx, dy),
      tap: (at: Vector3) => { this.brain.shock(this.brain.core.worldToLocal(at.clone()), G.uTime.value); this.onShock?.(); },
    };
  }
  async load() {
    this.lettering = await Name.make(i => this.onLetter?.(i));
    this.scene.add(this.lettering);
    this.touch = [this.hit, ...this.lettering.touch, ...this.frozen.map(f => f.hit), this.unfinished.hit, ...this.stands];
  }
  onLayout = (cam: PerspectiveCamera, tall: boolean) => {
    const H = Math.tan(cam.fov * Math.PI / 360) * 15, W = H * cam.aspect;
    this.R = tall ? 4.3 : 5.4; this.tilt = tall ? 1.06 : .62;
    const x = tall ? 0 : W * .45, room = tall ? W * .97 * .81 : (W - x) * .745; // the nearest portals look a third larger, names included
    // On tall screens the orbit fits the space between the top bar and the greeting, however short the phone.
    const short = innerHeight < 720, unit = this.lettering?.width ?? 3.4, name = tall ? Math.min(W * 1.62, H * (short ? .74 : .9)) : Math.min(W * .74, H * 1.3), base = tall ? -H * (short ? .27 : .25) : -H * .02;
    const top = H * (1 - 164 / innerHeight), under = base + name / unit * 2.02;
    this.stage.scale.setScalar(Math.min(1.02, room / (this.R + 1.05), tall ? (top - under) / 9.1 : .8));
    this.stage.position.set(tall ? x : x - W * .035, tall ? (top + under) / 2 : H * .1, 0);
    const front = 15 - this.R * Math.cos(this.tilt) * this.stage.scale.x; this.rate = front / 15 * 2 * H / innerHeight / (this.R * this.stage.scale.x); this.middle = this.stage.position.y / H;
    // Every way home looks straight at the brain.
    this.entry.position.set(this.stage.position.x, this.stage.position.y, 17.6);
    // The lake lies just under the lowest portal, and its horizon crosses the middle of the view.
    this.ground.position.y = tall ? -H * .84 : -H * .75; this.crown.position.set(x, 0, tall ? -13 : -1.5);
    cold.uHeart.value.set(x, this.ground.position.y, this.crown.position.z - 1.5);
    // Three blocks: spread over the lake on wide screens, in a row under the buttons on tall ones.
    const spots = tall ? [[-.6, 3.5, .41], [0, 3.6, .41], [.6, 3.5, .41]] : [[-.17, -4.6, 1], [.66, 2.5, .7], [.01, -18, 1]];
    this.frozen.forEach((f, i) => { const [nx, z, k] = spots[i]; f.scale.setScalar(k); f.visible = !tall || innerHeight > 760; f.home.set(nx * W * (15 - z) / 15, 0, z); f.position.x = f.home.x; f.position.z = z; f.vx.v = f.vz.v = 0; f.idle = 99; });
    const u = this.unfinished; u.visible = !tall && cam.aspect > 1.3; u.home.set(W * .86 * 27 / 15, 0, -12); u.position.x = u.home.x; u.position.z = -12; u.idle = 99;
    Object.assign(ice, { focal: innerHeight / 2 / (H / 15), below: -this.ground.position.y - .9, half: W, near: tall ? 3.6 : 3.4, far: tall ? -4 : -19 });
    // The crystals stand in the way, but never on top of a block's own place.
    ice.rocks = tall ? [] : STANDS.map(([sx, sz, spread], i) => {
      const x0 = x + sx, z0 = this.crown.position.z + sz, room = Math.min(...[...this.frozen, u].map(f => Math.hypot(f.home.x - x0, f.home.z - z0) - f.wide - .05));
      return { x: x0, z: z0, r: Math.max(0, Math.min(spread * .55, room)), hit: (force: number) => { this.sing(SCALE.indexOf(i), force > 2); this.onKnock?.(force); } };
    });
    if (this.lettering) {
      const w = name, s = w / this.lettering.width;
      this.lettering.scale.setScalar(s); this.lettering.hello.position.x = tall ? .02 : .02 - .022 * this.lettering.width;
      this.lettering.position.set(tall ? -w * .5 : -W * 14 / 15 * (1 - 2 * Math.min(56, Math.max(18, innerWidth * .04)) / innerWidth) + w * .022, base, 1);
      // Where the greeting falls on screen, so the lights can dim behind it.
      const c = this.lettering.position; cold.uQuiet.value.set(((c.x + w * .16) / 14 * 15 / W) * .5 + .5, ((c.y + s * 1.02) / 14 * 15 / H) * .5 + .5, tall ? .001 : .13);
      this.anchor.set(this.lettering.position.x + (tall ? .03 * s : -.022 * w + .03 * s), this.lettering.position.y - s * .5, 1.1);
    }
  };
  /** Scrolling on always leads to the first portal, Work, straight to wherever it is on the ring. */
  private leading = -1; onLead?: (p: Portal) => void;
  lead() { if (this.leading < 0) this.leading = G.uTime.value; }
  exit() { this.leading = this.faced = -1; }
  /** All seven stands, one after another, and the sky answers. */
  private sing(note: number, loud: boolean) {
    this.onSing?.(note, loud); this.sung.add(note);
    if (this.sung.size === STANDS.length) { this.sung.clear(); this.celebrate(); this.onFind?.('lights'); }
  }
  celebrate() { this.dance = 1; if (!reduced.matches) for (let i = 0; i < 5; i++) this.meteors.fall(-20 + i * 14 + Math.random() * 8, 24 + Math.random() * 12, .5 + i * .45); }
  /** A tap on the open sky: a star falls from there. */
  wish(o: Vector3, d: Vector3) { if (d.y < .1 || reduced.matches) return false; const t = (-70 - o.z) / d.z; this.meteors.fall(o.x + d.x * t, o.y + d.y * t - this.ground.position.y, 0); return true; }
  turn(by: number) { this.extra += by * tau / 6; }
  /** Dragged: the portal under the finger keeps up with it, whichever side of the ring it is on. The hand's small jumps are evened out. */
  private pull = 0; private rate = .005; private middle = 0;
  spin(dx: number, from = -1) { this.pull += dx * this.rate * (from > this.middle ? 1 : -1); this.held = .14; }
  /** Seen from the doorway: only the brain, gathering. The rest appears once you are inside. */
  wait() { this.waiting = true; this.lettering!.visible = false; }
  private since = -1;
  prepare(renderer: WebGLRenderer) { bake(renderer); }
  before(renderer: WebGLRenderer, cam: PerspectiveCamera) { this.lake.reflect(renderer, this.scene, cam, [this.stage, this.lettering!, this.flakes]); }
  protected update(time: number, dt: number, cam: PerspectiveCamera, active: boolean) {
    if (this.since < 0) this.since = time;
    if (active) { if (this.born < 0) { this.born = time; this.lettering!.visible = true; this.lettering!.born = time + (this.waiting ? .3 : 0); } }
    const wait = this.waiting && this.born < 0, age = this.born < 0 ? 9 : time - this.born;
    // The brain gathers while the visitor stands outside, or on arrival if they came straight in.
    this.brain.material.uniforms.uForm.value = reduced.matches ? 1 : this.waiting ? smooth(time - this.since, .15, 2.4) : active || this.born >= 0 ? smooth(age, .1, 2.6) : 1;
    this.brain.tick(time, dt, G.uMid.value);
    this.lantern.material.uniforms.uP.value = .3 * (1 - .85 * this.brain.energy);
    this.flare.material.uniforms.uP.value = .62 * this.brain.energy ** 1.5 * Math.min(1, (time - this.brain.material.uniforms.uShock.value) * 8);
    const u = this.brain.material.uniforms; u.uTouchOn.value = damp(u.uTouchOn.value, this.near, 8, dt);
    if (this.near) (u.uTouch.value as Vector3).lerp(this.brain.core.worldToLocal(v.copy(this.feel)), u.uTouchOn.value < .05 ? 1 : 1 - Math.exp(-14 * dt));
    if (!wait) this.lettering?.tick(time, dt);
    // The lake answers the brain: a shock runs out through its cracks, and crystals grow in as you arrive.
    cold.uShock.value = this.brain.material.uniforms.uShock.value; cold.uEnergy.value = this.brain.energy;
    cold.uGrow.value = reduced.matches ? 1 : this.born < 0 ? (this.waiting ? smooth(time - this.since, .4, 2.6) : 1) : Math.max(this.waiting ? 1 : 0, smooth(age, .3, 3.2));
    this.lake.tick(dt, active);
    // A shock to the brain runs out over the ice and nudges each block as it passes.
    const shock = cold.uShock.value, front = (time - shock) * 8, all = [...this.frozen, this.unfinished], before = this.rolled; this.rolled = front;
    if (front > 0 && front < 30) for (const f of all) {
      const dx = f.position.x - cold.uHeart.value.x, dz = f.position.z - cold.uHeart.value.z, d = Math.hypot(dx, dz) || 1;
      if (d <= front && (d > before || before > front)) f.shove(dx / d * 2.6 * f.scale.x, dz / d * 2 * f.scale.x);
    }
    for (const f of all) if (f.visible) f.tick(time, dt, 0);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (all[i].visible && all[j].visible) { const force = all[i].meet(all[j]); if (force > .5) this.onKnock?.(force); }
    this.meteors.tick(dt); this.dance = Math.max(0, this.dance - dt / 7); cold.uDance.value = smooth(this.dance, 0, .5);
    // It slows to a stop under the pointer, so a portal can be read and clicked, and coasts on after a drag.
    this.held -= dt;
    const still = reduced.matches || this.exits.some(p => p.hoverGoal > 0) || this.held > 0;
    if (this.held <= 0) this.speed = damp(this.speed, still ? 0 : .085, still ? 6 : 1.1, dt);
    const step = this.extra * (1 - Math.exp(-3.4 * dt)); this.extra -= step;
    const pulled = this.pull * (1 - Math.exp(-15 * dt)); this.pull -= pulled;
    if (this.held > 0 && dt > 0) this.speed = damp(this.speed, Math.max(-1.6, Math.min(1.6, pulled / dt)), 12, dt); // let go, and it coasts at the speed it had
    this.angle += step + pulled + (this.held > 0 ? 0 : this.speed * dt);
    const work = this.exits[0], led = active && this.leading >= 0 ? time - this.leading : -1;
    if (led >= 0) { work.push = 1; if (work.open > .6) { this.leading = -1; this.onLead?.(work); } }
    this.exits.forEach((p, i) => {
      // All of them open as you arrive, one just after the other, whether or not their worlds have finished loading.
      p.open = wait ? 0 : i === this.faced ? 1 : Math.max(smooth(age, .02 + i * .05, .45 + i * .05), i ? 0 : smooth(led, 0, .3));
      p.push = Math.max(p.push * (1 - 2.4 * dt), 0);
    });
    this.ring();
  }
  /** Six places, evenly spaced, each looking at where the visitor stands. */
  private ring() {
    const n = this.exits.length, eye = this.poses[0].pos;
    this.exits.forEach((p, i) => {
      const a = i / n * tau - this.angle + .3;
      p.position.set(Math.sin(a) * this.R, -Math.cos(a) * this.R * Math.sin(this.tilt), Math.cos(a) * this.R * Math.cos(this.tilt));
      p.lookAt(eye); p.quaternion.multiply(turnY(-.1 * Math.sin(a)));
    });
  }
  private faced = -1;
  face(name: string) {
    this.faced = this.exits.findIndex(p => p.to === name); if (this.faced < 0) return;
    this.angle = this.faced / this.exits.length * tau + .3; this.extra = this.pull = this.held = 0; this.speed = .085;
    this.stage.updateWorldMatrix(true, false); this.ring(); this.exits[this.faced].open = 1;
  }
}
import { Quaternion } from 'three';
const v = new Vector3(), e = new Euler(), qt = new Quaternion();
function turnY(a: number) { return qt.setFromEuler(e.set(0, a, 0)); }
