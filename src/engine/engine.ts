import { CubicBezierCurve3, NoToneMapping, PerspectiveCamera, PMREMGenerator, Quaternion, Raycaster, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Object3D } from 'three';
import { G, clamp, damp, mix, reduced, smooth, spring } from './shared';
import { Portal, throughPortal } from './portal';
import { Post, packed } from './post';
import { Rig } from './rig';
import { studio } from '../objects/studio';
import type { Touchable, World } from './world';

type Flight = {
  phase: 'open' | 'out' | 'in' | 'fade'; t: number; span: number; portal: Portal; to: World; at: number;
  path?: CubicBezierCurve3; from: Quaternion; into: Quaternion; swapped?: boolean;
};
export type Events = {
  arrive(world: World): void;
  leave(from: World, to: World, seconds: number): void;
  cross(to: World): void;
  stop(world: World, index: number | null): void;
  frame(dt: number): void;
  /** A tap on nothing in particular: the scenery answers. */
  poke(): void;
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
  private down: { x: number; y: number; moved: boolean; target: Touchable | null; at: Vector3 } | null = null;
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
  low = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  fps = 60;
  frozen = false;

  constructor(canvas: HTMLCanvasElement, private on: Events) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.info.autoReset = false;
    this.ratio = this.cap = Math.min(devicePixelRatio, 1.5);
  }

  add(world: World) {
    this.worlds.set(world.name, world);
    const pmrem = new PMREMGenerator(this.renderer);
    world.scene.environment = studio(pmrem, world.name);
    pmrem.dispose();
    world.rig = new Rig(world, world.lighting);
    world.prepare?.(this.renderer);
  }

  /** Draw a world once, unseen, so its shaders and shapes are on the graphics card before anyone arrives. */
  warm(world: World) {
    const target = new WebGLRenderTarget(32, 32, { ...packed, samples: 4 }), hidden: Object3D[] = [], loose: Object3D[] = [];
    world.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } if (o.frustumCulled) { loose.push(o); o.frustumCulled = false; } });
    world.rig!.place(this.camera, 0, 0); world.rig!.reset();
    this.renderer.setRenderTarget(target);
    this.renderer.render(world.scene, this.camera);
    this.finish();
    this.renderer.setRenderTarget(null);
    for (const o of hidden) o.visible = false;
    for (const o of loose) o.frustumCulled = true;
    target.dispose();
  }

  /** Wait for the graphics card to catch up. */
  finish() { const gl = this.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }

  /** Time real frames of a world, and pick the sharpest picture this machine can hold steadily. */
  measure(world: World) {
    const was = this.world; this.world = world; this.post ??= new Post(this.renderer, 4); this.resize();
    this.post.u.uGlow.value = .4; world.pose(0, this.camera.position, this.camera.quaternion); this.camera.updateMatrixWorld();
    const times: number[] = [];
    for (let i = 0; i < 9; i++) { const t = performance.now(); world.before?.(this.renderer, this.camera); this.post.render(world.scene, this.camera); this.finish(); times.push(performance.now() - t); }
    this.cost = times.sort((a, b) => a - b)[2];
    // Leave room in a 60 Hz frame for a portal, the page itself and whatever else is running.
    world.ratio = clamp(this.cap * Math.sqrt(5.5 / this.cost), Math.min(1, this.cap), this.cap);
    this.world = was;
  }
  cost = 0;
  /** The most this machine has shown it can hold. Each world is drawn as sharply as its own weight allows. */
  private cap = 1.5;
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
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(w, h);
    this.post.size(w, h, this.ratio);
    for (const world of this.worlds.values()) world.layout(this.camera);
  }

  // ---- moving within a world

  get index() { return Math.round(this.goal); }
  go(i: number) { this.goal = clamp(i, 0, this.world.end); }

  /** Continuous input, in stops. Leaning past either end opens the portal there. */
  nudge(amount: number) {
    if (this.flight || this.frozen) return;
    const w = this.world, before = this.goal, here = Math.round(w.progress);
    this.goal = clamp(this.goal + amount, Math.max(0, here - 1), Math.min(w.end, here + 1));
    this.settle = .16; this.lean = amount;
    const over = before + amount - this.goal;
    const last = here === w.end && amount > 0, first = here === 0 && amount < 0;
    const ahead = last ? this.forward() : null;
    if (ahead && Math.abs(over) > 0 && w.end - w.progress < .06) {
      ahead.push = Math.min(1.2, ahead.push + Math.abs(over) * w.eager);
      if (ahead.push > 1) this.travel(ahead.to, ahead.at, ahead);
    } else if (first && !w.first && w.progress < .04 && Math.abs(over) > 0) {
      this.back += Math.abs(over);
      if (this.back > .8) { this.back = 0; this.travel('cortex'); }
    }
  }
  private back = 0; private lean = 1;
  forward(): Portal | null {
    const w = this.world as World & { focused?: Portal };
    return w.focused ?? w.exits[0] ?? null;
  }

  // ---- moving between worlds

  travel(name: string, at = 0, portal?: Portal) {
    const to = this.worlds.get(name);
    if (!to || this.flight) return;
    if (to === this.world) { this.go(at); return; }
    this.clearHover();
    const near = portal ?? this.world.exits.find(p => p.to === name && this.onScreen(p));
    if (reduced.matches) {
      this.flight = { phase: 'fade', t: 0, span: .5, portal: near ?? this.summon, to, at, from: new Quaternion(), into: new Quaternion() };
      this.on.leave(this.world, to, .25);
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
    this.flight = { phase: near ? 'out' : 'open', t: 0, span: near ? 1.75 : .75, portal: gate, to, at, from: this.camera.quaternion.clone(), into: new Quaternion() };
    if (near) this.launch(this.flight);
    this.on.leave(this.world, to, near ? 1.75 : 2.3);
  }

  private onScreen(p: Portal) {
    const v = p.getWorldPosition(new Vector3());
    if (p.open < .5 || v.distanceTo(this.camera.position) > 22) return false;
    v.project(this.camera);
    return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1;
  }

  private launch(f: Flight) {
    f.phase = 'out'; f.t = 0;
    f.from.copy(this.camera.quaternion);
    f.portal.updateWorldMatrix(true, false);
    const c = new Vector3(), s = new Vector3();
    f.portal.matrixWorld.decompose(c, f.into, s);
    const n = new Vector3(0, 0, 1).applyQuaternion(f.into), R = f.portal.radius * s.x;
    const a = this.camera.position.clone(), d = a.distanceTo(c);
    f.span = f.portal === this.summon ? 1.25 : clamp(1 + d * .065, 1.3, 2) * f.portal.pace;
    f.path = new CubicBezierCurve3(a, a.clone().addScaledVector(new Vector3(0, 0, -1).applyQuaternion(f.from), d * .22), c.clone().addScaledVector(n, Math.min(d * .6, R * 3)), c.clone().addScaledVector(n, R * RIM));
  }

  private cross(f: Flight) {
    // Continue from exactly the same view on the other side.
    const next = this.camera.clone();
    const ratio = throughPortal(f.portal, f.to, this.camera, next);
    const speed = f.path ? f.path.v2.distanceTo(f.path.v3) * 7.2 / f.span * ratio : 0;
    this.camera.position.copy(next.position);
    this.camera.quaternion.copy(next.quaternion);
    this.swap(f.to);
    f.phase = 'in'; f.t = 0; f.span = 2.1;
    f.from.copy(this.camera.quaternion);
    const end = new Vector3(); this.world.pose(0, end, f.into);
    const a = this.camera.position.clone(), d = a.distanceTo(end);
    const ahead = new Vector3(0, 0, -1).applyQuaternion(f.from), arrive = new Vector3(0, 0, 1).applyQuaternion(f.into);
    f.path = new CubicBezierCurve3(a, a.clone().addScaledVector(ahead, clamp(speed * f.span / 9, .3, d * .6)), end.clone().addScaledVector(arrive, d * .25), end);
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
    this.pace = damp(this.pace, Math.min(raw, 1 / 20), 10, Math.min(raw, 1 / 20));
    this.step(this.pace);
    this.adapt(raw);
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
    if (!f || f.phase === 'in' || f.phase === 'fade') this.world.rig!.place(this.camera, dt, this.world.progress);
    this.portals();

    // Take on the next world's exposure while approaching it, so a bright one never flares.
    const g = this.world.grade, k = this.grade, near = f?.phase === 'out' ? smooth(f.t, .1, .7) : 0;
    for (const key of ['bloom', 'threshold', 'vignette'] as const) k[key] = damp(k[key], near ? mix(g[key], f!.to.grade[key], near) : g[key], near ? 14 : 3, dt);
    const u = this.post.u;
    u.uGlow.value = k.bloom * (1 + .1 * G.uKick.value); this.post.glow.threshold.value = k.threshold; u.uVignette.value = k.vignette;
    this.flash = f?.phase === 'out' ? smooth(f.t, .84, 1) * .16 : damp(this.flash, 0, 2.6, dt); u.uFlash.value = this.flash;
    if (f?.phase === 'out') u.uTint.value.set(f.to.accent);
    this.renderer.info.reset();
    this.world.before?.(this.renderer, this.camera);
    this.post.render(this.world.scene, this.camera);
    this.on.frame(dt);
  }

  private ride(dt: number) {
    const w = this.world;
    this.settle -= dt;
    if (this.down?.moved) this.settle = Math.max(this.settle, .05);
    // Finish the move in the direction it was pushed: a flick or one wheel notch is enough.
    if (this.settle < 0) { const base = Math.floor(this.goal), part = this.goal - base; this.goal = damp(this.goal, base + (part > (this.lean > 0 ? .28 : .72) ? 1 : 0), 9, dt); }
    this.back = damp(this.back, 0, 1.6, dt);
    for (const p of w.exits) p.push = damp(p.push, 0, this.settle < 0 ? 3 : .6, dt);
    w.progress = reduced.matches ? Math.round(this.goal) : clamp(spring(w.progress, this.speed, this.goal, 5.4, dt), 0, w.end);
    w.pose(w.progress, this.camera.position, this.camera.quaternion);
    this.loose = damp(this.loose, 1, .9, dt);
    this.aim.x = spring(this.aim.x, this.aimX, this.pointer.x, 3.2, dt);
    this.aim.y = spring(this.aim.y, this.aimY, this.pointer.y, 3.2, dt);
    const calm = reduced.matches ? 0 : this.loose * this.loose, breathe = Math.sin(this.time * .32) * .05;
    const sway = new Vector3(this.aim.x * .42, this.aim.y * .24 + breathe, 0).multiplyScalar(calm).applyQuaternion(this.camera.quaternion);
    this.camera.position.add(sway);
    // Circle what is being looked at: depth shifts, but the words and the subject stay where they are.
    const i = Math.min(Math.floor(w.progress), w.end), near0 = w.stops[i].dist, dist = mix(near0, (w.stops[i + 1] ?? w.stops[i]).dist, w.progress - i);
    this.camera.rotateY(this.aim.x * .42 * calm / dist);
    this.camera.rotateX(-(this.aim.y * .24 + breathe) * calm / dist);
    this.post.u.uWarp.value = damp(this.post.u.uWarp.value, 0, 5, dt);
    this.post.u.uFade.value = damp(this.post.u.uFade.value, 0, 6, dt);

    const near = Math.round(w.progress), at = Math.abs(w.progress - near) < .24 ? near : null;
    if (at !== this.seen) { this.seen = at; this.on.stop(w, at); }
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
    const warp = this.post.u.uWarp;
    if (this.seen !== null) { this.seen = null; this.on.stop(this.world, null); }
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
    if (f.phase === 'out') {
      f.portal.hoverGoal = 1;
      if (f.portal === this.summon) f.portal.tick(dt);
      const e = f.t * f.t * mix(f.t, 1, .25);
      f.path!.getPoint(e, this.camera.position);
      this.camera.quaternion.slerpQuaternions(f.from, f.into, smooth(f.t * 1.15));
      warp.value = damp(warp.value, smooth(f.t, .35, 1) * 1.25, 9, dt);
      if (f.t >= 1) this.cross(f);
      return;
    }
    const e = 1 - (1 - f.t) ** 3;
    f.path!.getPoint(e, this.camera.position);
    this.camera.quaternion.slerpQuaternions(f.from, f.into, smooth(f.t));
    warp.value = damp(warp.value, 0, 2.6, dt);
    if (f.t >= 1) this.land(f);
  }

  private land(f: Flight) {
    this.flight = null;
    this.loose = 0; this.speed.v = 0;
    this.goal = f.at;
    this.on.arrive(this.world);
  }

  /** How many windows are redrawn each frame. All of them, unless the machine can't keep up. */
  windows = 6;
  /** Refresh the windows, so what moves inside them moves as smoothly as everything else. */
  private portals() {
    const f = this.flight, list = this.world.exits;
    if (f && f.phase !== 'in' && f.phase !== 'fade') {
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

  private pending = 0; private strain = 0;
  /** If the machine keeps missing frames, draw a little less, and only change over inside a portal, where it can't be seen. */
  private adapt(raw: number) {
    if (raw > .25) return;
    this.slow += raw; this.frames++;
    if (this.frames < 50) return;
    this.fps = this.frames / this.slow;
    this.slow = this.frames = 0;
    this.strain = this.fps < 50 ? this.strain + 1 : Math.max(0, this.strain - .5);
    if (this.strain >= 2 && this.windows > 2) { this.strain = 0; this.windows = this.windows > 3 ? 3 : 2; }
    else if (this.strain >= 2 && this.ratio > .8) {
      this.strain = 0; const next = Math.max(.8, this.ratio * .82);
      // Badly behind: don't make them wait for the next portal.
      if (this.fps < 44 && !this.flight) { this.ratio = this.cap = next; this.post.size(innerWidth, innerHeight, next); } else this.pending = next;
    }
  }

  // ---- pointer

  private listen() {
    const el = this.renderer.domElement;
    const track = (e: PointerEvent) => {
      this.pointer.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    };
    addEventListener('pointermove', e => {
      track(e);
      this.inside = e.target === el && e.pointerType !== 'touch';
      if (!this.inside && !this.down) this.clearHover();
      // The button came up somewhere we couldn't see.
      if (this.down && e.pointerType === 'mouse' && !e.buttons) this.down = null;
      if (!this.down) return;
      const dx = e.clientX - this.down.x, dy = e.clientY - this.down.y;
      if (!this.down.moved && Math.hypot(dx, dy) < 6) return;
      this.down.moved = true;
      this.down.x = e.clientX; this.down.y = e.clientY;
      const touch = this.down.target?.userData.touch, drag = touch?.drag;
      if (touch?.move) this.pick();
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) this.nudge(-dy / innerHeight * 2.4);
      else if (drag) drag(dx, dy);
      else if (!touch?.move) (this.world as World & { spin?(dx: number): void }).spin?.(dx);
    });
    el.addEventListener('pointerdown', e => {
      track(e);
      this.pick();
      this.down = { x: e.clientX, y: e.clientY, moved: false, target: this.hovered, at: this.point.clone() };
    });
    addEventListener('pointerup', e => {
      const d = this.down;
      this.down = null;
      if (d && !d.moved && !this.flight) {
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
      this.nudge(clamp(px, -160, 160) * (Math.abs(px) >= 90 ? .0032 : .0022));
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
