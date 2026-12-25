import { Box3, Group, Mesh, SphereGeometry, MeshBasicMaterial, Vector3 } from 'three';
import { damp } from '../engine/shared';
import type { Touchable } from '../engine/world';
import { miniature, type Model } from './miniatures';

const hitMaterial = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** A miniature you can hover, spin and tap. */
export class Figure extends Group {
  body = new Group();
  hit: Touchable;
  hover = 0;
  /** 0 is away, 1 is fully here. Arrivals spin into place. */
  here = 1;
  private goal = 0; private spin = 0; private velocity = 0; private hop = 0; private hopV = 0; private tilt = 0;
  private parts: ((t: number, h: number, since: number) => void)[] = [];
  /** Seconds since it was tapped. */
  since = 99; private lean = { x: 0, y: 0, gx: 0, gy: 0 }; private at = new Vector3();
  private base: number;
  private seed: number;
  constructor(name: string, size: number, opts: { model?: Model; yaw?: number; label?: string; onTap?: () => void; onEnter?: () => void; onLeave?: () => void } = {}) {
    super();
    const model = opts.model ?? miniature(name)!;
    const span = new Box3().setFromObject(model.root).getSize(new Vector3());
    model.root.scale.setScalar(size / Math.max(span.x, span.y, span.z * .8));
    this.body.add(model.root);
    this.add(this.body);
    this.parts = model.animate;
    this.base = opts.yaw ?? -.3;
    this.seed = name.length * 1.7 + name.charCodeAt(0);
    this.hit = new Mesh(new SphereGeometry(size * .56, 12, 8), hitMaterial) as unknown as Touchable;
    this.hit.renderOrder = -1;
    this.hit.userData.touch = {
      label: opts.label,
      enter: () => { this.goal = 1; opts.onEnter?.(); },
      leave: () => { this.goal = 0; this.lean.gx = this.lean.gy = 0; opts.onLeave?.(); },
      ready: () => this.here > .6,
      // It turns to face the pointer.
      move: w => { this.worldToLocal(this.at.copy(w)); this.lean.gx = -this.at.y / size * .7; this.lean.gy = this.at.x / size * .9; },
      tap: () => { this.hopV = 3.6; this.since = 0; opts.onTap?.(); },
      drag: (dx, dy) => { this.velocity = dx * .55; this.tilt = Math.max(-.7, Math.min(.7, this.tilt + dy * .006)); },
    };
    this.add(this.hit);
  }
  /** Copy another figure's pose, for reflections. */
  shadow(other: Figure, t: number) {
    this.body.position.copy(other.body.position); this.body.rotation.copy(other.body.rotation); this.body.scale.copy(other.body.scale); this.body.visible = other.body.visible;
    for (const move of this.parts) move(t + this.seed, other.hover, other.since);
  }
  tick(t: number, dt: number, pulse = 0) {
    this.hover = damp(this.hover, this.goal, 6, dt); this.since += dt;
    this.lean.x = damp(this.lean.x, this.lean.gx, 7, dt); this.lean.y = damp(this.lean.y, this.lean.gy, 7, dt);
    this.spin += this.velocity * dt;
    this.velocity = damp(this.velocity, 0, 1.7, dt);
    // Come back to face the reader once the spin dies down.
    if (Math.abs(this.velocity) < 1) this.spin = damp(this.spin, Math.round(this.spin / 6.28318) * 6.28318, 1.4, dt);
    this.tilt = damp(this.tilt, 0, .9, dt);
    this.hopV -= 14 * dt; this.hop += this.hopV * dt;
    if (this.hop < 0) { this.hop = 0; this.hopV = 0; }
    const h = this.here, away = 1 - h, pop = h + Math.sin(h * Math.PI) * .12;
    this.body.visible = h > .01;
    this.body.position.y = Math.sin(t * .9 + this.seed) * .1 + this.hop - away * .7;
    this.body.rotation.set(.1 + this.tilt + this.lean.x + .05 * Math.sin(t * .7 + this.seed), this.base + this.spin + this.lean.y + away * 2.6 + .16 * Math.sin(t * .5 + this.seed), .03 * Math.sin(t * .6));
    this.body.scale.setScalar(Math.max(.001, pop) * (1 + .07 * this.hover + .025 * pulse));
    for (const move of this.parts) move(t + this.seed, this.hover, this.since);
  }
}
