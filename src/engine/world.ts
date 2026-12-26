import { CatmullRomCurve3, Color, Fog, Matrix4, Object3D, Quaternion, Scene, Vector3, type PerspectiveCamera, type WebGLRenderer } from 'three';
import { Portal } from './portal';
import type { Lighting, Rig } from './rig';
import { clamp, damp, smooth } from './shared';

export type Side = 'left' | 'right' | 'center';
export type Stop = {
  id: string;
  label: string;
  /** What the camera looks at, and from where. */
  focus: Vector3; yaw?: number; pitch?: number; dist: number;
  side: Side;          // where the words go; the object takes the other half
  panel?: string;      // HTML
  accent?: string;
  lift?: number;
};
export type Grade = { bloom: number; threshold: number; vignette: number };

/** Something in a scene that responds to the pointer. */
export type Touchable = Object3D & { userData: { touch?: { enter?(): void; leave?(): void; tap?(at: Vector3): void; drag?(dx: number, dy: number): void; move?(at: Vector3): void; ready?(): boolean; label?: string } } };

const up = new Vector3(0, 1, 0);

export abstract class World {
  scene = new Scene();
  entry = new Object3D();
  entryRadius = 2.4;
  stops: Stop[] = [];
  exits: Portal[] = [];
  touch: Object3D[] = [];
  grade: Grade = { bloom: .5, threshold: .9, vignette: .4 };
  /** The shade laid behind words, as r, g, b, so it belongs to the scene. */
  veil = '8, 6, 17';
  lighting: Lighting = { key: '#fff1e0', power: 2 };
  rig?: Rig;
  poses: { pos: Vector3; quat: Quaternion }[] = [];
  private curve!: CatmullRomCurve3;
  private last = -1;
  progress = 0;
  /** Nothing lies before this one: scrolling back stays put. */
  first = false;
  /** How readily scrolling on leads through the portal ahead. */
  eager = 1.5;
  abstract name: string;
  abstract title: string;
  abstract accent: string;

  protected haze(color: string, near: number, far: number) {
    this.scene.fog = new Fog(new Color(color), near, far);
  }

  /** Extra stop at the end that frames the ways out. */
  protected leave(at: Vector3, next: Portal | null, home: Portal, yaw = 0) {
    const turn = new Quaternion().setFromAxisAngle(up, yaw);
    this.exits = next ? [next, home] : [home];
    for (const p of this.exits) this.scene.add(p);
    this.ways = { at, next, home, turn };
    this.stops.push({ id: 'onward', label: 'Onward', focus: at, dist: 11, yaw, side: 'center' });
  }
  private ways?: { at: Vector3; next: Portal | null; home: Portal; turn: Quaternion };

