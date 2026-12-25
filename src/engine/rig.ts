import { DirectionalLight, Vector3, type PerspectiveCamera } from 'three';
import { clamp, damp } from './shared';
import type { World } from './world';

export type Lighting = { key: string; power: number };
const f = new Vector3(), dir = new Vector3(), right = new Vector3();

/** One key light that travels with the visitor and models whatever is in front of them. */
export class Rig {
  key: DirectionalLight; private side = 1; private fresh = true;
  constructor(private world: World, o: Lighting) {
    this.key = new DirectionalLight(o.key, o.power);
    world.scene.add(this.key, this.key.target);
  }
  place(cam: PerspectiveCamera, dt: number, progress: number) {
    const s = this.world.stops, i = clamp(Math.floor(progress), 0, s.length - 1), j = Math.min(s.length - 1, i + 1), t = progress - i, e = t * t * (3 - 2 * t);
    f.lerpVectors(s[i].focus, s[j].focus, e);
    right.set(1, 0, 0).applyQuaternion(cam.quaternion); dir.copy(cam.position).sub(f).setY(0).normalize();
    const side = (e < .5 ? s[i] : s[j]).side === 'left' ? 1 : -1;
    this.side = this.fresh ? side : damp(this.side, side, 3, dt);
    this.key.target.position.copy(f); this.key.position.copy(f).addScaledVector(right, this.side * 4.4).addScaledVector(dir, 5.4); this.key.position.y += 6.4;
    this.fresh = false;
  }
  reset() { this.fresh = true; }
}
