import { BufferAttribute, BufferGeometry, Color, ExtrudeGeometry, Mesh, ShaderMaterial } from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import letters from '../content/letters.json';
import { G, clamp, damp } from '../engine/shared';

export const font = new Font(letters as never);
const cut = new Map<string, ExtrudeGeometry>();
const solid = (ch: string) => {
  let g = cut.get(ch);
  if (!g) { g = new ExtrudeGeometry(font.generateShapes(ch, 1), { depth: .2, curveSegments: 7, bevelEnabled: true, bevelThickness: .035, bevelSize: .012, bevelSegments: 2 }); cut.set(ch, g); }
  return g;
};

/** Solid letters standing around the rim of a portal, sized in portal radii. They turn over one by one when they change sides. */
export class Word extends Mesh<BufferGeometry, ShaderMaterial> {
  /** Shown or not, over or under, and the size of the type. */
  on = false; top = false; em = .4; private most: number;
  private shown = 0;
  constructor(text: string, a: Color, b: Color, hover: { value: number }, open: { value: number }) {
    const pos: number[] = [], nor: number[] = [], mid: number[] = [], mids: number[] = [];
    let x = 0;
    const glyphs = (letters as unknown as { glyphs: Record<string, { ha: number }> }).glyphs, all = Array.from(text);
    const width = all.reduce((w, ch) => w + glyphs[ch].ha / 1000 + .02, 0);
    all.forEach((ch, i) => {
      const g = solid(ch), p = g.getAttribute('position'), n = g.getAttribute('normal'), w = glyphs[ch].ha / 1000 + .02;
      mids.push(x + w / 2 - width / 2);
      for (let k = 0; k < p.count; k++) { pos.push(p.getX(k) - w / 2, p.getY(k) - .36, p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)); mid.push(mids[i], all.length > 1 ? i / (all.length - 1) : 0); }
      x += w;
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); geo.setAttribute('aMid', new BufferAttribute(new Float32Array(mid), 2));
    super(geo, new ShaderMaterial({
      uniforms: { ...G, uA: { value: a }, uB: { value: b }, uHover: hover, uOpen: open, uEm: { value: .4 }, uTop: { value: 0 }, uShow: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec2 aMid; uniform float uTime, uEm, uTop, uShow, uHover, uOpen, uKick; varying vec3 vN; varying float vY, vK, vF;
        void main(){
          float show = clamp(uShow*1.7 - aMid.y*.7, 0., 1.); show = show*show*(3. - 2.*show);
          // Letters turn over into place, and ride a wave while pointed at.
          float a = (1. - show)*2.2, c = cos(a), s = sin(a);
          vec3 p = position*uEm*mix(.4, 1., show)*step(.002, show), n = normal;
          p = vec3(p.x, p.y*c - p.z*s, p.y*s + p.z*c); n = vec3(n.x, n.y*c - n.z*s, n.y*s + n.z*c);
          float wave = sin(uTime*4.5 - aMid.y*4.5), r = 1.17 + .44*uEm + uHover*(.05 + .045*wave) + .015*sin(uTime*.9 + aMid.y*3.);
          float side = mix(-1., 1., uTop), th = side*1.5707963 - side*aMid.x*uEm/r;
          vec2 out_ = vec2(cos(th), sin(th)), up = out_*side, along = vec2(up.y, -up.x);
          vec3 q = vec3(out_*r + along*p.x + up*p.y, p.z + .06 + .1*uHover);
          vN = normalize(normalMatrix*vec3(along*n.x + up*n.y, n.z)); vF = normal.z; vY = position.y + .36; vK = aMid.y;
          // Judged a little nearer than it stands, so the trading candles never cross a name.
          vec4 v = modelViewMatrix*vec4(q*uOpen, 1.); gl_Position = projectionMatrix*v;
          vec4 near = projectionMatrix*vec4(v.xy, min(v.z + 1.1, -.2), 1.); gl_Position.z = near.z/near.w*gl_Position.w;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vN; varying float vY, vK, vF; uniform vec3 uA, uB; uniform float uTime, uHover;
        void main(){
          vec3 n = normalize(vN), tint = mix(uA, uB, vK); float face = smoothstep(.7, .95, vF), l = max(dot(n, normalize(vec3(-.35, .75, .55))), 0.);
          // Lit faces, deep coloured edges, and a gleam that runs along the word.
          float gleam = pow(.5 + .5*sin(vK*5. - vY*1.2 - uTime*1.6), 24.);
          vec3 lit = mix(tint*.75 + .3, vec3(1., .985, .96), smoothstep(-.05, .6, vY));
          vec3 c = mix(tint*(.12 + .75*l) + pow(l, 12.)*.5, lit*(.92 + .25*uHover) + tint*gleam*.5, face);
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    // Long names stay an arc, never a full circle.
    this.most = 2.1 * 1.17 / Math.max(.5, width - 2.1 * .44);
    this.frustumCulled = false; this.raycast = () => {};
  }
  tick(dt: number) {
    const u = this.material.uniforms, turn = this.top !== u.uTop.value > .5;
    this.shown = clamp(this.shown + (this.on && !turn ? 1 : -1) * dt * (turn ? 3.4 : 1.7));
    if (turn && this.shown === 0) u.uTop.value = this.top ? 1 : 0;
    u.uShow.value = this.shown; u.uEm.value = damp(u.uEm.value, Math.min(this.em, this.most), 6, dt); this.visible = this.shown > 0;
  }
  hide() { this.shown = 0; this.on = false; this.visible = false; }
}