  /** Place the cameras for this viewport: beside the words on wide screens, above them on tall ones. */
  layout(cam: PerspectiveCamera) {
    const tall = cam.aspect < .9;
    const half = Math.tan(cam.fov * Math.PI / 360);
    if (this.ways) {
      const { at, next, home, turn } = this.ways;
      const place = (p: Portal, x: number, y: number, z = 0) => {
        p.position.set(x, y, z).applyQuaternion(turn).add(at);
        p.quaternion.copy(turn);
      };
      if (next) {
        place(next, tall ? 0 : 2.1, tall ? 1.7 : .1);
        place(home, tall ? 0 : -3.6, tall ? -2.5 : .1, tall ? .2 : .6);
      } else place(home, 0, .2);
    }
    this.poses = this.stops.map(stop => {
      const { focus, yaw = 0, pitch = 0, side } = stop;
      const dist = stop.dist * (tall && side !== 'center' ? 1.42 : 1) * (side === 'center' && tall ? 1.12 : 1);
      const dir = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const pos = focus.clone().addScaledVector(dir, dist);
      const quat = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(pos, focus, up));
      const halfH = half * dist, halfW = halfH * cam.aspect;
      const shift = new Vector3();
      if (side !== 'center') {
        if (tall) shift.y = -halfH * .4;
        else shift.x = Math.min(halfW * .4, halfH * .95) * (side === 'left' ? -1 : 1);
      }
      shift.y += (stop.lift ?? 0) * halfH;
      pos.add(shift.applyQuaternion(quat));
      return { pos, quat };
    });
    this.curve = new CatmullRomCurve3(this.poses.length > 1 ? this.poses.map(p => p.pos) : [this.poses[0].pos, this.poses[0].pos.clone().add(new Vector3(0, 0, -.001))], false, 'catmullrom', .5);
    // The way in lines up with the first thing worth seeing, so a portal always frames it.
    if (this.stops.length > 1) {
      const { focus, yaw = 0, pitch = 0, dist } = this.stops[0];
      const dir = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      this.entry.position.copy(focus).addScaledVector(dir, dist + 5);
      this.entry.quaternion.setFromRotationMatrix(new Matrix4().lookAt(this.entry.position, focus, up));
    }
    this.onLayout?.(cam, tall);
  }
  onLayout?(cam: PerspectiveCamera, tall: boolean): void;

  /** Stand in front of the first thing worth seeing, as its portal shows it. */
  look(cam: PerspectiveCamera, near: number) {
    if (this.stops.length < 2) { cam.position.copy(this.entry.position); cam.position.z *= near; cam.quaternion.copy(this.entry.quaternion); return; }
    const { focus, yaw = 0, pitch = 0, dist } = this.stops[0];
    cam.position.copy(focus).addScaledVector(new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), dist * near);
    cam.quaternion.setFromRotationMatrix(new Matrix4().lookAt(cam.position, focus, up));
  }

  get end() { return this.stops.length - 1; }

  pose(p: number, pos: Vector3, quat: Quaternion) {
    const n = this.end;
    if (n === 0) { pos.copy(this.poses[0].pos); quat.copy(this.poses[0].quat); return; }
    p = clamp(p, 0, n);
    const i = Math.min(n - 1, Math.floor(p)), f = p - i;
    // Linger at each stop.
    const e = f * f * (3 - 2 * f);
    this.curve.getPoint((i + e) / n, pos);
    quat.slerpQuaternions(this.poses[i].quat, this.poses[i + 1].quat, e);
  }

  /** How present stop `i`'s object is: it arrives as you approach, and stays until you have passed. */
  protected here(i: number, active: boolean) {
    const d = (active ? this.progress : 0) - i;
    return d < 0 ? smooth(1 + d, .2, .8) : 1 - smooth(d, .75, 1.1);
  }

  /** Called when rendered, whether visited or only glimpsed through a portal. */
  run(time: number, cam: PerspectiveCamera, active: boolean) {
    const dt = this.last < 0 ? 0 : Math.min(.1, time - this.last);
    if (dt === 0 && this.last >= 0) return;
    this.last = time;
    this.update(time, dt, cam, active);
    // The ways out open only once there is nothing left to read.
    if (this.ways) for (const p of this.exits) p.open = active ? smooth(this.progress, this.end - .8, this.end - .12) : 0;
    for (const p of this.exits) p.tick(dt);
  }
  protected abstract update(time: number, dt: number, cam: PerspectiveCamera, active: boolean): void;
  /** Once, when the graphics card is ready. */
  prepare?(renderer: WebGLRenderer): void;
  /** Before each frame drawn from inside this world. */
  before?(renderer: WebGLRenderer, cam: PerspectiveCamera): void;
  /** How sharply this machine can draw it: pixels per CSS pixel. */
  ratio = 0;
  /** Tried sharper, and it cost frames. */
  settled = false;
  /** Scrolling on from here: turn to the way out first, instead of leaving at once. */
  lead?(): void;
  /** Being left for from there: have its portal ready in front. */
  face?(name: string): void;
  enter() {}
  exit() {}
}

export { damp };
