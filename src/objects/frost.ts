import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshPhysicalMaterial,
  NormalBlending, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RepeatWrapping, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type Object3D, type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';
import { packed } from '../engine/post';
import { G, REACH, clamp, damp, generator, spring, tau } from '../engine/shared';
import type { Touchable } from '../engine/world';
import { Figure } from './figure';
import type { Model } from './miniatures';

/** What the frozen place shares: the baked surface, the light under the ice, and the shock. */
export const cold = {
  tIce: { value: null as unknown }, uHeart: { value: new Vector3() }, uShock: { value: -99 }, uEnergy: { value: 0 }, uGrow: { value: 1 }, uMirrored: { value: 0 }, uDance: { value: 0 }, uQuiet: { value: new Vector3() },
  uFogC: { value: new Color('#161a3d') },
};

/** Draw cracks, frost and grain once into a tiling picture, so the ice costs a few lookups instead of hundreds of sums per pixel. */
export function bake(renderer: WebGLRenderer) {
  if (cold.tIce.value) return;
  const target = new WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4 });
  const quad = new FullScreenQuad(new ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      vec2 h2(vec2 p, float n){ p = mod(p, n); return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))))*43758.5453); }
      float vn(vec2 p, float n){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i, n).x, h2(i + vec2(1,0), n).x, f.x), mix(h2(i + vec2(0,1), n).x, h2(i + 1., n).x, f.x), f.y); }
      float fbm(vec2 u, float n){ float a = .5, s = 0.; for (int i = 0; i < 6; i++){ s += a*vn(u*n + float(i)*3., n); n *= 2.; a *= .5; } return s; }
      // Distance to the nearest edge between cells.
      float edge(vec2 p, float n){
        vec2 i = floor(p), f = fract(p), mg = vec2(0.), mr = vec2(0.); float md = 8.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), r = g + h2(i + g, n) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
        md = 8.;
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(x, y), r = g + h2(i + g, n) - f; if (dot(mr - r, mr - r) > .00001) md = min(md, dot(.5*(mr + r), normalize(r - mr))); }
        return md;
      }
      void main(){
        vec2 w = vec2(fbm(vUv, 4.), fbm(vUv + .37, 4.)) - .5; float m = fbm(vUv + .6, 3.);
        float big = edge(vUv*5. + w*1.3, 5.), small = edge(vUv*17. + w*3., 17.);
        float a = smoothstep(.012 + .05*m*m, 0., big) + .25*exp(-big*16.);
        float b = smoothstep(.05, 0., small)*smoothstep(.42, .62, fbm(vUv + .11, 5.));
        gl_FragColor = vec4(clamp(a, 0., 1.), clamp(b, 0., 1.), smoothstep(.3, .72, fbm(vUv + .8, 4.)), smoothstep(.2, .8, fbm(vUv, 24.)));
      }`,
  }));
  renderer.setRenderTarget(target); quad.render(renderer); renderer.setRenderTarget(null); quad.dispose();
  cold.tIce.value = target.texture;
}

const HAZE = /* glsl */`
  uniform vec3 uFogC, uHeart; uniform float uEnergy;
  vec3 glowAt(vec3 w){ float s = smoothstep(-4., 5., w.x - uHeart.x); return mix(mix(vec3(.3,.1,1.), vec3(.03,.72,.55), s), vec3(1.,.014,.022), min(uEnergy*1.3, 1.))*(1. + uEnergy); }`;

/** Ridges around the lake: real terrain, worked out once. */
export function ridges() {
  const noise = new SimplexNoise({ random: generator(11) }), n = (x: number, y: number) => noise.noise(x, y);
  const NX = 230, NZ = 150, pos = new Float32Array((NX + 1) * (NZ + 1) * 3), index: number[] = [];
  const height = (x: number, z: number) => {
    // How far outside the lake's wandering shore.
    const dx = x / 19, dz = (z + 13) / 25, shore = Math.sqrt(dx * dx + dz * dz) - 1 + .16 * n(x * .06, z * .06);
    if (shore < -.12) return -1;
    let a = 1, f = .019, s = 0, last = 1; const wx = x + 7 * n(x * .02, z * .02 + 5), wz = z + 7 * n(x * .02 + 9, z * .02);
    for (let i = 0; i < 6; i++) { let r = 1 - Math.abs(n(wx * f + i * 7.3, wz * f)); r = r ** 1.6 * last; s += r * a; last = Math.min(1, .25 + r); f *= 2.1; a *= .44; }
    const far = Math.min(1, Math.max(0, shore) / 1.5), back = Math.min(1, Math.max(0, -z - 24) / 40);
    return shore * 1.3 + (s * (2.6 + 7.4 * back) - .6) * far * far * (3 - 2 * far) + .1 * n(x * .7, z * .7) * Math.min(1, Math.max(0, shore) * 6);
  };
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    // More detail near the visitor.
    const v = j / NZ, z = 9 - 104 * v ** 1.45, u = i / NX * 2 - 1, x = u * (46 + 62 * v);
    pos.set([x, height(x, z), z], (j * (NX + 1) + i) * 3);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
    // Nothing is needed under the lake.
    for (const t of [[a, b, c], [b, d, c]]) if (t.some(k => pos[k * 3 + 1] > -.02)) index.push(...t);
  }
  const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
  const mesh = new Mesh(geo, new ShaderMaterial({
    uniforms: { ...G, ...cold },
    vertexShader: 'varying vec3 vW, vN; varying float vH, vD; void main(){ vH = position.y; vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vec4 v = viewMatrix*w; vD = -v.z; gl_Position = projectionMatrix*v; }',
    fragmentShader: /* glsl */`
      varying vec3 vW, vN; varying float vH, vD; uniform sampler2D tIce; uniform float uTime, uBass, uMirrored; ${HAZE} ${REACH}
      // Two projections are enough: from above, and from whichever side the slope faces.
      vec4 rock(float s, vec3 k){ vec3 p = vW*s; return mix(texture2D(tIce, k.x > k.z ? p.zy : p.xy), texture2D(tIce, p.xz), k.y); }
      void main(){
        vec3 k = pow(abs(normalize(vN)), vec3(4.)); k /= k.x + k.y + k.z;
        vec4 a = rock(.05, k), b = uMirrored > .5 ? vec4(.1, .1, .5, .5) : rock(.23, k);
        vec3 n = normalize(vN + vec3(a.b - .5, 0., a.a - .5)*.5 + vec3(b.a - .5, b.g*.4, b.b - .5)*.55);
        // Snow lies where it is flat enough to stay.
        float snow = smoothstep(.6, .84, n.y + (a.a - .5)*.3);
        vec3 base = mix(vec3(.03,.034,.075)*(.4 + b.b), vec3(.34,.39,.6), snow);
        float moon = max(dot(n, normalize(vec3(-.62, .5, .34))), 0.), sky = .5 + .5*n.y;
        vec3 c = base*(vec3(.62,.68,.95)*moon*1.1 + vec3(.075,.09,.22)*sky);
        // The brain lights the slopes that face it.
        vec3 to = uHeart + vec3(0., 4.5, 0.) - vW; float d = length(to);
        c += base*glowAt(vW)*max(dot(n, to/d), 0.)*9./(1. + d*d*.014);
        // And the lights overhead wash the snow that faces up.
        c += base*vec3(.03,.5,.36)*max(n.y, 0.)*smoothstep(1., 9., vH)*(.35 + .65*texture2D(tIce, vec2(vW.x*.0033 - uTime*.0022, .3)).b);
        c += base*vec3(.5,.55,1.)*(feel(vW, 4.)*.5 + ring(vW, 16., 3.)*1.2);
        // Haze pools in the valleys and swallows the distance.
        float fog = 1. - exp(-max(vD - 14., 0.)*.0135 - max(vD - 16., 0.)*.02*exp(-max(vH, 0.)*.42));
        gl_FragColor = vec4(mix(c, uFogC, fog), 1.);
      }`,
  }));
  mesh.frustumCulled = false; return mesh;
}

/** Northern lights: curtains of fine rays standing behind the mountains, brightest at the hem. */
export function lights() {
  const group = new Group();
  for (const [i, o] of [{ z: -96, y: 21, h: 40, w: 270, power: 1. }, { z: -84, y: 15, h: 30, w: 230, power: .62 }].entries()) {
    const mesh = new Mesh(new PlaneGeometry(o.w, 1, 180, 1), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { ...G, ...cold, uSeed: { value: i * 3.7 + 1 }, uTall: { value: o.h }, uPower: { value: o.power } },
      vertexShader: /* glsl */`varying vec2 vP; varying vec3 vW; uniform float uTime, uSeed, uTall;
        void main(){
          float x = position.x*.03, t = uTime*.05; vP = vec2(position.x*.01, uv.y);
          // The hem folds and drifts like cloth.
          float fold = sin(x*1.3 + t*1.7 + uSeed) + .5*sin(x*3.1 - t*2.3 + uSeed*2.) + .22*sin(x*7.3 + t*3.1);
          vec3 p = vec3(position.x + 5.*sin(x*2.2 + t + uSeed), uv.y*uTall + 3.4*sin(x*1.9 - t + uSeed) + 1.2*sin(x*5.1 + t*1.6), fold*7.);
          vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: /* glsl */`varying vec2 vP; varying vec3 vW; uniform sampler2D tIce; uniform float uTime, uSeed, uPower, uGrow, uEnergy, uBass, uDance; uniform vec2 uViewport; uniform vec3 uQuiet; ${REACH}
        void main(){
          float x = vP.x, v = vP.y;
          float fine = texture2D(tIce, vec2(x*1.7 + uTime*.0035, uSeed*.31 + v*.012)).a, broad = texture2D(tIce, vec2(x*.33 - uTime*.0022, uSeed*.17 + uTime*.0016)).b;
          float ray = mix(.45, 1., fine)*smoothstep(-.1, .75, broad), tall = mix(5.2, 2.2, fine);
          float a = smoothstep(0., .1, v)*exp(-v*tall)*smoothstep(1., .55, v)*ray*smoothstep(1.2, .75, abs(x));
          // Dimmer where the greeting is written.
          vec2 g = (gl_FragCoord.xy/uViewport - uQuiet.xy)*vec2(uViewport.x/uViewport.y, 1.)/max(uQuiet.z, .001); a *= 1. - .72*exp(-dot(g*vec2(.55, 1.), g*vec2(.55, 1.)));
          vec3 c = mix(vec3(.05,.95,.6), vec3(.26,.2,1.), smoothstep(.04, .42, v)); c = mix(c, vec3(.75,.14,.7), smoothstep(.4, .85, v)*.6);
          c = mix(c, vec3(1.,.03,.06), min(uEnergy*1.4, 1.)*.94);
          gl_FragColor = vec4(c*a*uPower*uGrow*(1. + .35*uBass + .8*feel(vW, 11.) + uDance*(.9 + .9*sin(x*26. - uTime*5.))), 1.);
        }`,
    }));
    mesh.position.set(0, o.y, o.z); mesh.frustumCulled = false; group.add(mesh);
  }
  return group;
}

