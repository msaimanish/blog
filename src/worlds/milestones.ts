import { Color, DirectionalLight, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshPhysicalMaterial, Vector3, type PerspectiveCamera } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Portal } from '../engine/portal';
import { G, REACH, generator } from '../engine/shared';
import { World } from '../engine/world';
import { Figure } from '../objects/figure';
import { halo } from '../objects/lettering';
import { beads, contours, sky } from '../objects/scenery';
import { milestone, milestones } from '../content/panels';
import { MAP } from './map';

const SUN: [number, number, number] = [-.04, .24, -1];

export class Milestones extends World {
  name = 'milestones'; title = 'Milestones'; accent = '#ffad43';
  grade = { bloom: .35, threshold: .9, vignette: .42 };
  veil = '22, 9, 9';
  lighting = { key: '#fff0d8', power: 1.8 };
  figures: Figure[] = [];
  private back: [ReturnType<typeof contours>, ReturnType<typeof halo>][] = [];
  onPick?: (i: number) => void;
  constructor() {
    super();
    this.haze('#2a121b', 16, 66);
    this.scene.add(sky({ top: '#090615', mid: '#24101c', low: '#0c0610', a: '#6b2f1c', b: '#4c1a40', strength: .2, glow: '#5a2a1a', glowAt: SUN, glowSize: 16, stars: .7, disc: { size: .06, color: '#ffa850', power: .75 } }));
    this.scene.add(beads(70, [30, 20, 96], [0, 9, -40], ['#ffc27a', '#ff8fa6', '#6fe6c8'], .7));
    // A chart you walk through: every pillar is a day, up or down.
    const r = generator(12), cells: { x: number; z: number; h: number; y: number; w: number; up: number; seed: number }[] = [];
    const floor = (z: number) => Math.max(0, -z - 8) * .1;
    for (let s = -1; s <= 1; s += 2) for (let c = 0; c < 9; c++) {
      let price = 1.5 + c;
      for (let i = 0; i < 34; i++) {
        const move = (r() - .46) * 2.6, open = price; price = Math.max(.8, Math.min(5 + c * 1.6, price + move));
        const h = Math.max(.35, Math.abs(move)), z = 6 - i * 3 - (c % 2) * 1.5;
        cells.push({ x: s * (6.6 + c * 2.6 + r() * .4), z, h, y: floor(z) + (open + price) / 2 - 3.2 + c * .5, w: 1.05 + r() * .4, up: move > 0 ? 1 : 0, seed: r() });
      }
    }
    const tops = milestones.map((_, i) => new Vector3(i % 2 ? 2.2 : -2.2, floor(-11 - i * 14) + .6, -11 - i * 14));
    tops.forEach((p, i) => cells.push({ x: p.x, z: p.z, h: 7, y: p.y - 3.5, w: 2.5, up: i % 2 ? 0 : 1, seed: .5 }));
    const up = new Color('#0f8f74'), down = new Color('#b32a50');
    const make = (thin: boolean) => {
      const geo = new RoundedBoxGeometry(1, 1, 1, thin ? 1 : 2, thin ? .3 : .09), info = new Float32Array(cells.length * 2), m = new Matrix4();
      const mat = new MeshPhysicalMaterial({ roughness: .3, clearcoat: 1, clearcoatRoughness: .16, envMapIntensity: .5 });
      // Each candle breathes with the bass, and fades into shadow toward its foot.
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, G);
        sh.vertexShader = 'attribute vec2 aI; uniform float uTime, uBass; varying float vLift, vNear;' + REACH + sh.vertexShader.replace('#include <project_vertex>', `vLift = position.y + .5;
          vec4 mvPosition = instanceMatrix * vec4(transformed, 1.);
          vec3 seat = instanceMatrix[3].xyz; vNear = aI.y*(feel(seat, 2.4) + 1.5*ring(seat, 11., 2.4)); mvPosition.y += vNear*1.1;
          mvPosition.y += aI.y * (.22*sin(uTime*.6 + aI.x*40.) + uBass*1.1*aI.x*(position.y + .5));
          mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
        sh.fragmentShader = 'varying float vLift, vNear;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.06, 1., pow(clamp(vLift, 0., 1.), 1.6));')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (.1 + .9*vNear);');
      };
      const mesh = new InstancedMesh(geo, mat, cells.length);
      cells.forEach((c, i) => {
        const w = thin ? .09 : c.w, pillar = c.h > 6.5, h = thin ? c.h + (pillar ? 0 : 1.3 + c.seed) : c.h;
        mesh.setMatrixAt(i, m.makeScale(w, h, w).setPosition(c.x, c.y, c.z)); mesh.setColorAt(i, c.up ? up : down); info.set([c.seed, pillar ? 0 : 1], i * 2);
      });
      geo.setAttribute('aI', new InstancedBufferAttribute(info, 2)); mesh.frustumCulled = false; return mesh;
    };
    this.scene.add(make(false), make(true));
    const key = new DirectionalLight('#fff0da', .55); key.position.set(3, 7, 8);
    const back = new DirectionalLight('#ffb27a', 1.5); back.position.set(0, 4, -9); this.scene.add(key, back);
    const tint: [string, string][] = [['#39cbb6', '#ffd36b'], ['#ffad43', '#ff719a'], ['#ffad43', '#34debc'], ['#34debc', '#ff925e']];
    milestones.forEach((s, i) => {
      const left = i % 2 === 0, focus = tops[i].clone().add(new Vector3(0, 1.75, 0));
      const f = new Figure(s.model, 2.5, { yaw: left ? .3 : -.3, label: s.title, onEnter: () => this.onPick?.(i), onTap: () => this.onPick?.(i + 20) });
      f.position.copy(focus); const lines = contours(...tint[i], 7.5); lines.position.copy(focus).add(new Vector3(0, .3, -2)); lines.material.uniforms.uOn.value = .3;
      const h = halo('#ffb45c', 7, .16); h.position.copy(focus).add(new Vector3(0, 0, -1.4));
      this.scene.add(f, lines, h); this.figures.push(f); this.back.push([lines, h]); this.touch.push(f.hit);
      this.stops.push({ id: s.model, label: s.title, focus, yaw: left ? .28 : -.28, pitch: .1, dist: 7.6, side: left ? 'right' : 'left', panel: i ? milestone(i) : milestone(0), accent: tint[i][0], lift: -.04 });
    });
    const z = -11 - 4 * 14 - 2;
    this.leave(new Vector3(0, floor(z) + 3.4, z), new Portal('notes', 2.3, MAP.notes.a, MAP.notes.b), new Portal('cortex', 1.5, MAP.cortex.a, MAP.cortex.b));
  }
  protected update(t: number, dt: number, cam: PerspectiveCamera, active: boolean) {
    const z = Math.min(cam.position.z, 6);
    this.figures.forEach((f, i) => {
      f.visible = f.position.z < z + 3; f.here = this.here(i, active); if (f.visible) f.tick(t, dt, G.uKick.value);
      const [lines, glow] = this.back[i]; lines.visible = glow.visible = f.visible && f.here > .01; lines.material.uniforms.uHere.value = f.here; glow.material.uniforms.uP.value = .16 * f.here;
    });
  }
}
