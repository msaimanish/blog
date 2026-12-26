import { Vector3, type PerspectiveCamera } from 'three';
import { gauges } from '../content/finds';
import type { Cortex } from '../worlds/cortex';
import { roll, set } from './roll';

const v = new Vector3(), box = document.querySelector<HTMLElement>('#gauges')!;
/** Phones have room for the figures alone. */
const said = (slug: string) => innerWidth / innerHeight < .9 ? gauges[slug][0].replace(' of ', '/') : gauges[slug][0];
/** A small number beside each block of ice: what its project measured, or how fast it is sliding. Only decoration, since Work says it in full. */
export class Gauges {
  private all; private on = false;
  constructor(home: Cortex) {
    this.all = home.frozen.map(f => {
      const el = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'); el.append(b, s); box.append(el);
      s.textContent = gauges[f.slug][1]; b.textContent = said(f.slug);
      return { f, el, b, moving: false, near: false, right: false, next: 0, alpha: -1, x: 0, y: 0, reach: 0 };
    });
  }
  tick(cam: PerspectiveCamera, time: number, here: boolean) {
    if (here !== this.on) { this.on = here; box.classList.toggle('on', here); if (here) this.all.forEach((g, i) => setTimeout(() => { if (!g.moving) roll(g.b, said(g.f.slug), 900); }, 250 + i * 160)); }
    if (!here) return;
    const W = innerWidth, H = innerHeight, tall = W / H < .9;
    for (const g of this.all) {
      g.f.ice.getWorldPosition(v); g.reach = g.f.wide * 1.12 * cam.projectionMatrix.elements[5] / (cam.position.z - v.z) * H / 2; v.project(cam); g.x = (v.x * .5 + .5) * W; g.y = (.5 - v.y * .5) * H;
    }
    for (const g of this.all) {
      const { f } = g, whole = f.visible && f.since > 4;
      const { x, y, reach } = g, long = tall ? 54 : 92;
      // It stands on the side with room, and changes its mind late.
      g.right = tall ? x + reach + (g.right ? 54 : 70) < W : g.right ? x < 300 : x < 230;
      g.el.style.transform = `translate(${(x + (g.right ? reach : -reach)).toFixed(1)}px, ${y.toFixed(1)}px) translate(${g.right ? '0' : '-100%'}, -50%)`;
      g.el.classList.toggle('right', g.right);
      // Another block in the same place would leave neither readable.
      const mid = x + (g.right ? 1 : -1) * (reach + long / 2), hidden = this.all.some(o => o !== g && o.f.visible && Math.abs(o.x - mid) < o.reach * .92 + long / 2 - 4 && Math.abs(o.y - y) < o.reach);
      const alpha = whole && !hidden ? 1 : 0; if (alpha !== g.alpha) { g.alpha = alpha; g.el.style.opacity = String(alpha); if (alpha) roll(g.b, said(f.slug), 900); }
      const near = f.hover > .5 && !g.moving; if (near !== g.near) { g.near = near; g.el.classList.toggle('near', near); if (near) roll(g.b, said(f.slug)); }
      const pace = f.pace, moving = f.idle < 6 && pace > (g.moving ? .12 : .5);
      if (moving && time > g.next) { g.next = time + .07; set(g.b, `${pace.toFixed(tall ? 1 : 2)} m/s`); }
      if (moving !== g.moving) { g.moving = moving; if (!moving) { g.next = 0; roll(g.b, said(f.slug)); } }
    }
  }
}