/** The lake: black ice with cracks at three depths, drifts of frost, and a true mirror image of what stands on it. */
export class Lake extends Mesh<PlaneGeometry, ShaderMaterial> {
  private target = new WebGLRenderTarget(4, 4, { ...packed, depthBuffer: true });
  private cam = new PerspectiveCamera(); private ready = 0;
  constructor() {
    super(new PlaneGeometry(130, 90), new ShaderMaterial({
      uniforms: { ...G, ...cold, tMirror: { value: null }, uMirror: { value: new Matrix4() }, uReady: { value: 0 } },
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uMirror; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vM = uMirror*w; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`
        varying vec3 vW; varying vec4 vM; uniform sampler2D tIce, tMirror; uniform float uTime, uReady, uShock, uKick, uBass; ${HAZE} ${REACH}
        void main(){
          vec3 e = normalize(vW - cameraPosition); float dist = length(vW - cameraPosition); vec2 p = vW.xz, slide = e.xz/max(-e.y, .12);
          vec4 a = texture2D(tIce, p*.055), b = texture2D(tIce, p*.17 + .3), under = texture2D(tIce, (p + slide*.55)*.075 + .5), deep = texture2D(tIce, (p + slide*1.7)*.1 + .15);
          float away = length((p - uHeart.xz)*vec2(1., .8)), frost = smoothstep(.5, 1.05, a.b*.7 + b.a*.4)*.7;
          // Light travels through the cracks: from the brain, from the pointer, and out from every tap.
          float near = feel(vW, 2.3), hit = ring(vW, 7., 1.1), age = uTime - uShock, wave = age < 3. ? exp(-pow((away - age*8.)/1.5, 2.))*exp(-age*.9) : 0.;
          vec3 glow = glowAt(vW); float pool = exp(-away*away*.02);
          float veins = a.r*.75 + b.g*.35, inner = under.r*.6 + deep.g*.4;
          vec3 c = vec3(.006,.007,.026) + vec3(.03,.035,.12)*under.b*.5;
          c += glow*pool*(.05 + .05*uKick + inner*.5 + veins*.55);
          c += mix(vec3(.32,.36,.8), vec3(.5,.04,.05), min(uEnergy*1.3, 1.)*pool)*(veins*.16 + inner*.1);
          c += mix(vec3(.4,.45,1.), vec3(.25,1.,.85), smoothstep(-6., 8., vW.x))*(near*(.035 + veins*.9 + inner*.6) + hit*(.06 + veins*1.6 + inner));
          c += vec3(1.,.035,.05)*wave*(.12 + veins*1.8 + inner);
          // Reflection, broken up by the frost and the grain of the surface.
          vec2 uv = vM.xy/vM.w + (vec2(b.b, b.a) - .5)*vec2(.006, .02);
          vec3 seen = (texture2D(tMirror, uv).rgb*2. + texture2D(tMirror, uv + vec2(.0015, .009)).rgb + texture2D(tMirror, uv - vec2(.0015, .009)).rgb)*.25;
          float fr = .16 + .84*pow(1. - max(-e.y, 0.), 2.6);
          c += mix(uFogC*.8, seen, uReady)*fr*(1. - frost*.5);
          c = mix(c, vec3(.15,.15,.33)*(.55 + .6*b.a) + glow*pool*.12, frost*(1. - near*.6)*.5);
          float fog = 1. - exp(-max(dist - 14., 0.)*.026);
          gl_FragColor = vec4(mix(c, uFogC, fog), 1.);
        }`,
    }));
    this.rotation.x = -Math.PI / 2; this.position.z = -26; this.frustumCulled = false;
  }
  /** Draw the scene again from below the ice, small. `hide` is left out. */
  reflect(renderer: WebGLRenderer, scene: Object3D, cam: PerspectiveCamera, hide: Object3D[]) {
    const y = this.getWorldPosition(p).y, c = this.cam, was = [this as Object3D, ...hide].filter(o => o.visible);
    const w = Math.round(G.uViewport.value.x * .36), h = Math.round(G.uViewport.value.y * .36);
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    // The same eye, mirrored in the surface.
    c.position.copy(cam.position); c.position.y = 2 * y - c.position.y;
    cam.getWorldDirection(look); look.y *= -1; up.set(0, 1, 0).applyQuaternion(cam.quaternion); up.y *= -1; c.up.copy(up).negate();
    c.lookAt(look.add(c.position)); c.near = cam.near; c.far = cam.far; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld();
    for (const o of was) o.visible = false;
    const px = G.uViewport.value.x, py = G.uViewport.value.y; G.uViewport.value.set(w, h); cold.uMirrored.value = 1;
    renderer.setRenderTarget(this.target); renderer.render(scene as never, c); renderer.setRenderTarget(null);
    G.uViewport.value.set(px, py); cold.uMirrored.value = 0;
    for (const o of was) o.visible = true;
    const u = this.material.uniforms; u.tMirror.value = this.target.texture;
    (u.uMirror.value as Matrix4).set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  }
  tick(dt: number, active: boolean) { this.ready = active ? damp(this.ready, 1, 1.6, dt) : 0; this.material.uniforms.uReady.value = this.ready; }
}
const p = new Vector3(), look = new Vector3(), up = new Vector3(), m = new Matrix4(), q = new Quaternion(), s = new Vector3(), Y = new Vector3(0, 1, 0);

