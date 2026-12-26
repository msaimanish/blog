import { CubicBezierCurve3, NoToneMapping, PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Mesh, type Object3D } from 'three';
import { G, clamp, damp, mix, reduced, smooth, spring } from './shared';
import { Portal, throughPortal } from './portal';
import { Post, packed } from './post';
import { Rig } from './rig';
import { studio } from '../objects/studio';
import type { Touchable, World } from './world';

type Flight = {
  /** open: a portal appears. out: towards it. in: arriving on the far side. pull: backing out of a world. rise: backing away from its portal at Home. */
  phase: 'open' | 'out' | 'in' | 'pull' | 'rise' | 'fade';
  t: number; span: number; portal: Portal; to: World; at: number; from: Quaternion; into: Quaternion; path?: CubicBezierCurve3; swapped?: boolean;
  /** Where the approach starts, how long its last straight is, and the world just left. */
  start?: Vector3; tail?: number; past?: World;
};

export type Events = {
  arrive(world: World): void;
  leave(from: World, to: World, seconds: number): void;
  cross(to: World): void;
  stop(world: World, index: number | null): void;
  frame(dt: number): void;
  /** A tap on nothing in particular: the scenery answers. */
  poke(): void;
  /** Asked for a world that is still being prepared. */
  want(name: string, at: number): void;
  audio(): { bass: number; mid: number; high: number; kick: number; note: number };
};

/** Only what can be seen can be touched. */
function present(o: Object3D) { if (o.userData.touch?.ready?.() === false) return false; for (let x: Object3D | null = o; x; x = x.parent) if (!x.visible) return false; return true; }

const RIM = .11; // Distance from a portal's surface at which the scenes swap.

export class Engine {
  renderer: WebGLRenderer;
  camera = new PerspectiveCamera(42, 1, .05, 420);
  post!: Post;
  worlds = new Map<string, World>();
  world!: World;
  goal = 0;
  flight: Flight | null = null;
  pointer = new Vector2();
  private aim = new Vector2();
  private inside = false;
  private down: { x: number; y: number; moved: boolean; target: Touchable | null; at: Vector3; axis?: 'x' | 'y'; ui?: boolean; v: number; when: number; id: number; from: number; pulled?: number } | null = null;
  /** The last pointer was a finger: it moves things, but the view doesn't lean after it. */
  private finger = false;
  private fingers = new Set<number>();
  /** The stop a swipe began at. */
  private grip = 0;
  private point = new Vector3(); private reach = new Vector2();
  private hovered: Touchable | null = null;
  private ray = new Raycaster();
  private seen: number | null = -1;
  private time = 0;
  private prev = 0;
  private turn = 0;
  private slow = 0; private frames = 0; private settle = 0;
  private speed = { v: 0 }; private aimX = { v: 0 }; private aimY = { v: 0 };
  /** The visitor's own drift and lean, eased in after each arrival so a landing never jolts. */
  private loose = 0; private pace = 1 / 60;
  private summon = new Portal('', 1.7, '#9160ff', '#34debc');
  private grade = { bloom: 0, threshold: 0, vignette: 0 };
  /** Pixels drawn per CSS pixel. Settled once while loading; only ever lowered later, between worlds. */
  ratio: number;
  private hand = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
  low = this.hand || innerWidth < 700;
  fps = 60;
  frozen = false;

