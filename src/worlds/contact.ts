import { AmbientLight, DirectionalLight, Group, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, smooth } from '../engine/shared';
import { World } from '../engine/world';
import { Figure } from '../objects/figure';
import { label } from '../objects/lettering';
import { hasPlatform, platform } from '../objects/platforms';
import { beads, clouds, sky, wave } from '../objects/scenery';
import { contact, online, socialLinks } from '../content/panels';
import { MAP } from './map';

const skies = {
  night: { top: '#070718', mid: '#2b2160', low: '#0f0b26', a: '#3a2a9a', b: '#125a6a', strength: .3, glow: '#3a2f80', stars: 1.4, light: '#8d7ad8', shade: '#1a1340', sun: '#b9b2ff', veil: '10, 8, 34' },
  dawn: { top: '#2a2468', mid: '#a0567c', low: '#4a2f74', a: '#c0506a', b: '#4a3aa8', strength: .12, glow: '#b8663c', stars: .2, light: '#f0a9a4', shade: '#4d3580', sun: '#ffd2a6', veil: '44, 24, 78' },
  day: { top: '#123a94', mid: '#4a8ad6', low: '#2a5cb0', a: '#6aa8ea', b: '#7a7ae0', strength: .1, glow: '#6a84a8', stars: 0, light: '#dbe9ff', shade: '#5b86cf', sun: '#fff0d6', veil: '12, 44, 112' },
  dusk: { top: '#1d1650', mid: '#6e2a5c', low: '#3b2268', a: '#c0406a', b: '#5a3ab8', strength: .22, glow: '#8c3f2c', stars: .5, light: '#ff9fa8', shade: '#4d2f7c', sun: '#ffb58a', veil: '32, 12, 48' },
} as const;

const SUN: [number, number, number] = [.02, .2, -1];

/** The hour in Hyderabad, which lights this world. */
export function hour() {
  const forced = new URLSearchParams(location.search).get('hour');
  return forced ? Number(forced) : Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
}

export class Contact extends World {
  name = 'contact'; title = 'Contact'; accent = '#6cb8ff';
  grade = { bloom: .35, threshold: .92, vignette: .34 };
  lighting = { key: '#fff4e6', power: 1.9 };
  figures: Figure[] = [];
  private craft = new Group(); private fleet: { f: Figure; tag: ReturnType<typeof label>; at: Vector3 }[] = [];
  private spots: Vector3[] = [];
  onPick?: (i: number) => void;
  constructor(low: boolean) {
    super();
    const h = hour(), s = skies[h < 5 || h >= 20 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : 'dusk'];
    this.veil = s.veil; this.haze(s.mid, 40, 130);
    this.scene.add(sky({ ...s, glowAt: SUN, glowSize: 7, disc: { size: .05, color: s.sun, power: .9 } }));
    this.scene.add(clouds(low ? 20 : 34, [26, 20, 78], s.light, s.shade), beads(50, [34, 20, 70], [0, 0, -30]));
    const sea = wave({ width: 110, height: 6, strands: 40, power: .75, thickness: .03, edge: 0 });
    sea.position.set(0, -11, -44); this.scene.add(sea);
    this.scene.add(new AmbientLight('#e4e2ff', .3));
    const key = new DirectionalLight(s.sun, .9); key.position.set(4, 7, 8); this.scene.add(key);
    const at = new Vector3(2.4, .4, -10);
    const plane = new Figure('plane', 3.5, { yaw: .2, label: 'Paper plane', onEnter: () => this.onPick?.(0), onTap: () => this.onPick?.(20) });
    const trail = wave({ width: 15, height: .62, strands: 16, power: .95, thickness: .008, edge: 0, speed: 2.4, colors: ['#5a4ab8', '#9b86ff', '#fcacb0', '#b789ff', '#d9c8ff'] });
    trail.position.set(-7.3, -4.3, -1.2); trail.rotation.z = .52;
    this.craft.add(plane, trail); this.craft.position.copy(at); this.scene.add(this.craft);
    this.figures.push(plane); this.touch.push(plane.hit);
    this.stops.push({ id: 'write', label: 'Contact', focus: at, yaw: -.18, pitch: 0, dist: 9, side: 'left', panel: contact, accent: '#6cb8ff' });
    const mid = new Vector3(-2, 1.2, -30);
    // Beside the words on wide screens, above them on tall ones, and closer together the less room there is.
    this.onLayout = (cam, tall) => { const k = tall ? .84 : Math.min(1, Math.max(.72, cam.aspect / 1.85)); this.fleet.forEach((x, i) => x.at.copy(this.spots[i]).multiply(new Vector3(k, 1.02, 1)).add(mid).add(new Vector3(tall ? 0 : (k - 1) * 1.6, tall ? -.5 : 0, 0))); };
    socialLinks.forEach((l, i) => {
      const a = i / 5 * Math.PI * 2 + .3, p = mid.clone();
      this.spots.push(new Vector3(Math.cos(a) * 2.6, Math.sin(a) * 2.15, Math.sin(a * 2) * .8));
      const f = new Figure(hasPlatform(l.label) ? l.label : 'plane', 1.5, { model: hasPlatform(l.label) ? platform(l.label) : undefined, yaw: -.3 + i * .12, label: l.label, onEnter: () => this.onPick?.(i + 1), onTap: () => { this.onPick?.(i + 21); window.open(l.href, '_blank', 'noreferrer'); } });
      const tag = label(l.label, .4, '#fffaff'); tag.renderOrder = 5; tag.userData.touch = f.hit.userData.touch; // the name is part of it
      f.position.copy(p); f.here = 1; this.scene.add(f, tag); this.figures.push(f); this.touch.push(f.hit, tag); this.fleet.push({ f, tag, at: p });
    });
    this.stops.push({ id: 'online', label: 'Elsewhere', focus: mid, yaw: .16, dist: 9.6, side: 'right', panel: online, accent: '#c8a2ff' });
    this.leave(new Vector3(0, 1, -50), null, new Portal('cortex', 2.5, MAP.cortex.a, MAP.cortex.b));
  }
  protected update(t: number, dt: number, cam: PerspectiveCamera) {
    // The fleet takes off only as you reach it, clear of the words before.
    const fly = smooth(this.progress, .2, .85);
    this.craft.position.y = .4 + .28 * Math.sin(t * .8); this.craft.rotation.z = .07 * Math.sin(t * .55); this.craft.rotation.x = .08 * Math.sin(t * .7);
    this.craft.visible = this.craft.position.z < Math.min(cam.position.z, 6) + 2;
    for (const f of this.figures) f.tick(t, dt, G.uKick.value);
    this.fleet.forEach(({ f, tag, at }, i) => { f.position.set(at.x + .2 * Math.sin(t * .5 + i), at.y + .16 * Math.cos(t * .7 + i * 2), at.z); tag.position.copy(f.position).add(new Vector3(0, -1.12, .4)); f.visible = tag.visible = fly > .01; f.scale.setScalar(Math.max(.001, fly)); tag.material.opacity = fly; f.here = fly; });
  }
}