/** Clear ice: what is behind it bends, edges catch the light, and a glow comes up from the root. */
function clear(o: { color: string; see?: boolean; instanced?: boolean }) {
  const mat = new MeshPhysicalMaterial({ color: o.color, roughness: o.see ? .1 : .16, metalness: 0, flatShading: !o.see, envMapIntensity: .75, transparent: !!o.see, depthWrite: !o.see });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, G, cold);
    sh.vertexShader = `${o.instanced ? 'attribute vec4 aRoot;' : ''} varying vec3 vAt; varying float vUp, vWarm; uniform float uTime, uGrow, uKick; ${REACH}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.instanced ? `
      vec3 root = (modelMatrix*instanceMatrix*vec4(0., .5, 0., 1.)).xyz; float reach = feel(root, 1.7), hit = ring(root, 7., 1.3);
      float grow = clamp(uGrow*2.2 - aRoot.x*1.2, 0., 1.); grow = 1. - pow(1. - grow, 3.); grow *= 1. + .08*sin(grow*9.)*(1. - grow);
      vUp = position.y; vWarm = reach + hit*1.4 + .25*uKick;
      // They rise and part for the pointer, like breath.
      transformed.y = transformed.y*grow*(1. + .16*reach + .3*hit) - (1. - grow)*.4 + .02*sin(uTime*.7 + aRoot.y*30.);` : 'vUp = 0.; vWarm = feel((modelMatrix*vec4(0., 0., 0., 1.)).xyz, 1.6);'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 at = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n at = instanceMatrix*at;\n#endif\n vAt = (modelMatrix*at).xyz;`);
    sh.fragmentShader = `varying vec3 vAt; varying float vUp, vWarm; uniform sampler2D tIce; uniform float uTime; ${HAZE}\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 V = normalize(vViewPosition); float fr = pow(1. - abs(dot(normal, V)), 2.4);
      vec3 bent = inverseTransformDirection(refract(-V, normal, .74), viewMatrix);
      vec3 inside = vec3(.1);
#ifdef ENVMAP_TYPE_PMREM
      inside = textureLod(envMap, envMapRotation*bent, roughnessToMip(.16)).rgb;
#endif
      vec3 on = abs(inverseTransformDirection(normal, viewMatrix)); vec2 tuv = on.y > .6 ? vAt.xz : on.x > on.z ? vAt.zy : vAt.xy;
      vec4 t = texture2D(tIce, tuv*.23), t2 = texture2D(tIce, tuv*.62 + bent.xy*.12);
      vec3 heart = glowAt(vAt);
      ${o.see ? `
      float frost = smoothstep(.45, .95, t.b*.55 + t2.a*.5)*.5 + t.r*.55 + t2.g*.3;
      totalEmissiveRadiance += inside*vec3(.3,.34,.5)*.5 + vec3(.5,.6,1.)*(fr*.85 + frost*.16) + heart*(fr*.18) + vec3(.4,.8,1.)*vWarm*(.05 + fr*.5 + frost*.2);
      diffuseColor.a = clamp(.1 + fr*.95 + frost*.42, 0., .97);` : `
      float low = exp(-max(vUp, 0.)*2.6);
      diffuseColor.rgb *= .1 + .2*t.b;
      totalEmissiveRadiance += inside*mix(vec3(.16,.2,.36), heart, .3)*.7 + heart*(low*(.65 + .6*t2.a) + t.r*.3 + fr*.4) + vec3(.6,.72,1.)*(fr*.42 + t2.g*.16) + (heart + .25)*vWarm*(.14 + low*.6 + fr*.8 + t.r*.4);`}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      float gone = 1. - exp(-max(length(vViewPosition) - 15., 0.)*.024); ${o.see ? 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, gone*.7);' : 'gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, gone);'}`);
  };
  mat.customProgramCacheKey = () => `ice${o.see}${o.instanced}`;
  return mat;
}

