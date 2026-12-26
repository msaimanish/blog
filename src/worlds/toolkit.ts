import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, IcosahedronGeometry, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, damp, reduced, smooth, tau } from '../engine/shared';
import { World } from '../engine/world';
import { halo, label } from '../objects/lettering';
import { beads, sky, wave } from '../objects/scenery';
import { skill, skills, toolkit } from '../content/panels';
import { MAP } from './map';

type Node = { name: string; ball: Mesh; tag: Sprite; h: number; goal: number; glow: Mesh; at: Vector3 };
const SUN: [number, number, number] = [.16, .24, -1];

export class Toolkit extends World {
  name = 'toolkit'; title = 'Toolkit'; accent = '#2fe0c4';
  grade = { bloom: .4, threshold: .85, vignette: .4 };
  veil = '2, 16, 22';
  lighting = { key: '#f0fffb', power: 1.7 };
  clusters: { group: Group; core: Mesh; shell: LineSegments; nodes: Node[]; spin: number; speed: number; tip: number; tipGoal: number; since: number; glow: number; goal: number; lines: ShaderMaterial }[] = [];
  onPick?: (i: number) => void;
  constructor() {
    super();
    this.haze('#041a22', 40, 130);
    this.scene.add(sky({ top: '#02060f', mid: '#04161f', low: '#030713', a: '#06504f', b: '#211d78', strength: .22, glow: '#0a4048', glowAt: SUN, glowSize: 6, stars: 1.6, disc: { size: .018, color: '#c8fff2', power: 1 } }));
    this.scene.add(beads(120, [60, 34, 110], [0, 0, -44], ['#5ff0d5', '#6f9bff', '#a58bff'], .8));
    const river = wave({ width: 120, height: 7, strands: 44, power: .4, thickness: .03, edge: 0, colors: ['#34debc', '#5b8dff', '#9160ff', '#34debc', '#60e2df'] });
    river.position.set(0, -11, -66); this.scene.add(river);
    const key = new DirectionalLight('#eafffb', 1.2); key.position.set(-4, 6, 8); this.scene.add(key);
    const spots = [new Vector3(-8.5, 2.6, -24), new Vector3(8, -1.4, -36), new Vector3(-6.5, .4, -52)];
    this.stops.push({ id: 'intro', label: 'Toolkit', focus: new Vector3(-1, .2, -26), dist: 25, side: 'left', panel: toolkit, lift: -.05 });
    skills.forEach((s, k) => {
      const group = new Group(); group.position.copy(spots[k]);
      const core = new Mesh(new IcosahedronGeometry(.82, 1), new MeshPhysicalMaterial({ color: s.color, roughness: .22, clearcoat: 1, flatShading: true, emissive: s.color, emissiveIntensity: .06, envMapIntensity: .8 }));
      const cage = new BufferGeometry(); const src = new IcosahedronGeometry(1.32, 1), sp = src.getAttribute('position'), lp: number[] = [];
      for (let i = 0; i < sp.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) for (const j of [a, b]) lp.push(sp.getX(i + j), sp.getY(i + j), sp.getZ(i + j));
      cage.setAttribute('position', new BufferAttribute(new Float32Array(lp), 3));
      const shell = new LineSegments(cage, new MeshBasicMaterial({ color: new Color(s.color).multiplyScalar(.6), transparent: true, blending: AdditiveBlending, depthWrite: false }));
      group.add(halo(s.color, 7, .1), core, shell);
      const heart = new Mesh(new SphereGeometry(1.45, 16, 12), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); heart.renderOrder = -1; group.add(heart); this.touch.push(heart);
      heart.userData.touch = {
        label: s.group, ready: () => this.clusters[k].group.scale.x > .6, enter: () => { this.clusters[k].goal = 1; this.onPick?.(k * 5); }, leave: () => { this.clusters[k].goal = 0; },
        tap: () => { const c = this.clusters[k]; c.since = 0; c.speed = 5; this.onPick?.(k * 5 + 20); }, drag: (dx: number, dy: number) => { const c = this.clusters[k]; c.speed = dx * .4; c.tipGoal = Math.max(-.8, Math.min(.8, c.tipGoal + dy * .006)); },
      };
      const spokes: number[] = [], along: number[] = [];
      const nodes = s.items.map((name, i): Node => {
        const n = s.items.length, y = n > 1 ? 1 - 2 * (i + .5) / n : 0, a = i * 2.4 + k, r = Math.sqrt(1 - y * y), R = 2.75;
        const at = new Vector3(r * Math.cos(a) * R * 1.12, y * R * .92, r * Math.sin(a) * R);
        const ball = new Mesh(new SphereGeometry(.2, 28, 20), new MeshPhysicalMaterial({ color: s.color, roughness: .3, clearcoat: 1, emissive: s.color, emissiveIntensity: .12 }));
        ball.position.copy(at);
        const tag = label(name, .37); tag.position.copy(at).add(new Vector3(0, -.42, 0)); tag.renderOrder = 5;
        const glow = halo(s.color, 1.6, .24); glow.position.copy(at);
        const node: Node = { name, ball, tag, h: 0, goal: 0, glow, at };
        const pad = new Mesh(new SphereGeometry(.55, 8, 6), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pad.position.copy(at);
        pad.userData.touch = { label: name, ready: () => (tag.material as SpriteMaterial).opacity > .3, enter: () => { node.goal = 1; this.onPick?.(k * 5 + i); }, leave: () => { node.goal = 0; }, tap: () => { node.h = 2.2; this.onPick?.(k * 5 + i + 20); }, drag: (dx: number) => { this.clusters[k].speed = dx * .4; } };
        group.add(ball, tag, glow, pad); this.touch.push(pad);
        for (let q = 0; q < 10; q++) for (const e of [q / 10, (q + 1) / 10]) { const p = at.clone().multiplyScalar(.45 + .55 * e); p.y += .35 * Math.sin(e * Math.PI); spokes.push(p.x, p.y, p.z); along.push(e, i / n); }
        return node;
      });
      const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(spokes), 3)); g.setAttribute('aT', new BufferAttribute(new Float32Array(along), 2));
      const lines = new ShaderMaterial({
        transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...G, uA: { value: new Color(s.color) }, uOut: { value: 1 } },
        vertexShader: 'attribute vec2 aT; varying vec2 vT; uniform float uOut; void main(){ vT = aT; gl_Position = projectionMatrix*modelViewMatrix*vec4(position*uOut,1.); }',
        fragmentShader: 'varying vec2 vT; uniform vec3 uA; uniform float uTime, uNote; void main(){ float p = exp(-pow((vT.x - fract(uTime*.35 + vT.y*3.7)*1.4 + .2)*6., 2.)); gl_FragColor = vec4(uA*(.28 + p*(1.4 + uNote)), 1.); }',
      });
      group.add(new LineSegments(g, lines));
      this.clusters.push({ group, core, shell, nodes, spin: 0, speed: 0, tip: 0, tipGoal: 0, since: 9, glow: 0, goal: 0, lines }); this.scene.add(group);
      const side = k % 2 ? 'left' : 'right';
      this.stops.push({ id: s.group.toLowerCase().replace(/[^a-z]+/g, '-'), label: s.group, focus: spots[k], yaw: k % 2 ? -.2 : .2, pitch: .08, dist: 11, side, panel: skill(k), accent: s.color });
    });
    this.leave(new Vector3(2, 0, -72), new Portal('milestones', 2.3, MAP.milestones.a, MAP.milestones.b), new Portal('cortex', 1.5, MAP.cortex.a, MAP.cortex.b));
  }
  /** Seen through its window, everything waits close behind the glass, so there is something to see from any side. It spreads to its places once you are in. */
  private gather = 1; private huddle?: Vector3[];
  private together() {
    const q = this.entry.quaternion, at = (x: number, y: number, z: number) => new Vector3(x, y, -z).applyQuaternion(q).add(this.entry.position);
    return this.huddle ??= [at(0, 0, 7), at(3.4, 1.7, 11), at(-3.4, -1.5, 11)];
  }
  light(name: string | null) { for (const c of this.clusters) for (const n of c.nodes) n.goal = n.name === name ? 1 : 0; }
  protected update(t: number, dt: number, _cam: PerspectiveCamera, active: boolean) {
    this.gather = reduced.matches ? (active ? 0 : 1) : damp(this.gather, active ? 0 : 1, active ? 2.8 : 6, dt); const near0 = this.together();
    this.clusters.forEach((c, k) => {
      c.group.position.lerpVectors(this.stops[k + 1].focus, near0[k], this.gather);
      // Together at the start, then one at a time, named only up close.
      const far = 1 - smooth(active ? this.progress : 0, .25, .75), here = Math.max(k ? far : this.progress < 1 || !active ? 1 : 0, this.here(k + 1, active)), near = active ? this.here(k + 1, true) : 0;
      c.group.visible = here > .01; c.group.scale.setScalar(Math.max(.001, here * (1 - .4 * this.gather)));
      c.speed = damp(c.speed, .1, 1.5, dt); c.spin += c.speed * dt;
      c.group.rotation.y = c.spin; c.tipGoal = damp(c.tipGoal, 0, .8, dt); c.tip = damp(c.tip, c.tipGoal, 6, dt); c.group.rotation.x = c.tip + .06 * Math.sin(t * .3 + k);
      c.since += dt; c.glow = damp(c.glow, c.goal, 7, dt);
      // A tap throws the tools outward; they swing back like springs.
      const out = 1 + .42 * Math.exp(-c.since * 2.1) * Math.sin(Math.min(c.since * 5.2, 40)) + .05 * c.glow; c.lines.uniforms.uOut.value = out;
      (c.core.material as MeshPhysicalMaterial).emissiveIntensity = .06 + .5 * c.glow + .8 * Math.exp(-c.since * 3);
      c.core.rotation.set(t * .2, -t * .3, 0); c.shell.rotation.set(-t * .13, t * .17, 0);
      c.core.scale.setScalar(1 + .07 * G.uKick.value + .05 * Math.sin(t * 1.4 + k * tau / 3));
      for (const n of c.nodes) {
        n.h = damp(n.h, n.goal, 6, dt); n.ball.position.copy(n.at).multiplyScalar(out); n.glow.position.copy(n.ball.position); n.tag.position.copy(n.ball.position).y -= .42; n.ball.scale.setScalar(1 + .55 * n.h);
        (n.ball.material as MeshPhysicalMaterial).emissiveIntensity = .12 + n.h * .8;
        n.glow.scale.setScalar(.7 + n.h * .8); (n.tag.material as SpriteMaterial).opacity = (.8 + .2 * n.h) * near;
      }
    });
  }
}
