import { DirectionalLight, Group, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, damp, smooth } from '../engine/shared';
import { World } from '../engine/world';
import { Figure } from '../objects/figure';
import { beads, contours, pool, sky, water, wave } from '../objects/scenery';
import { intro, project, projects } from '../content/panels';
import { MAP } from './map';

const tones: [string, string][] = [['#9160ff', '#d1a4ff'], ['#13bfab', '#8df5de'], ['#ffad43', '#ff7f6a'], ['#5ea8ff', '#72e7f5'], ['#ff5f9e', '#a45cff'], ['#8a6cff', '#39cbb6'], ['#ff925e', '#9160ff'], ['#23bd90', '#ffd36b'], ['#4c90ff', '#28efc3'], ['#f967a6', '#ffe08a']];

const SUN: [number, number, number] = [.02, .15, -1];

export class Work extends World {
  name = 'work'; title = 'Work'; accent = '#9160ff';
  grade = { bloom: .4, threshold: .9, vignette: .4 };
  veil = '9, 4, 30';
  lighting = { key: '#fff1e2', power: 1.9 };
  items: { figure: Figure; mirror: Figure; lines: ReturnType<typeof contours>; disc: ReturnType<typeof pool>; echo: ReturnType<typeof contours>; z: number }[] = [];
  onPick?: (i: number) => void;
  constructor() {
    super();
    this.haze('#140b30', 18, 60);
    this.scene.add(sky({ top: '#06040f', mid: '#140b30', low: '#080514', a: '#3a1c96', b: '#5c1d62', strength: .12, glow: '#321a78', glowAt: SUN, glowSize: 16, stars: .7, disc: { size: .045, color: '#cdb8ff', power: .85 } }));
    const lake = water('#070512', '#4a31a8', { at: SUN, color: '#b49bff' });
    lake.position.z = -60; lake.renderOrder = 1;
    this.scene.add(lake, beads(90, [30, 12, 130], [0, 6.4, -58], ['#a58bff', '#ff9ad0', '#72e7f5'], .8));
    for (const x of [-1, 1]) {
      const band = wave({ width: 150, height: 3.4, strands: 26, power: .42, colors: ['#6c4bff', '#ff8ad0', '#9b86ff', '#4fd8ff', '#a06bff'], thickness: .02, edge: 0, speed: .7 });
      band.rotation.y = Math.PI / 2; band.position.set(x * 17, 9.5, -56); this.scene.add(band);
    }
    const key = new DirectionalLight('#fff4ea', .55); key.position.set(3, 8, 7);
    const back = new DirectionalLight('#7d5cff', 1.7); back.position.set(-5, 3, -8);
    this.scene.add(key, back);
    const mirrored = new Group(); mirrored.scale.y = -1; this.scene.add(mirrored);
    this.stops = [{ id: 'intro', label: 'Selected work', focus: new Vector3(1.6, 2.5, -11), dist: 11, yaw: 0, pitch: .07, side: 'left', panel: intro.work }];
    projects.forEach((p, i) => {
      const left = i % 2 === 1, at = new Vector3(left ? -2.5 : 2.5, 2.35, -11 - i * 10.5), [a, b] = tones[i];
      const figure = new Figure(p.artwork, 2.7, { yaw: left ? .28 : -.28, label: p.name, onEnter: () => this.onPick?.(i), onTap: () => this.onPick?.(i + 20) });
      const mirror = new Figure(p.artwork, 2.7, { yaw: 0 }); mirror.remove(mirror.hit);
      figure.position.copy(at); mirror.position.copy(at);
      const lines = contours(a, b, 8.6), echo = contours(a, b, 8.6), disc = pool(a, 3.2);
      lines.position.copy(at).add(new Vector3(left ? -.4 : .4, .2, -2.2)); echo.position.copy(lines.position); echo.renderOrder = 0;
      lines.rotation.y = left ? .3 : -.3; echo.rotation.y = lines.rotation.y;
      disc.position.set(at.x, .02, at.z); disc.renderOrder = 2; lines.renderOrder = 2;
      this.scene.add(figure, lines, disc); mirrored.add(mirror, echo);
      this.items.push({ figure, mirror, lines, disc, echo, z: at.z });
      this.touch.push(figure.hit);
      this.stops.push({ id: p.artwork, label: p.name, focus: at, yaw: left ? .3 : -.3, pitch: .07, dist: 7.4, side: left ? 'right' : 'left', panel: project(i), accent: a, lift: -.03 });
    });
    this.leave(new Vector3(0, 3, -11 - projects.length * 10.5 - 6), new Portal('about', 2.3, MAP.about.a, MAP.about.b), new Portal('cortex', 1.5, MAP.cortex.a, MAP.cortex.b));
  }
  protected update(t: number, dt: number, cam: PerspectiveCamera, active: boolean) {
    const z = Math.min(cam.position.z, 6);
    this.items.forEach((o, i) => {
      const show = o.z < z + 4 && o.z > z - 46;
      for (const x of [o.figure, o.mirror, o.lines, o.echo, o.disc]) x.visible = show;
      if (!show) return;
      // The first few wait together at the start; the rest arrive one at a time.
      const first = i === 0 ? (this.progress < 1 || !active ? 1 : 0) : i < 3 ? 1 - smooth(active ? this.progress : 0, .25, .75) : 0, here = Math.max(first, this.here(i + 1, active));
      o.figure.here = here; for (const m of [o.lines, o.echo]) m.material.uniforms.uHere.value = here; o.disc.scale.setScalar(Math.max(.001, here));
      o.figure.tick(t, dt, G.uKick.value); o.mirror.shadow(o.figure, t);
      const on = active && Math.abs(this.progress - 1 - i) < .5 ? 1 : 0;
      for (const m of [o.lines, o.echo]) m.material.uniforms.uOn.value = damp(m.material.uniforms.uOn.value, on * .7 + o.figure.hover * .6, 4, dt);
      o.disc.material.uniforms.uOn.value = o.lines.material.uniforms.uOn.value;
    });
  }
}