/** A six-sided crystal, one unit tall, with an off-centre point. */
function crystal() {
  const r = generator(4), ring = (y: number, k: number, ox = 0, oz = 0) => Array.from({ length: 6 }, (_, i) => { const a = i / 6 * tau + .2, w = k * [1, .82, 1.08, .92, 1.1, .86][i]; return [Math.cos(a) * w + ox, y + (y > .5 ? (r() - .5) * .16 : 0), Math.sin(a) * w + oz]; });
  const rows = [ring(-.12, .2), ring(.68, .165)], tip = [.03, 1, -.02], pos: number[] = [];
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, [a, b] = rows; pos.push(...a[i], ...b[i], ...a[j], ...a[j], ...b[i], ...b[j], ...b[i], ...tip, ...b[j]); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); return g;
}

/** Stands of crystals. Each spot is x, z, spread, height, how many. */
export function crystals(spots: [number, number, number, number, number][], seed = 9) {
  const r = generator(seed), count = spots.reduce((n, x) => n + x[4], 0), geo = crystal(), root = new Float32Array(count * 4);
  const mesh = new InstancedMesh(geo, clear({ color: '#8d8ff0', instanced: true }), count); let i = 0;
  for (const [x, z, spread, tall, n] of spots) for (let k = 0; k < n; k++) {
    // The tallest stands in the middle, the rest lean away from it.
    const a = k * 2.4 + r(), d = k ? spread * Math.sqrt(k / n) * (.6 + .5 * r()) : 0, h = tall * (k ? (1 - .72 * d / spread) * (.45 + .5 * r()) : 1), lean = k ? .14 + .5 * d / spread : .06;
    q.setFromAxisAngle(p.set(Math.sin(a), 0, -Math.cos(a)).normalize(), lean).multiply(new Quaternion().setFromAxisAngle(Y, r() * tau));
    const w = h * (.62 + .5 * r()) * (k ? 1 : .85);
    mesh.setMatrixAt(i, m.compose(p.set(x + Math.cos(a) * d, 0, z + Math.sin(a) * d), q, s.set(w, h, w))); root.set([r(), r(), r(), r()], i * 4); i++;
  }
  geo.setAttribute('aRoot', new InstancedBufferAttribute(root, 4)); mesh.frustumCulled = false; mesh.raycast = () => {};
  return mesh;
}

