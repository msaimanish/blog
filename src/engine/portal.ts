import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, PlaneGeometry, Fog, Group, Matrix4, Mesh, PerspectiveCamera,
  Quaternion, RingGeometry, ShaderMaterial, Texture, TextureLoader, Vector3, WebGLRenderTarget, type WebGLRenderer,
} from 'three';
import { G, NOISE, tau } from './shared';
import { packed } from './post';
import type { World } from './world';
import { Word } from '../objects/word';
import { MAP, type Place } from '../worlds/map';
import { glimpse } from '../content/windows';

const pictures = new Map<string, Texture>();
/** The small picture of a place, loaded once and shared by every portal that leads there. */
function picture(name: string) {
  let t = pictures.get(name); const url = glimpse(name);
  if (!t && url) { t = new TextureLoader().load(url); pictures.set(name, t); }
  return t ?? null;
}

const q = new Quaternion(), qi = new Quaternion(), c = new Vector3(), s = new Vector3(), v = new Vector3();

/** Strands braided around a circle: the site's twisting band, closed into a loop. */
function braid(strands: number, sections: number) {
  const sides = 3, pos: number[] = [], index: number[] = [];
  for (let k = 0; k < strands; k++) for (let i = 0; i <= sections; i++) for (let j = 0; j < sides; j++) {
    pos.push(i / sections, k / strands, j / sides);
    if (i === sections) continue;
    const a = (k * (sections + 1) + i) * sides, n = (j + 1) % sides;
    index.push(a + j, a + n, a + sides + j, a + n, a + sides + n, a + sides + j);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  return g;
}
const frameGeometry = braid(16, 150);
const faceGeometry = new RingGeometry(0, 1, 96, 14);

/** Copy `cam` to the same place relative to `world`'s entry as it has to `portal`. */
export function throughPortal(portal: Portal, world: World, cam: PerspectiveCamera, out: PerspectiveCamera) {
  portal.matrixWorld.decompose(c, q, s);
  const ratio = world.entryRadius / (portal.radius * s.x);
  qi.copy(q).invert();
  const entry = world.entry;
  out.position.copy(cam.position).sub(c).applyQuaternion(qi).multiplyScalar(ratio).applyQuaternion(entry.quaternion).add(entry.position);
  out.quaternion.copy(entry.quaternion).multiply(qi).multiply(cam.quaternion);
  return ratio;
}

export class Portal extends Group {
  target: WebGLRenderTarget | null = null;
  face: Mesh<BufferGeometry, ShaderMaterial>;
  frame: Mesh<BufferGeometry, ShaderMaterial>;
  aura: Mesh<BufferGeometry, ShaderMaterial>;
  /** Its name, standing around the rim. */
  word: Word | null = null;
  hover = 0; hoverGoal = 0; open = 1; push = 0;
  /** Where to land on the far side. */
  at = 0;
  /** Stretches the flight through this portal. */
  pace = 1;
  /** Largest size of the view inside. It is drawn only as large as it appears. */
  detail = 512;
  private cam = new PerspectiveCamera();

  constructor(public to: string, public radius: number, color: string, second: string) {
    super(); this.glimpse = to;
    const shared = { ...G, uOpen: { value: 1 }, uHover: { value: 0 }, uPush: { value: 0 }, uA: { value: new Color(color) }, uB: { value: new Color(second) } };
    this.face = new Mesh(faceGeometry, new ShaderMaterial({
      side: DoubleSide,
      uniforms: { ...shared, tWorld: { value: null }, uCapture: { value: new Matrix4() }, uAnchor: { value: new Matrix4() }, uReady: { value: 0 }, tGlimpse: { value: null }, uGlimpse: { value: 0 } },
      vertexShader: /* glsl */`
        varying vec4 vClip; varying vec2 vP; uniform mat4 uCapture, uAnchor; uniform float uOpen, uTime, uHover;
        void main(){
          vP = position.xy;
          vec4 w = modelMatrix * vec4(position*uOpen, 1.);
          // The view stays fixed to the portal it was drawn for, so between two drawings it travels along instead of slipping behind.
          vClip = uCapture * uAnchor * vec4(position*uOpen, 1.);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        ${NOISE}
        varying vec4 vClip; varying vec2 vP;
        uniform sampler2D tWorld, tGlimpse; uniform float uTime, uHover, uReady, uGlimpse, uKick, uPush; uniform vec3 uA, uB;
        void main(){
          float r = length(vP), a = atan(vP.y, vP.x);
          float edge = smoothstep(.55, 1., r);
          // Refraction at the rim, plus a slow ripple when the portal is touched.
          vec2 dir = vP / max(r, .001);
          float n = snoise(vec3(vP*2.2, uTime*.35));
          float rip = sin(r*16. - uTime*5.) * uHover * .006 * r;
          vec2 uv = vClip.xy / vClip.w * .5 + .5;
          uv -= dir * (edge*edge*(.05 + .035*n) + rip);
          uv = clamp(uv, .002, .998);
          float ca = edge * .0025;
          vec3 seen = vec3(texture2D(tWorld, uv + dir*ca).r, texture2D(tWorld, uv).g, texture2D(tWorld, uv - dir*ca).b);
          vec3 idle = mix(uA, uB, .5 + .5*sin(a + r*3. - uTime)) * (.08 + .2*r);
          idle = mix(idle, pow(texture2D(tGlimpse, (vP - dir*edge*edge*(.1 + .07*n))*.485 + .5).rgb, vec3(2.2)), uGlimpse);
          vec3 color = mix(idle, seen, uReady);
          float rim = pow(r, 10.) * (.55 + .45*sin(a*3. + uTime*.8 + n*3.));
          // A curved highlight, as on a lens.
          float glint = smoothstep(.8, .87, r)*smoothstep(.945, .9, r)*(smoothstep(.62, .0, abs(a - 2.15)) + .45*smoothstep(.3, 0., abs(a + .95)));
          color += glint*(.16 + .2*uHover)*(1. - smoothstep(.5, 1., uPush));
          color += mix(uA, uB, .5 + .5*sin(a - uTime*.4)) * rim * (.7 + 1.1*uHover + 1.*uPush + .5*uKick);
          gl_FragColor = vec4(color, 1.);
        }`,
    }));
    this.frame = new Mesh(frameGeometry, new ShaderMaterial({
      uniforms: shared,
      vertexShader: /* glsl */`
        uniform float uTime, uOpen, uHover, uKick, uPush, uMid; varying float vU; varying float vK; varying float vDepth;
        vec3 at(float u, float k){
          float a = u*${tau.toFixed(5)};
          float ph = a*4. + k*${tau.toFixed(5)} + uTime*.5;
          float swell = .055 + .022*sin(a*3. - uTime*.7) + .03*uHover + .05*uPush + .02*uKick + .02*uMid*sin(a*9.+uTime*4.);
          float r = 1.035 + swell*cos(ph);
          return vec3(cos(a)*r, sin(a)*r, swell*1.5*sin(ph));
        }
        void main(){
          vU = position.x; vK = position.y;
          vec3 p = at(position.x, position.y), t = normalize(at(position.x+.002, position.y) - p);
          vec3 n = normalize(cross(t, vec3(0.,0.,1.))), b = cross(t, n);
          float j = position.z*${tau.toFixed(5)};
          p += (n*cos(j) + b*sin(j)) * .0042;
          vDepth = p.z;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p*uOpen, 1.);
        }`,
      fragmentShader: /* glsl */`
        varying float vU, vK, vDepth; uniform float uTime, uHover, uPush, uKick; uniform vec3 uA, uB;
        void main(){
          float m = .5 + .5*sin(vU*${tau.toFixed(5)} + uTime*.4);
          float run = pow(.5 + .5*sin(vU*${(tau * 2).toFixed(5)} - uTime*1.7 + vK*9.), 6.);
          vec3 c = mix(uA, uB, m) * (.75 + 2.2*vDepth) + mix(uA, vec3(1.), .6)*run*(.6 + uHover + uPush);
          gl_FragColor = vec4(c * (1. + .5*uHover + .35*uKick), 1.);
        }`,
    }));
    this.aura = new Mesh(new PlaneGeometry(4.4, 4.4), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: shared,
      vertexShader: 'varying vec2 vP; uniform float uOpen; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position*uOpen, 1.); }',
      fragmentShader: 'varying vec2 vP; uniform vec3 uA, uB; uniform float uHover, uKick, uPush, uTime; void main(){ float r = length(vP); if (r > 2.2 || r < .9) discard; float a = atan(vP.y, vP.x); gl_FragColor = vec4(mix(uA, uB, .5 + .5*sin(a - uTime*.4))*exp(-(r - 1.)*4.2)*smoothstep(2.2, 1.3, r)*(.1 + .2*uHover + .3*uPush + .12*uKick), 1.); }',
    }));
    this.aura.scale.setScalar(radius); this.aura.position.z = -.04; this.aura.raycast = () => {};
    this.frame.frustumCulled = false;
    this.face.frustumCulled = false;
    this.face.scale.setScalar(radius);
    this.frame.scale.setScalar(radius);
    this.add(this.aura, this.face, this.frame);
    if (to in MAP) { this.word = new Word(MAP[to as Place].title, shared.uA.value, shared.uB.value, shared.uHover, shared.uOpen); this.word.scale.setScalar(radius); this.word.visible = false; this.add(this.word); }
  }

  /** Which picture stands in until the view is ready. */
  glimpse: string; private fresh = 0; private taken = false; private grew = false;

  tick(dt: number) {
    this.hover += (this.hoverGoal - this.hover) * (1 - Math.exp(-7 * dt));
    const u = this.face.material.uniforms, f = this.frame.material.uniforms;
    u.uHover.value = f.uHover.value = this.hover;
    u.uOpen.value = f.uOpen.value = Math.max(.0001, this.open * (1 + .035 * this.hover));
    u.uPush.value = f.uPush.value = this.push;
    this.visible = this.open > .002; this.word?.tick(dt);
    if (!this.visible) return;
    const g = u.tGlimpse.value ??= picture(this.glimpse); if (g?.image && u.uGlimpse.value < 1) u.uGlimpse.value = Math.min(1, u.uGlimpse.value + dt * 5);
    // Whoever has been looking at the picture sees the real view come through the glass gradually.
    this.fresh += dt; if (this.taken && u.uReady.value < 1) u.uReady.value = Math.min(1, u.uReady.value + dt * 2.2);
  }

  /** Render the destination as seen through this portal. Returns false when it is off screen. */
  capture(renderer: WebGLRenderer, world: World, cam: PerspectiveCamera, full = false) {
    if (!this.visible) return false;
    this.updateWorldMatrix(true, false);
    // Project the rim, so the texture covers only the pixels the portal occupies.
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, behind = 0, near = Infinity;
    const R = this.radius * this.open * 1.03;
    for (let i = 0; i < 20; i++) {
      v.set(Math.cos(i / 20 * tau) * R, Math.sin(i / 20 * tau) * R, 0).applyMatrix4(this.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      near = Math.min(near, -v.z);
      if (v.z > -.05) { behind++; continue; }
      v.applyMatrix4(cam.projectionMatrix);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    if (behind === 20) return false;
    if (behind) { x0 = y0 = -1; x1 = y1 = 1; }
    x0 = Math.max(-1, x0); y0 = Math.max(-1, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
    if (x1 - x0 < .004 || y1 - y0 < .004) return false;

    const view = this.cam;
    const ratio = throughPortal(this, world, cam, view);
    view.near = Math.max(.05, near * ratio * .96);
    view.far = 420;
    view.fov = cam.fov; view.aspect = cam.aspect;
    view.updateProjectionMatrix();
    const sx = 2 / (x1 - x0), sy = 2 / (y1 - y0), tx = -(x1 + x0) / (x1 - x0), ty = -(y1 + y0) / (y1 - y0);
    const crop = new Matrix4().set(sx, 0, 0, tx, 0, sy, 0, ty, 0, 0, 1, 0, 0, 0, 0, 1);
    view.projectionMatrix.premultiply(crop);
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    view.updateMatrixWorld();

    const w = Math.ceil(G.uViewport.value.x * (x1 - x0) / 2), h = Math.ceil(G.uViewport.value.y * (y1 - y0) / 2);
    // Match the pixels it covers, in coarse steps that only ever grow, so sizes settle at once.
    const size = Math.max(this.grew && !full ? 0 : this.target?.height ?? 0, Math.min(this.detail, Math.max(128, Math.ceil(Math.max(w, h) * 1.05 / 64) * 64)));
    if (!this.target) this.target = new WebGLRenderTarget(size, size, { ...packed, samples: 4, resolveDepthBuffer: false });
    // While flying grow once, to most of the screen: a new size every few frames would stutter.
    const grown = this.grew = full && (this.target.width !== this.target.height || Math.max(w, h) > this.detail * .8);
    const tw = grown ? Math.ceil(G.uViewport.value.x * .66) : size, th = grown ? Math.ceil(G.uViewport.value.y * .66) : size;
    if (this.target.width !== tw || this.target.height !== th) this.target.setSize(tw, th);

    const px = G.uViewport.value.x, py = G.uViewport.value.y;
    G.uViewport.value.set(tw, th);
    const fog = world.scene.fog as Fog | null;
    // Measure haze from the portal's surface, so nothing shifts at the crossing.
    const away = view.position.distanceTo(world.entry.position);
    if (fog) { fog.near += away; fog.far += away; }
    // Nobody is pointing at anything over there yet.
    const on = G.uRayOn.value, tapped = G.uTapAt.value; G.uRayOn.value = 0; G.uTapAt.value = -99;
    renderer.setRenderTarget(this.target);
    renderer.render(world.scene, view);
    renderer.setRenderTarget(null);
    G.uRayOn.value = on; G.uTapAt.value = tapped;
    if (fog) { fog.near -= away; fog.far -= away; }
    G.uViewport.value.set(px, py);

    const u = this.face.material.uniforms;
    u.tWorld.value = this.target.texture;
    u.uCapture.value.copy(crop).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    this.face.updateWorldMatrix(false, false); u.uAnchor.value.copy(this.face.matrixWorld);
    if (!this.taken) { this.taken = true; if (this.fresh < .12) u.uReady.value = 1; }
    return true;
  }

  release() {
    this.target?.dispose();
    this.target = null;
    this.face.material.uniforms.uReady.value = 0; this.fresh = 0; this.taken = false;
    this.face.material.uniforms.tWorld.value = null;
  }
}
