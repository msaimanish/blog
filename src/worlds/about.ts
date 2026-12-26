import { CircleGeometry, DirectionalLight, Mesh, MeshBasicMaterial, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, damp } from '../engine/shared';
import { World } from '../engine/world';
import { Figure } from '../objects/figure';
import { relief } from '../objects/lettering';
import { beads, contours, sky, strandland, wave } from '../objects/scenery';
import { about, experience, open, school } from '../content/panels';
import { MAP } from './map';

const SUN: [number, number, number] = [.06, .12, -1];

export class About extends World {
  name = 'about'; title = 'About'; accent = '#ff8f7a';
  grade = { bloom: .35, threshold: .9, vignette: .38 };
  veil = '24, 8, 28';
  lighting = { key: '#ffe6cc', power: 1.8 };
  figures: Figure[] = [];
  private lines: ReturnType<typeof contours>[] = [];
  private portrait = relief('/portrait.jpg', 4.4, 78);
  onPick?: (i: number) => void;
  /** How many beads the portrait is made of. */
  get beads() { return this.portrait.mesh.count; }
  constructor() {
    super();
    this.haze('#45203f', 30, 110);
    this.scene.add(sky({ top: '#0b0720', mid: '#45203f', low: '#190b20', a: '#74285a', b: '#2f1c80', strength: .2, glow: '#9c4a2c', glowAt: SUN, glowSize: 15, stars: .5, disc: { size: .075, color: '#ff9f5a', power: .95 } }));
    const land = strandland({ near: '#b98cff', far: '#ffad7a', high: '#ffe2a8', fill: '#0c0718', fog: '#5c2c40' });
    land.position.set(0, -1.6, -70);
    const aurora = wave({ width: 130, height: 8, strands: 40, power: .5, thickness: .05, speed: .55, edge: .3, colors: ['#ff8f7a', '#ffcf7a', '#ff7fb0', '#9b86ff', '#60e2df'] });
    aurora.position.set(0, 30, -112);
    this.scene.add(land, aurora, beads(80, [34, 14, 120], [0, 7, -52], ['#ffb58a', '#ff8fb5', '#b79bff'], .8));
    const key = new DirectionalLight('#ffe0bd', .6); key.position.set(4, 6, 8);
    const back = new DirectionalLight('#ff7a5c', 1.9); back.position.set(2, 2, -9);
    this.scene.add(key, back);
    const at = (i: number, x: number, y = 3.6) => new Vector3(x - 3 * Math.sin((-9 - i * 14) * .045), y, -9 - i * 14);
    const add = (i: number, id: string, label: string, model: string | null, panel: string, a: string, b: string, size = 2.7) => {
      const left = i % 2 === 0, focus = at(i, left ? -2 : 2);
      const back = contours(a, b, 8.2);
      back.position.copy(focus).add(new Vector3(0, 0, -2.3)); back.rotation.y = left ? .25 : -.25;
      this.scene.add(back); this.lines.push(back);
      if (model) {
        const f = new Figure(model, size, { yaw: left ? .25 : -.25, label, onEnter: () => this.onPick?.(i), onTap: () => this.onPick?.(i + 20) });
        f.position.copy(focus); this.scene.add(f); this.figures.push(f); this.touch.push(f.hit);
      } else {
        this.portrait.mesh.position.copy(focus); this.portrait.mesh.rotation.y = .22; this.scene.add(this.portrait.mesh);
        const { mesh } = this.portrait, pad = new Mesh(new CircleGeometry(2.35, 40), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })), p = new Vector3();
        const local = (w: Vector3) => mesh.worldToLocal(p.copy(w));
        pad.renderOrder = -1; mesh.add(pad); this.touch.push(pad);
        pad.userData.touch = {
          label, ready: () => this.progress < .5, enter: () => this.onPick?.(i), leave: () => this.portrait.leave(),
          move: (w: Vector3) => { local(w); this.portrait.point(p.x, p.y); }, tap: (w: Vector3) => { local(w); this.portrait.scatter(p.x, p.y); this.onPick?.(i + 20); },
        };
      }
      this.stops.push({ id, label, focus, yaw: left ? .26 : -.26, pitch: .06, dist: 7.8, side: left ? 'right' : 'left', panel, accent: a });
    };
    add(0, 'manish', 'About', null, about[0], '#ff8f7a', '#ffcf7a');
    add(1, 'workflow', 'The whole workflow', 'workflow', about[1], '#a07bff', '#34debc', 3.5);
    add(2, 'toronto', 'University of Toronto', 'rosette', about[2], '#ffcf7a', '#a07bff');
    add(3, 'smartshopz', 'Smartshopz', 'bag', experience[0], '#a988ff', '#34debc');
    add(4, 'gelectra', 'G-ELECTRA', 'bolt', experience[1], '#ffad43', '#ff719a');
    add(5, 'matplotlib', 'Open source', 'plot', open, '#5ea8ff', '#34debc');
    add(6, 'gitam', 'GITAM University', 'cap', school, '#34debc', '#ffad43');
    this.leave(at(7, 0, 4.2).add(new Vector3(0, 0, -4)), new Portal('toolkit', 2.3, MAP.toolkit.a, MAP.toolkit.b), new Portal('cortex', 1.5, MAP.cortex.a, MAP.cortex.b));
  }
  protected update(t: number, dt: number, cam: PerspectiveCamera, active: boolean) {
    const z = Math.min(cam.position.z, 6);
    this.figures.forEach((f, i) => { f.visible = f.position.z < z + 3 && f.position.z > z - 60; f.here = this.here(i + 1, active); if (f.visible) f.tick(t, dt, G.uKick.value); });
    this.lines.forEach((m, i) => { m.material.uniforms.uHere.value = this.here(i, active); const u = m.material.uniforms.uOn; u.value = damp(u.value, active && Math.abs(this.progress - i) < .5 ? .7 : 0, 4, dt); m.visible = m.position.z < z + 3; });
    this.portrait.mesh.visible = this.portrait.mesh.position.z < z + 3 && z > -30;
    if (this.portrait.mesh.visible) this.portrait.tick(dt);
  }
}