/** A lump of ice: a rough block cut by a few flat faces, its corners worn round. */
function block(seed: number) {
  const r = generator(seed), cuts = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(d => new Vector4(d[0] + (r() - .5) * .34, d[1] + (r() - .5) * .3, d[2] + (r() - .5) * .34, .82 + r() * .2));
  for (let i = 0; i < 7; i++) { const a = r() * tau, y = r() * 1.6 - .8, w = Math.sqrt(1 - y * y); cuts.push(new Vector4(Math.cos(a) * w, y, Math.sin(a) * w, 1.02 + r() * .16)); }
  for (const c of cuts) { const k = 18 / c.w / Math.hypot(c.x, c.y, c.z); c.x *= k; c.y *= k; c.z *= k; }
  const geo = new IcosahedronGeometry(1, 14), at = geo.getAttribute('position') as BufferAttribute, nor = new Float32Array(at.count * 3), d = new Vector3(), f = (v: Vector3) => {
    // Soft-minimum over the cutting planes gives flat faces with rounded edges.
    let sum = 0; for (const c of cuts) sum += Math.exp(c.x * v.x + c.y * v.y + c.z * v.z); return 18 / Math.log(sum);
  };
  const t = new Vector3(), b = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), here = new Vector3(), pt = (o: Vector3, v: Vector3) => o.copy(v).multiplyScalar(f(v));
  // Corners that meet share one answer.
  const met = new Map<string, number>();
  for (let i = 0; i < at.count; i++) {
    d.fromBufferAttribute(at, i).normalize();
    const key = `${Math.round(d.x * 1e4)},${Math.round(d.y * 1e4)},${Math.round(d.z * 1e4)}`, twin = met.get(key);
    if (twin !== undefined) { at.copyAt(i, at, twin); for (let k = 0; k < 3; k++) nor[i * 3 + k] = nor[twin * 3 + k]; continue; }
    met.set(key, i); t.set(-d.z, .001, d.x).normalize(); b.crossVectors(d, t); pt(here, d);
    pt(e1, p.copy(d).addScaledVector(t, .01).normalize()).sub(here); pt(e2, p.copy(d).addScaledVector(b, .01).normalize()).sub(here); e1.cross(e2).normalize(); if (e1.dot(d) < 0) e1.negate();
    at.setXYZ(i, here.x, here.y, here.z); e1.toArray(nor, i * 3);
  }
  geo.setAttribute('normal', new BufferAttribute(nor, 3)); return geo;
}

