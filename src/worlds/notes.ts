import { AmbientLight, DirectionalLight, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, damp } from '../engine/shared';
import { World } from '../engine/world';
import { Figure } from '../objects/figure';
import { beads, contours, papers, sky, wave } from '../objects/scenery';
import { note, noteModels, notes, posts } from '../content/panels';
import { MAP } from './map';

const SUN: [number, number, number] = [.24, .3, -1];

/** A study at night: warm paper drifting through ink. */
export class Notes extends World {
  name = 'notes'; title = 'Blog'; accent = '#a97bff';
  grade = { bloom: .3, threshold: .95, vignette: .38 };
  veil = '14, 9, 34';
  lighting = { key: '#fff0dc', power: 1.9 };
  figures: Figure[] = [];
  private lines: ReturnType<typeof contours>[] = [];
  onPick?: (i: number) => void;
  constructor(low: boolean) {
    super();
    this.haze('#17123a', 26, 90);
    this.scene.add(sky({ top: '#070618', mid: '#1a1444', low: '#0b0820', a: '#4a2a9c', b: '#6a3a4a', strength: .1, glow: '#4c3050', glowAt: SUN, glowSize: 9, stars: .5 }));
    this.scene.add(papers(low ? 80 : 170, { inner: 7.4, outer: 20, length: 92, ink: '#5533bd' }), beads(60, [30, 18, 90], [0, 0, -40], ['#a58bff', '#ffcf9a', '#6fe6c8'], .8));
    const band = wave({ width: 80, height: 5, strands: 36, power: .5, thickness: .022, edge: .4, colors: ['#ffb38a', '#a97bff', '#ffd9a0', '#7f6bff', '#6fe6c8'] });
    band.position.set(0, -7.5, -52); this.scene.add(band);
    this.scene.add(new AmbientLight('#cfc2ff', .3));
    const key = new DirectionalLight('#ffd9a8', .7); key.position.set(4, 8, 9); this.scene.add(key);
    const items = [{ id: 'intro', label: 'Blog', model: 'notebook', panel: notes }, ...posts.map((p, i) => ({ id: p.slug, label: p.title, model: noteModels[p.slug] ?? 'notebook', panel: note(i) }))];
    const tint: [string, string][] = [['#a97bff', '#ffd9a0'], ['#ffb35c', '#a97bff'], ['#5cc8ea', '#a97bff'], ['#8fa0ff', '#ff9ac0'], ['#b18cff', '#ffc27a'], ['#a97bff', '#6fe6c8']];
    items.forEach((s, i) => {
      const left = i % 2 === 1, focus = new Vector3(left ? -2.2 : 2.2, Math.sin(i * 1.3) * .8, -9 - i * 12.5);
      const f = new Figure(s.model, i ? 2.6 : 3.4, { yaw: left ? .28 : -.32, label: s.label, onEnter: () => this.onPick?.(i), onTap: () => this.onPick?.(i + 20) });
      f.position.copy(focus); const lines = contours(...tint[i % 6], 8.4); lines.position.copy(focus).add(new Vector3(0, 0, -2.4));
      this.scene.add(f, lines); this.figures.push(f); this.lines.push(lines); this.touch.push(f.hit);
      this.stops.push({ id: s.id, label: s.label, focus, yaw: left ? .24 : -.24, pitch: .05, dist: 7.6, side: left ? 'right' : 'left', panel: s.panel, accent: tint[i % 6][0] });
    });
    this.leave(new Vector3(0, 0, -9 - items.length * 12.5 - 3), new Portal('contact', 2.3, MAP.contact.a, MAP.contact.b), new Portal('cortex', 1.5, MAP.cortex.a, MAP.cortex.b));
  }
  protected update(t: number, dt: number, cam: PerspectiveCamera, active: boolean) {
    const z = Math.min(cam.position.z, 6);
    this.figures.forEach((f, i) => {
      f.visible = this.lines[i].visible = f.position.z < z + 3 && f.position.z > z - 60; f.here = this.here(i, active); if (f.visible) f.tick(t, dt, G.uKick.value); this.lines[i].material.uniforms.uHere.value = f.here;
      const u = this.lines[i].material.uniforms.uOn; u.value = damp(u.value, active && Math.abs(this.progress - i) < .5 ? .6 : 0, 4, dt);
    });
  }
}