  constructor(canvas: HTMLCanvasElement, private on: Events) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = NoToneMapping;
    // Asking about errors makes the browser stop and wait for each shader.
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.info.autoReset = false;
    this.ratio = this.cap = this.finest();
    this.known = this.cap;
  }
  /** The sharpest the scene is ever drawn. Phones and tablets are held close and pack in more pixels, so they get as many as their size allows. */
  private finest() { return this.hand ? Math.min(devicePixelRatio, 3, Math.sqrt((Math.min(innerWidth, innerHeight) < 600 ? 2.4e6 : 3.6e6) / (innerWidth * innerHeight))) : Math.min(devicePixelRatio, 1.5); }
  /** Below this it would look blocky, so a struggling device drops something else instead. */
  private coarsest() { return Math.min(this.finest(), this.hand ? Math.max(1.25, devicePixelRatio * .55) : 1); }

  /**
   * Get a world ready to be seen. In the background each step waits its turn: never during a flight, and never two in one frame.
   * Its shaders are built ahead of time, so arriving never stutters.
   */
  async add(world: World, quietly = false, unhurried = false) {
    const turn = async () => { do await new Promise(r => setTimeout(r, unhurried ? 40 : quietly ? 12 : 0)); while (quietly && this.flight); };
    const pmrem = new PMREMGenerator(this.renderer);
    world.scene.environment = studio(pmrem, world.name);
    pmrem.dispose();
    world.rig = new Rig(world, world.lighting);
    world.prepare?.(this.renderer);
    world.layout(this.camera);
    await turn();
    // A few kinds of surface at a time, so the page stays alive while a new visitor's browser builds them all.
    const probe = new WebGLRenderTarget(8, 8, { ...packed }), met = new Set<unknown>(), kinds: Object3D[] = [];
    world.scene.traverse(o => { const m = (o as Mesh).material; if (m && [m].flat().some(x => !met.has(x))) { [m].flat().forEach(x => met.add(x)); kinds.push(o); } });
    let group: Promise<unknown>[] = [];
    const settle = async () => { await Promise.race([Promise.all(group), new Promise(r => setTimeout(r, 1500))]); group = []; if (quietly) await turn(); };
    for (const o of kinds) {
      const had = this.renderer.info.programs!.length;
      this.renderer.setRenderTarget(probe);
      const built = this.renderer.compileAsync(o, this.camera, world.scene);
      this.renderer.setRenderTarget(null);
      if (this.renderer.info.programs!.length > had && group.push(built) >= (unhurried ? 1 : 5)) await settle();
    }
    if (group.length) await settle();
    probe.dispose();
    await turn();
    this.warm(world, !quietly);
    // The first world is the heaviest, so the others can be drawn at least as sharply without timing each one.
    if (quietly) world.ratio = Math.min(this.cap, this.known * 1.1);
    await turn();
    this.worlds.set(world.name, world);
  }
  private known: number;

  /** Draw a world once, unseen, so its shaders and shapes are on the graphics card before anyone arrives. */
  private warm(world: World, wait: boolean) {
    const target = new WebGLRenderTarget(32, 32, { ...packed, samples: 4 }), hidden: Object3D[] = [], loose: Object3D[] = [];
    world.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { loose.push(o); o.frustumCulled = false; } });
    world.rig!.place(this.camera, 0, 0); world.rig!.reset();
    this.renderer.setRenderTarget(target);
    this.renderer.render(world.scene, this.camera);
    if (wait) this.finish();
    this.renderer.setRenderTarget(null);
    for (const o of hidden) o.visible = false;
    for (const o of loose) o.frustumCulled = true;
    target.dispose();
  }

  /** Wait for the graphics card to catch up. */
  private finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** Time real frames of a world, and pick the sharpest picture this machine can hold steadily. */
  measure(world: World) {
    const was = this.world; this.world = world; if (!this.post) { this.post = new Post(this.renderer, 4); this.resize(); }
    this.post.size(innerWidth, innerHeight, this.cap);
    this.post.u.uGlow.value = .4; world.pose(0, this.camera.position, this.camera.quaternion); this.camera.updateMatrixWorld();
    const times: number[] = [];
    for (let i = 0; i < 5; i++) { const t = performance.now(); world.before?.(this.renderer, this.camera); this.post.render(world.scene, this.camera); this.finish(); times.push(performance.now() - t); }
    this.cost = times.sort((a, b) => a - b)[1];
    // Leave room in a 60 Hz frame for a portal, the page itself and whatever else is running.
    world.ratio = clamp(this.cap * Math.sqrt((this.hand ? 9 : 5.5) / this.cost), Math.min(this.coarsest(), this.cap), this.cap);
    this.known = Math.min(this.known, world.ratio);
    this.world = was; if (was) this.post.size(innerWidth, innerHeight, this.ratio);
  }
  /** The same, once visitors are already watching: the frame drawn right after covers it. */
  gauge(world: World) { return new Promise<void>(done => { this.chore = () => { this.measure(world); done(); }; }); }
  private chore: (() => void) | null = null;
  cost = 0;
  /** The most this machine has shown it can hold. Each world is drawn as sharply as its own weight allows. */
  private cap: number; private top = 0;
  private sharp(w: World) { return Math.min(w.ratio || this.cap, this.cap); }

  start(name: string, at = 0) {
    this.world = this.worlds.get(name)!; this.ratio = this.sharp(this.world);
    this.post ??= new Post(this.renderer, 4);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.goal = this.world.progress = at;
    Object.assign(this.grade, this.world.grade);
    this.world.enter();
    this.listen();
    this.on.arrive(this.world);
    this.prev = performance.now();
    this.renderer.setAnimationLoop(now => this.frame(now));
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < .9 ? 54 : 42;
    this.camera.updateProjectionMatrix();
    // The page itself is always drawn at the screen's own sharpness; only the scene behind it may be drawn smaller.
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 3, Math.max(1, Math.sqrt(6.5e6 / (w * h)))));
    this.renderer.setSize(w, h);
    const top = this.finest(); if (Math.abs(top - this.top) > .01) { if (this.top) { this.cap = top; this.ratio = this.world ? this.sharp(this.world) : top; } this.top = top; }
    this.post.size(w, h, this.ratio);
    for (const world of this.worlds.values()) world.layout(this.camera);
  }

  /** Stop drawing for good. */
  halt() { this.renderer.setAnimationLoop(null); }

  // ---- moving within a world

  get index() { return Math.round(this.goal); }
  go(i: number) { this.goal = clamp(i, 0, this.world.end); }

  /** Continuous input, in stops. Leaning past either end opens the portal there. */
  nudge(amount: number, touch = false, from?: number) {
    if (!this.free || this.frozen) return;
    // A swipe is a whole gesture, so one of them is enough to leave.
    const w = this.world, eager = touch ? Math.max(w.eager, 3.2) : w.eager, before = this.goal;
    // One swipe, one stop: counted from where the finger came down, however far the view has moved since.
    const here = clamp(from ?? (touch ? this.grip : Math.round(w.progress)), 0, w.end);
    this.goal = clamp(this.goal + amount, Math.max(0, here - 1), Math.min(w.end, here + 1));
    this.settle = .1; this.lean = amount;
    const over = before + amount - this.goal;
    const last = here === w.end && amount > 0, first = here === 0 && amount < 0;
    const ahead = last ? this.forward() : null;
    if (ahead && Math.abs(over) > 0 && w.end - w.progress < .06) {
      // While a finger is down its whole way counts, however slowly it goes.
      const pulled = touch && this.down ? this.down.pulled = (this.down.pulled ?? 0) + Math.abs(over) * eager : 0;
      ahead.push = Math.min(1.2, Math.max(pulled, ahead.push + Math.abs(over) * eager));
      if (ahead.push > 1) { if (w.lead) w.lead(); else this.travel(ahead.to, ahead.at, ahead); }
    } else if (first && !w.first && w.progress < .04 && Math.abs(over) > 0) {
      this.back += Math.abs(over) * (touch ? 2.2 : 1);
      if (this.back > .8) { this.back = 0; this.travel('cortex'); }
    }
  }
  private back = 0; private lean = 1; private push = { world: null as World | null, at: 0, way: 0, size: 0, from: 0, then: 0, was: 0 };
  forward(): Portal | null {
    return this.world.exits[0] ?? null;
  }

  // ---- moving between worlds

  /** Nothing in the way of the next move: a landing can be cut short once the place is in view. */
  get free() { const f = this.flight; return !f || (f.phase === 'in' || f.phase === 'rise') && f.t > .3; }

  travel(name: string, at = 0, portal?: Portal) {
    const to = this.worlds.get(name);
    if (!this.free) return;
    if (!to) { this.on.want(name, at); return; }
    if (to === this.world) { this.go(at); return; }
    this.clearHover(); this.down = null; this.flight = null;
    const near = portal ?? this.world.exits.find(p => p.to === name && this.onScreen(p)), from = this.camera.quaternion.clone(), into = new Quaternion();
    if (reduced.matches) {
      this.flight = { phase: 'fade', t: 0, span: .5, portal: near ?? this.summon, to, at, from, into };
      this.on.leave(this.world, to, .25);
      return;
    }
    // Home again from the start of a world: back out through the portal that led here.
    const door = near ? null : to.exits.find(p => p.to === this.world.name);
    if (door && to.face && this.world.progress < 1.05) {
      const e = this.world.entry, ahead = new Vector3(0, 0, 1).applyQuaternion(e.quaternion), end = e.position.clone().addScaledVector(ahead, this.world.entryRadius * RIM), a = this.camera.position.clone(), d = a.distanceTo(end);
      this.flight = { phase: 'pull', t: 0, span: clamp(.36 + d * .012, .42, .6), portal: door, to, at, from, into, path: new CubicBezierCurve3(a, a.clone().addScaledVector(ahead, d * .15), end.clone().addScaledVector(ahead, -d * .45), end) };
      this.on.leave(this.world, to, .5);
      return;
    }
    let gate = near;
    if (!gate) {
      gate = this.summon;
      gate.to = name;
      gate.face.material.uniforms.uA.value.set(to.accent);
      gate.frame.material.uniforms.uA.value.set(to.accent);
      gate.open = 0;
      const dir = new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      gate.position.copy(this.camera.position).addScaledVector(dir, 4.6);
      gate.quaternion.copy(this.camera.quaternion);
      gate.scale.setScalar(1);
      this.world.scene.add(gate);
    }
    to.progress = 0;
    this.flight = { phase: near ? 'out' : 'open', t: 0, span: .34, portal: gate, to, at, from, into };
    if (near) this.launch(this.flight);
    this.on.leave(this.world, to, near ? .9 : 1.1);
  }

  private onScreen(p: Portal) {
    const v = p.getWorldPosition(new Vector3());
    if (p.open < .5 || v.distanceTo(this.camera.position) > 22) return false;
    v.project(this.camera);
    return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1;
  }

  private launch(f: Flight) {
    f.phase = 'out'; f.t = 0; f.from.copy(this.camera.quaternion); f.start = this.camera.position.clone();
    const d = f.portal.getWorldPosition(new Vector3()).distanceTo(f.start);
    f.span = (f.portal === this.summon ? .7 : clamp(.55 + d * .02, .7, .9)) * f.portal.pace;
  }

  /** Part of the way (0 to 1) from a standpoint to a portal's surface. The portal grows where it shows, and only comes to the middle as it fills the view; if it moves, the way moves with it. */
  private approach(f: Flight, x: number, start: Vector3, facing: Quaternion) {
    f.portal.updateWorldMatrix(true, false);
    const c = new Vector3(), s = new Vector3(); f.portal.matrixWorld.decompose(c, f.into, s);
    const n = new Vector3(0, 0, 1).applyQuaternion(f.into), R = f.portal.radius * s.x, d = start.distanceTo(c), end = c.clone().addScaledVector(n, R * RIM);
    f.tail = Math.min(d * .5, R * 3);
    new CubicBezierCurve3(start, start.clone().lerp(end, .3), end.clone().addScaledVector(n, f.tail), end).getPoint(x, this.camera.position);
    const q = this.camera.quaternion.slerpQuaternions(facing, f.into, smooth(x)), back = new Quaternion();
    const was = c.clone().sub(start).applyQuaternion(back.copy(facing).invert()), is = c.clone().sub(this.camera.position).applyQuaternion(back.copy(q).invert()).normalize();
    const keep = (1 - smooth(x, .1, .92)) / Math.max(.1, -was.z);
    q.multiply(back.setFromUnitVectors(new Vector3(was.x * keep, was.y * keep, -1).normalize(), is));
  }

  private cross(f: Flight) {
    // Continue from exactly the same view on the other side.
    const next = this.camera.clone();
    const ratio = throughPortal(f.portal, f.to, this.camera, next);
    const speed = (f.tail ?? 0) * 6.6 / f.span * ratio;
    this.camera.position.copy(next.position);
    this.camera.quaternion.copy(next.quaternion);
    this.swap(f.to); this.goal = f.at;
    f.phase = 'in'; f.t = 0; f.span = 1.15;
    f.from.copy(this.camera.quaternion);
    const end = new Vector3(); this.world.pose(0, end, f.into);
    const a = this.camera.position.clone(), d = a.distanceTo(end);
    const ahead = new Vector3(0, 0, -1).applyQuaternion(f.from), arrive = new Vector3(0, 0, 1).applyQuaternion(f.into);
    f.path = new CubicBezierCurve3(a, a.clone().addScaledVector(ahead, clamp(speed * f.span / 9, .3, d * .6)), end.clone().addScaledVector(arrive, d * .25), end);
  }

  /** The same, backwards: out of this world, just in front of its portal at Home. */
  private emerge(f: Flight) {
    // Home has been asleep: let it catch up first, or its portal would move under the camera in the very first frame.
    f.past = this.world; f.to.run(this.time, this.camera, true); f.to.face!(this.world.name);
    this.swap(f.to); this.goal = f.at;
    f.phase = 'rise'; f.t = 0; f.span = 1.05;
    this.world.pose(0, this.camera.position, this.camera.quaternion);
    this.approach(f, 1, this.camera.position.clone(), this.camera.quaternion.clone());
  }

  private swap(to: World) {
    const from = this.world;
    from.exit();
    for (const p of from.exits) { p.release(); p.push = 0; p.hoverGoal = 0; p.word?.hide(); }
    this.summon.removeFromParent();
    this.summon.release();
    this.world = to;
    this.goal = to.progress = 0;
    this.seen = -1;
    if (this.pending) { this.cap = this.pending; this.pending = 0; }
    if (this.sharp(to) !== this.ratio) { this.ratio = this.sharp(to); this.post.size(innerWidth, innerHeight, this.ratio); }
    this.speed.v = 0;
    to.enter();
    this.on.cross(to);
  }

  // ---- frame

  private frame(now: number) {
    // A frame's timestamp can predate the start on a busy machine: never step backwards.
    const raw = Math.max(0, (now - this.prev) / 1000);
    this.prev = Math.max(this.prev, now);
    if (this.frozen) return;
    // Follow the display's rhythm rather than each frame's jitter, so motion stays even when a frame runs late.
    if (this.chore) { this.chore(); this.chore = null; }
    this.portrait(raw);
    this.pace = damp(this.pace, Math.min(raw, 1 / 20), 10, Math.min(raw, 1 / 20));
    this.step(this.pace);
    this.adapt(raw);
  }

  /** A round picture of each world, for the search. */
  pictures = new Map<string, HTMLCanvasElement>();
  private sitters: string[] = []; private patience = 0; private eye = new PerspectiveCamera();
  sit(name: string) { this.sitters.push(name); }
  /** Take one now and then in a quiet moment. The frame drawn right after covers it, so nobody sees it happen. */
  private portrait(raw: number) {
    this.patience += raw;
    if (!this.sitters.length || this.flight || this.down || this.patience < .5 || this.world.name === 'threshold') return;
    this.patience = 0;
    const w = this.worlds.get(this.sitters.shift()!)!, c = this.eye, home = w.name === 'cortex', a = this.camera.aspect;
    w.look(c, home ? .62 : .98); c.aspect = a; c.near = .05; c.far = 420;
    // The same view on any screen: the shorter side always covers this many degrees.
    const half = Math.tan((home ? 30 : 40) * Math.PI / 360); c.fov = Math.atan(a < 1 ? half / a : half) * 360 / Math.PI;
    c.updateProjectionMatrix(); c.updateMatrixWorld();
    if (w !== this.world) { w.run(this.time, c, false); w.rig!.place(c, 0, 0); w.rig!.reset(); }
    const u = this.post.u; u.uGlow.value = w.grade.bloom; this.post.glow.threshold.value = w.grade.threshold; u.uVignette.value = 0;
    this.post.render(w.scene, c);
    const from = this.renderer.domElement, side = Math.min(from.width, from.height), to = document.createElement('canvas'); to.width = to.height = 240;
    to.getContext('2d')!.drawImage(from, (from.width - side) / 2, (from.height - side) / 2, side, side, 0, 0, 240, 240);
    this.pictures.set(w.name, to);
  }

  /** The scene as it stands, small: the search lays it, blurred, behind its words. */
  still() {
    this.step(0);
    const from = this.renderer.domElement, to = document.createElement('canvas'); to.width = 300; to.height = Math.max(1, Math.round(300 * from.height / from.width));
    to.getContext('2d')!.drawImage(from, 0, 0, to.width, to.height); return to;
  }

  /** Advance and draw. Tests call this directly for repeatable frames. */
  step(dt: number) {
    this.time += dt;
    G.uTime.value = this.time;
    const a = this.on.audio();
    G.uBass.value = damp(G.uBass.value, a.bass, 12, dt);
    G.uMid.value = damp(G.uMid.value, a.mid, 9, dt);
    G.uHigh.value = damp(G.uHigh.value, a.high, 12, dt);
    G.uKick.value = a.kick; G.uNote.value = a.note;

    const f = this.flight;
    if (f) this.fly(f, dt); else this.ride(dt);
    this.camera.updateMatrixWorld();
    this.feel(dt);

    this.world.run(this.time, this.camera, true);
    if (!f || f.phase !== 'open' && f.phase !== 'out') this.world.rig!.place(this.camera, dt, this.world.progress);
    this.portals();

    // Take on the next world's exposure while approaching it, so a bright one never flares.
    const g = this.world.grade, k = this.grade, near = f?.phase === 'out' ? smooth(f.t, .1, .7) : 0;
    for (const key of ['bloom', 'threshold', 'vignette'] as const) k[key] = damp(k[key], near ? mix(g[key], f!.to.grade[key], near) : g[key], near ? 14 : 5, dt);
    const u = this.post.u;
    u.uGlow.value = k.bloom; // steady: only the brain keeps the beat, never the name beside it
    this.post.glow.threshold.value = k.threshold; u.uVignette.value = k.vignette;
    this.flash = f?.phase === 'out' ? smooth(f.t, .84, 1) * .12 : damp(this.flash, 0, 2.6, dt); u.uFlash.value = this.flash;
    if (f?.phase === 'out') u.uTint.value.set(f.to.accent);
    this.renderer.info.reset();
    this.world.before?.(this.renderer, this.camera);
    this.post.render(this.world.scene, this.camera);
    this.on.frame(dt);
  }

  /** Follow the scroll through the world's stops. */
  private drift(dt: number) {
    const w = this.world;
    this.settle -= dt;
    if (this.down?.moved) this.settle = Math.max(this.settle, .05);
    // Finish the move in the direction it was pushed: a flick or one wheel notch is enough.
    if (this.settle < 0) { const base = Math.floor(this.goal), part = this.goal - base; this.goal = damp(this.goal, base + (part > (this.lean > 0 ? .28 : .72) ? 1 : 0), 13, dt); }
    this.back = damp(this.back, 0, 1.6, dt);
    for (const p of w.exits) p.push = damp(p.push, 0, this.settle < 0 ? 3 : .6, dt);
    w.progress = reduced.matches ? Math.round(this.goal) : clamp(spring(w.progress, this.speed, this.goal, 7.4, dt), 0, w.end);
  }
  /** Tell the page which stop is being read. */
  private mark() {
    const w = this.world, near = Math.round(w.progress), at = Math.abs(w.progress - near) < .3 ? near : null;
    if (at !== this.seen) { this.seen = at; this.on.stop(w, at); }
  }

  private ride(dt: number) {
    const w = this.world; this.drift(dt);
    w.pose(w.progress, this.camera.position, this.camera.quaternion);
    this.loose = damp(this.loose, 1, 1.4, dt);
    this.aim.x = spring(this.aim.x, this.aimX, this.finger ? 0 : this.pointer.x, 3.2, dt);
    this.aim.y = spring(this.aim.y, this.aimY, this.finger ? 0 : this.pointer.y, 3.2, dt);
    const calm = reduced.matches ? 0 : this.loose * this.loose, breathe = Math.sin(this.time * .32) * .05;
    const sway = new Vector3(this.aim.x * .42, this.aim.y * .24 + breathe, 0).multiplyScalar(calm).applyQuaternion(this.camera.quaternion);
    this.camera.position.add(sway);
    // Circle what is being looked at: depth shifts, but the words and the subject stay where they are.
    const i = Math.min(Math.floor(w.progress), w.end), near0 = w.stops[i].dist, dist = mix(near0, (w.stops[i + 1] ?? w.stops[i]).dist, w.progress - i);
    this.camera.rotateY(this.aim.x * .42 * calm / dist);
    this.camera.rotateX(-(this.aim.y * .24 + breathe) * calm / dist);
    this.post.u.uWarp.value = damp(this.post.u.uWarp.value, 0, 5, dt);
    this.post.u.uFade.value = damp(this.post.u.uFade.value, 0, 6, dt);

    this.mark();
    if (this.inside && !this.down?.moved) this.pick();
  }

  /** Point the shared ray where the visitor is pointing, a little behind the hand so it feels like moving through water. */
  private feel(dt: number) {
    this.reach.x = damp(this.reach.x, this.pointer.x, 11, dt); this.reach.y = damp(this.reach.y, this.pointer.y, 11, dt);
    G.uRayO.value.copy(this.camera.position);
    G.uRayD.value.set(this.reach.x, this.reach.y, .5).unproject(this.camera).sub(this.camera.position).normalize();
    G.uWakeD.value.lerp(G.uRayD.value, 1 - Math.exp(-2.4 * dt)).normalize();
    G.uRayOn.value = damp(G.uRayOn.value, (this.inside || this.down) && !this.flight ? 1 : 0, 4, dt);
  }

  private flash = 0;

  private fly(f: Flight, dt: number) {
    f.t = Math.min(1, f.t + dt / f.span);
    const warp = this.post.u.uWarp, arriving = f.phase === 'in' || f.phase === 'rise';
    if (arriving && f.t > .32) this.mark(); else if (this.seen !== null) { this.seen = null; this.on.stop(this.world, null); }
    if (f.phase === 'fade') {
      const fade = this.post.u.uFade;
      fade.value = f.t < .5 ? smooth(f.t * 2) : smooth(2 - f.t * 2);
      if (f.t >= .5 && !f.swapped) { f.swapped = true; this.swap(f.to); this.goal = this.world.progress = f.at; }
      this.world.pose(this.world.progress, this.camera.position, this.camera.quaternion);
      if (f.t >= 1) this.land(f);
      return;
    }
    if (f.phase === 'open') {
      const x = f.t - 1;
      f.portal.open = clamp(1 + 2.2 * x * x * x + 1.2 * x * x, 0, 1.1); // slight overshoot
      f.portal.tick(dt);
      if (f.t >= 1) this.launch(f);
      return;
    }
    const speeding = (t: number) => t * t * mix(t, 1, .4), off = (t: number) => t * (.2 + .4 * t + .4 * t * t); // leaving answers at once; landing is gentle
    if (f.phase === 'out') {
      f.portal.hoverGoal = 1;
      if (f.portal === this.summon) f.portal.tick(dt);
      this.approach(f, off(f.t), f.start!, f.from);
      warp.value = damp(warp.value, smooth(f.t, .35, 1) * 1.1, 9, dt);
      if (f.t >= 1) this.cross(f);
      return;
    }
    if (f.phase === 'pull') {
      f.path!.getPoint(speeding(f.t), this.camera.position);
      this.camera.quaternion.slerpQuaternions(f.from, this.world.entry.quaternion, smooth(f.t));
      warp.value = damp(warp.value, smooth(f.t, .4, 1) * .8, 9, dt);
      if (f.t >= 1) this.emerge(f);
      return;
    }
    // Arriving. The place already answers: scrolling on bends the landing towards the next stop.
    this.drift(dt);
    const w = this.world, pos = new Vector3(), quat = new Quaternion(); w.pose(w.progress, pos, quat);
    if (f.phase === 'rise') this.approach(f, speeding(1 - f.t), pos, quat);
    else {
      const e = 1 - (1 - f.t) ** 3;
      f.path!.getPoint(e, this.camera.position).addScaledVector(pos.sub(f.path!.v3), e);
      this.camera.quaternion.slerpQuaternions(f.from, quat, smooth(f.t));
    }
    warp.value = damp(warp.value, 0, 4.5, dt);
    if (f.t >= 1) this.land(f);
  }

  private land(f: Flight) {
    this.flight = null;
    this.loose = 0; if (f.phase === 'fade') { this.speed.v = 0; this.goal = f.at; }
    this.on.arrive(this.world);
  }

  /** How many windows are redrawn each frame. All of them, unless the machine can't keep up. */
  windows = this.low ? 2 : 6;
  /** Refresh the windows, so what moves inside them moves as smoothly as everything else. */
  private portals() {
    const f = this.flight, list = this.world.exits;
    if (f?.phase === 'rise') {
      // The world just left shrinks into its portal.
      const w = f.past!; w.run(this.time, this.beyond(f.portal, w), false); w.rig!.place(this.far, 0, 0); w.rig!.reset();
      f.portal.capture(this.renderer, w, this.camera, f.t < .3);
      if (f.t < .22) return;
    }
    if (f && (f.phase === 'open' || f.phase === 'out')) {
      f.to.run(this.time, this.beyond(f.portal, f.to), false);
      f.to.rig!.place(this.far, 0, 0); f.to.rig!.reset();
      f.portal.capture(this.renderer, f.to, this.camera, true);
      if (f.t > .25) return;
    }
    const visible = list.filter(p => p !== f?.portal && this.worlds.has(p.to) && this.near(p));
    if (!visible.length) return;
    // An equal share each frame, so every frame costs the same.
    const n = Math.min(this.windows, visible.length);
    for (let i = 0; i < n; i++) {
      const p = visible[this.turn++ % visible.length], w = this.worlds.get(p.to)!;
      w.run(this.time, this.beyond(p, w), false);
      p.capture(this.renderer, w, this.camera);
    }
  }
  /** Where the camera stands on the far side of a portal, so that world shows what is in view from there. */
  private beyond(p: Portal, w: World) {
    p.updateWorldMatrix(true, false);
    throughPortal(p, w, this.camera, this.far);
    return this.far;
  }
  private far = new PerspectiveCamera();
  private near(p: Portal) {
    return p.visible && p.getWorldPosition(new Vector3()).distanceTo(this.camera.position) < 40;
  }

  private pending = 0; private strain = 0; private ease = this.low ? 0 : -1; private calm = 0; private busy = false;
  /** The last change made for speed, kept until the next reading shows whether it helped. */
  private trial: { fps: number; cap: number; ratio: number; windows: number; up: boolean } | null = null;
  /** The frame rate this device is held to by something other than drawing, such as a battery saver. */
  private held = 0; private spared = false;
  private redraw(ratio: number) { this.ratio = ratio; this.post.size(innerWidth, innerHeight, ratio); }
  /** If the machine keeps missing frames, draw a little less. If that changes nothing, the pictures were never the problem: put them back. */
  private adapt(raw: number) {
    if (raw > .25) return;
    this.slow += raw; this.frames++; if (this.flight) this.busy = true;
    if (this.frames < 50) return;
    const fps = this.fps = this.frames / this.slow, busy = this.busy, w = this.world, t = this.trial;
    this.slow = this.frames = 0; this.busy = false; this.trial = null;
    if (t && !busy) {
      if (t.up) { if (fps < 54) { w.ratio = t.ratio; w.settled = true; this.redraw(this.sharp(w)); return; } }
      else if (fps < t.fps * 1.12) {
        // Fewer windows didn't help: give them back, and try a smaller picture before concluding anything.
        if (t.windows !== this.windows) { this.windows = t.windows; this.spared = true; this.strain = 1; }
        else { this.cap = t.cap; this.held = fps; this.strain = 0; if (this.sharp(w) !== this.ratio) this.redraw(this.sharp(w)); return; }
      }
    }
    if (this.held) { if (fps > this.held * .8 && fps < this.held * 1.25) return; this.held = 0; this.spared = false; }
    this.strain = fps < 50 ? this.strain + 1 : Math.max(0, this.strain - .5);
    this.calm = fps > 56 && !busy ? this.calm + 1 : 0;
    // Phones start light, and take on more while they have room to spare: first every window, then a sharper picture.
    if (this.ease >= 0) { if (fps < 54) this.ease = -1; else if (++this.ease > 2 && this.windows < 6) { this.windows++; this.ease = 1; } }
    if (this.hand && this.calm > 3 && !w.settled && !this.down && this.ratio < this.cap - .02) {
      this.trial = { fps, cap: this.cap, ratio: w.ratio, windows: this.windows, up: true }; this.calm = 1;
      w.ratio = Math.min(this.cap, this.ratio * 1.18); this.redraw(w.ratio); return;
    }
    const floor = this.hand ? this.coarsest() : .8;
    const before = { fps, cap: this.cap, ratio: this.ratio, windows: this.windows, up: false };
    if (this.strain >= 2 && this.windows > 2 && !this.spared) { this.strain = 1; this.windows = this.windows > 3 ? 3 : 2; this.trial = before; }
    else if (this.strain >= 2 && this.ratio > floor + .01) {
      this.strain = 0; const next = Math.max(floor, this.ratio * .82);
      // Badly behind: don't make them wait for the next portal.
      if (fps < 44 && !this.flight) { this.cap = next; this.redraw(next); this.trial = before; } else this.pending = next;
    }
  }

  // ---- pointer

  private listen() {
    const el = this.renderer.domElement;
    const track = (e: PointerEvent) => {
      this.finger = e.pointerType === 'touch';
      this.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    };
    addEventListener('pointermove', e => {
      if (this.down && e.pointerId !== this.down.id || this.fingers.size > 1) return;
      track(e);
      this.inside = e.target === el && e.pointerType !== 'touch';
      if (!this.inside && !this.down) this.clearHover();
      // The button came up somewhere we couldn't see.
      if (this.down && e.pointerType === 'mouse' && !e.buttons) this.down = null;
      if (!this.down) return;
      const dx = e.clientX - this.down.x, dy = e.clientY - this.down.y;
      if (!this.down.moved && Math.hypot(dx, dy) < 6) return;
      const finger = e.pointerType === 'touch';
      // A swipe keeps the direction it began with, so a slanted one still counts.
      if (finger && !this.down.axis) { this.down.axis = Math.abs(dy) > Math.abs(dx) * .8 ? 'y' : 'x'; if (this.down.axis === 'y') this.clearHover(); }
      this.down.moved = true;
      if (finger) { const ms = Math.max(4, e.timeStamp - this.down.when); this.down.v += (dy / ms - this.down.v) * .5; this.down.when = e.timeStamp; }
      this.down.x = e.clientX; this.down.y = e.clientY;
      const touch = this.down.target?.userData.touch, drag = touch?.drag;
      if (this.down.axis === 'y') { if (dy > 0) this.down.pulled = 0; this.nudge(-dy / innerHeight * 2.4, true); return; }
      if (touch?.move) this.pick();
      if (drag) drag(dx, dy);
      else if (!touch?.move) (this.world as World & { spin?(dx: number, from: number): void }).spin?.(dx, this.down.from);
    });
    // Two fingers are for zooming: neither of them moves the scene.
    const extra = (e: PointerEvent) => { if (e.pointerType !== 'touch') return e.button !== 0; if (e.isPrimary) this.fingers.clear(); this.fingers.add(e.pointerId); if (this.fingers.size < 2) return false; this.down = null; this.clearHover(); return true; };
    const lift = (e: PointerEvent) => { this.fingers.delete(e.pointerId); };
    addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true);
    el.addEventListener('pointerdown', e => {
      if (extra(e)) return;
      this.grip = Math.round(this.goal);
      track(e);
      this.pick();
      this.down = { x: e.clientX, y: e.clientY, moved: false, target: this.hovered, at: this.point.clone(), v: 0, when: e.timeStamp, id: e.pointerId, from: this.pointer.y };
    });
    // A swipe may begin on a button or a name: it is still a swipe.
    addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch' || e.target === el || (e.target as Element).closest?.('[data-scroll]') || extra(e)) return;
      this.grip = Math.round(this.goal);
      this.down = { x: e.clientX, y: e.clientY, moved: false, target: null, at: this.point.clone(), ui: true, v: 0, when: e.timeStamp, id: e.pointerId, from: 1 - e.clientY / innerHeight * 2 };
    });
    addEventListener('pointerup', e => {
      const d = this.down;
      if (d && d.id !== e.pointerId) return;
      this.down = null;
      // A quick flick carries on a little after the finger lifts.
      if (d?.axis === 'y' && Math.abs(d.v) > .25 && e.timeStamp - d.when < 90) this.nudge(-d.v * 130 / innerHeight * 2.4, true);
      if (d && !d.moved && !d.ui && !this.flight) {
        // Everything nearby feels it, whether or not something was hit.
        this.ray.setFromCamera(this.pointer, this.camera);
        G.uTapO.value.copy(this.ray.ray.origin); G.uTapD.value.copy(this.ray.ray.direction); G.uTapAt.value = this.time;
        if (d.target) d.target.userData.touch?.tap?.(d.at); else this.on.poke();
      }
      if (e.pointerType === 'touch') this.clearHover();
    });
    addEventListener('pointercancel', () => { this.down = null; this.clearHover(); });
    // Leaving the window lets go of whatever was under the pointer.
    document.documentElement.addEventListener('pointerleave', () => { this.inside = false; if (!this.down) this.clearHover(); });
    addEventListener('blur', () => { this.inside = false; this.down = null; this.clearHover(); });
    addEventListener('wheel', e => {
      if (e.ctrlKey || (e.target as Element).closest?.('[data-scroll]')) return; // pinch to zoom stays the browser's
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
      // A trackpad keeps sending after the fingers have left it. That tail belongs to the move already made, so it can't run on to the next stop.
      const size = Math.abs(px), way = Math.sign(px), w = this.world, push = this.push;
      const meant = push.world !== w || e.timeStamp - push.at > 160 || way !== push.way || size > push.size * 1.3 + 2 || size >= 90 && size === push.size;
      // Fingers that keep going hold their speed, where a tail fades: once the words have been there a moment, on to the next.
      if (meant) { push.from = Math.round(w.progress); push.then = e.timeStamp; push.was = size; }
      else if (e.timeStamp - push.then > 260) { if (size > push.was * .75 && size > 8 && Math.abs(w.progress - push.from) > .94) push.from = Math.round(w.progress); push.then = e.timeStamp; push.was = size; }
      Object.assign(push, { world: w, at: e.timeStamp, way, size });
      this.nudge(clamp(px, -160, 160) * (size >= 90 ? .0032 : .0022), false, push.from);
    }, { passive: false });
  }

  private pick() {
    if (this.flight) return;
    this.ray.setFromCamera(this.pointer, this.camera);
    const list: Object3D[] = [...this.world.touch, ...this.world.exits.filter(p => p.open > .5).map(p => p.face)].filter(present);
    const hit = this.ray.intersectObjects(list, true).find(h => h.object.type !== 'Points');
    let o: Object3D | null = hit?.object ?? null;
    while (o && !o.userData.touch) o = o.parent;
    this.setHover(o as Touchable | null);
    if (hit && o) { this.point.copy(hit.point); (o as Touchable).userData.touch?.move?.(hit.point); }
  }
  private setHover(t: Touchable | null) {
    if (t === this.hovered) return;
    this.hovered?.userData.touch?.leave?.();
    this.hovered = t;
    t?.userData.touch?.enter?.();
    this.renderer.domElement.style.cursor = t ? t.userData.touch?.drag ? 'grab' : 'pointer' : '';
  }
  private clearHover() { this.setHover(null); }
}