type Bit = { p: Vector3; v: Vector3; q: Quaternion; w: Vector3; s: number };
const CHIPS = 34;

/** The lake as the blocks feel it: how the screen maps onto it, how far they may go, and what stands in the way. */
export const lake = { focal: 1, below: 5, half: 1, near: 3.6, far: -19, rocks: [] as { x: number; z: number; r: number; hit(speed: number): void }[] };

/** One of the project models, caught in a block of ice that shatters at a tap and freezes over again. It slides over the lake when pushed. */
export class Frozen extends Group {
  /** Where it rests, how fast it slides, and what is left of the hand's push. */
  home = new Vector3(); vx = { v: 0 }; vz = { v: 0 }; private pullX = 0; private pullZ = 0; private grip = 0; idle = 99; slid = false;
  get pace() { return Math.hypot(this.vx.v, this.vz.v); }
  /** How far its sides reach on the ice. */
  get wide() { return this.size * this.scale.x * .98; }
  shove(x: number, z: number) { this.vx.v += x; this.vz.v += z; this.idle = 0; this.speed += clamp(x * .5, -3, 3); }
  figure: Figure; ice: Mesh; hit: Touchable; private chips: InstancedMesh; private bits: Bit[] = [];
  /** Seconds since it broke. */
  since = 99; hover = 0; private goal = 0; private seed: number; private turn = 0; private speed = 0;
  constructor(public slug: string, label: string, model: string, public size: number, seed: number, on: { enter(): void; leave(): void; open(): void }, private still?: Model) {
    super();
    this.seed = seed; this.figure = new Figure(model, 1.12, { yaw: -.15, model: still }); this.hit = this.figure.hit; this.figure.scale.setScalar(size);
    this.ice = new Mesh(block(seed), clear({ color: '#a9b6ff', see: true })); this.ice.scale.setScalar(size); this.ice.renderOrder = 3; this.ice.raycast = () => {};
    this.chips = new InstancedMesh(crystal(), clear({ color: '#a9b6ff' }), CHIPS); this.chips.visible = false; this.chips.frustumCulled = false; this.chips.raycast = () => {};
    this.hit.scale.setScalar(1.75);
    this.add(this.figure, this.ice, this.chips);
    const figure = this.hit.userData.touch!, r = generator(seed + 3);
    this.hit.userData.touch = {
      label, ready: () => this.visible, enter: () => { this.goal = 1; on.enter(); }, leave: () => { this.goal = 0; on.leave(); },
      // The hand moves it over the ice: up the screen is away, and it keeps its place under the pointer.
      drag: (dx, dy) => {
        const d = 15 - this.position.z - this.pullZ, z = clamp(dy * d * d / (lake.below * lake.focal), -2.5, 2.5);
        this.pullZ += z; this.pullX += dx * d / lake.focal - this.position.x * z / d; this.grip = .12; this.idle = 0; this.slid = true;
      },
      tap: () => {
        if (this.still) { this.speed = 5; this.figure.since = 0; on.open(); return; } // this one isn't finished: it only shivers
        if (this.since < 2.4) return;
        this.since = 0; figure.tap!(new Vector3()); on.open();
        this.bits = Array.from({ length: CHIPS }, () => {
          const y = r() * 2 - 1, a = r() * tau, w = Math.sqrt(1 - y * y), d = new Vector3(Math.cos(a) * w, y, Math.sin(a) * w);
          return { p: d.clone().multiplyScalar(size * (.55 + .35 * r())), v: d.clone().multiplyScalar(2.2 + 3.6 * r()).add(new Vector3(0, 2.4, .8)), q: new Quaternion().setFromUnitVectors(Y, d), w: new Vector3(r() - .5, r() - .5, r() - .5).multiplyScalar(13), s: size * (.22 + .5 * r() ** 2) };
        });
      },
    };
  }
  /** Slide, slow down, bounce off the edges and the crystals, and drift home once left alone. */
  private slide(dt: number) {
    const at = this.position, px = this.pullX * (1 - Math.exp(-20 * dt)), pz = this.pullZ * (1 - Math.exp(-20 * dt));
    this.idle += dt; this.grip -= dt;
    if (this.grip > 0 && dt > 0) {
      this.pullX -= px; this.pullZ -= pz; at.x += px; at.z += pz;
      this.vx.v = damp(this.vx.v, clamp(px / dt, -13, 13), 16, dt); this.vz.v = damp(this.vz.v, clamp(pz / dt, -13, 13), 16, dt); this.speed = damp(this.speed, clamp(this.vx.v * .22, -2.4, 2.4), 6, dt);
    } else if (this.idle > 6) {
      this.pullX = this.pullZ = 0; at.x = spring(at.x, this.vx, this.home.x, 1.1, dt); at.z = spring(at.z, this.vz, this.home.z, 1.1, dt); return;
    } else {
      this.pullX = this.pullZ = 0; const k = Math.exp(-.85 * dt); this.vx.v *= k; this.vz.v *= k; at.x += this.vx.v * dt; at.z += this.vz.v * dt;
    }
    const edge = Math.max(.1, lake.half * (15 - at.z) / 15 - this.wide);
    if (Math.abs(at.x) > edge) { at.x = Math.sign(at.x) * edge; if (this.vx.v * at.x > 0) this.vx.v *= -.5; }
    if (at.z > lake.near || at.z < lake.far) { const over = at.z > lake.near; at.z = over ? lake.near : lake.far; if (over === this.vz.v > 0) this.vz.v *= -.5; }
    for (const o of lake.rocks) {
      const dx = at.x - o.x, dz = at.z - o.z, d = Math.hypot(dx, dz) || .01, gap = o.r + this.wide - d; if (gap <= 0) continue;
      const nx = dx / d, nz = dz / d, into = this.vx.v * nx + this.vz.v * nz; at.x += nx * gap; at.z += nz * gap;
      if (into < 0) { this.vx.v -= 1.5 * into * nx; this.vz.v -= 1.5 * into * nz; this.speed += clamp(-into * .5, -3, 3); if (into < -.6) o.hit(-into); }
    }
  }
  /** Two blocks that touch push each other away. Returns how hard they met. */
  meet(o: Frozen) {
    if (this.idle > 6 && o.idle > 6) return 0;
    const dx = o.position.x - this.position.x, dz = o.position.z - this.position.z, d = Math.hypot(dx, dz) || .01, gap = this.wide + o.wide - d; if (gap <= 0) return 0;
    const nx = dx / d, nz = dz / d, into = (this.vx.v - o.vx.v) * nx + (this.vz.v - o.vz.v) * nz;
    this.position.x -= nx * gap / 2; this.position.z -= nz * gap / 2; o.position.x += nx * gap / 2; o.position.z += nz * gap / 2;
    if (into <= 0) return 0;
    const j = into * .92; this.vx.v -= j * nx; this.vz.v -= j * nz; o.shove(j * nx, j * nz); this.idle = Math.min(this.idle, 1); return into;
  }
  tick(t: number, dt: number, floor: number) {
    this.slide(dt); this.since += dt; this.hover = damp(this.hover, this.goal, 7, dt); this.figure.tick(t, dt);
    this.speed = damp(this.speed, 0, 1.4, dt); this.turn += (this.speed + .1) * dt;
    this.position.y = this.size * 1.12 + .12 * Math.sin(t * .6 + this.seed) + .16 * this.hover;
    this.rotation.set(.06 * Math.sin(t * .4 + this.seed), .3 * Math.sin(this.turn) + this.speed * .12, .07 * Math.sin(t * .33 + this.seed * 2) - clamp(this.vx.v * .018, -.16, .16));
    // Whole, gone, then freezing over again from nothing.
    const back = Math.min(1, Math.max(0, (this.since - 3.2) / 1.6)), k = this.since < 3.2 ? 0 : 1 - (1 - back) ** 3;
    this.ice.visible = k > .02; this.ice.scale.setScalar(this.size * (.72 + .28 * k + .03 * this.hover)); this.ice.rotation.y = this.seed;
    this.chips.visible = this.since < 3; if (!this.chips.visible) return;
    const low = (floor - this.position.y) + .05;
    this.bits.forEach((c, i) => {
      c.v.y -= 9 * dt; c.p.addScaledVector(c.v, dt);
      if (c.p.y < low) { c.p.y = low; c.v.y *= -.36; c.v.x *= .82; c.v.z *= .82; c.w.multiplyScalar(.7); }
      q.setFromAxisAngle(s.copy(c.w).normalize(), c.w.length() * dt); c.q.premultiply(q);
      this.chips.setMatrixAt(i, m.compose(c.p, c.q, s.setScalar(c.s * Math.min(1, (3 - this.since) * 1.4))));
    });
    this.chips.instanceMatrix.needsUpdate = true;
  }
}

/** Fine snow, falling through a box that never empties. */
export function snow(count: number, size: [number, number, number], at: [number, number, number]) {
  const r = generator(77), pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([r(), r(), r()], i * 3); seed[i] = r(); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aSeed', new BufferAttribute(seed, 1));
  const points = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending, uniforms: { ...G, uBox: { value: new Vector3(...size) } },
    vertexShader: /* glsl */`attribute float aSeed; uniform float uTime; uniform vec3 uBox; uniform vec2 uViewport; varying float vA; ${REACH}
      void main(){
        vec3 q = position; q.y = fract(q.y - uTime*(.018 + .03*aSeed)); q.x = fract(q.x + uTime*.006*(1. + aSeed) + .012*sin(uTime*.5 + aSeed*40.));
        vec4 w = modelMatrix*vec4((q - .5)*uBox, 1.); w.xyz += part(w.xyz, 1.4, 1.2); vec4 v = viewMatrix*w; gl_Position = projectionMatrix*v;
        float px = (.018 + .034*aSeed*aSeed)*projectionMatrix[1][1]*uViewport.y/max(.1, -v.z); gl_PointSize = clamp(px, 1.4, 16.);
        vA = min(1., px/1.4)*smoothstep(0., .12, q.y)*smoothstep(1., .88, q.y)*smoothstep(1., 4., -v.z)*(.35 + .6*aSeed);
      }`,
    fragmentShader: 'varying float vA; void main(){ float r = length(gl_PointCoord*2. - 1.); if (r > 1.) discard; gl_FragColor = vec4(.78, .82, 1., vA*smoothstep(1., .25, r)); }',
  }));
  points.position.set(...at); points.frustumCulled = false; return points;
}
