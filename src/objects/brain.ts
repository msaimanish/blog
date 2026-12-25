import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, LineBasicMaterial, LineLoop, LineSegments,
  Matrix4, Mesh, MeshStandardMaterial, Points, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { G, clamp, damp, generator, tau } from '../engine/shared';

const { cos, max, sin, sqrt, tanh } = Math;
type P = { x: number; y: number; z: number; light: number };

// The Market Cortex from the site's hero, sampled more densely. y points down here.
function cortex(x: number, y: number, z: number): P {
  const u = x + .09 * sin(8 * y + 3 * z) + .05 * sin(11 * z - 4 * x);
  const v = y + .11 * cos(7 * x - z) + .04 * sin(12 * z + 4 * y);
  const w = z + .08 * sin(6 * y + 4 * x);
  const fold = sin(11 * u + 4 * w) + sin(12 * v - 3 * u) + .85 * cos(11 * w + 2 * v);
  const ridge = 1 - Math.exp(-3.5 * fold * fold);
  const cleft = Math.exp(-160 * z * z);
  const fissure = Math.exp(-115 * (y - .27 + .32 * x + .055 * sin(8 * x)) ** 2) * max(0, 1 - 2 * x * x);
  const radius = .93 + .08 * ridge - .14 * cleft - .1 * fissure;
  const lower = max(0, y);
  return {
    x: 1.13 * x * radius + .06 * y,
    y: .81 * y * radius + .06 * x - .17 * lower * (1 + x) - .15 - .16 * Math.exp(-22 * (x + .53) ** 2) * lower,
    z: .85 * z * radius,
    light: (.09 + .91 * ridge) * (1 - .88 * cleft) * (1 - .82 * fissure),
  };
}

// The shock: a rose ring that rolls out from the point of impact, as seen from the front, and dies away in 2.6 seconds.
const LASTS = 2.6, SHOCK = /* glsl */`
uniform float uShock; uniform vec3 uFrom;
float shock(vec3 p){
  float age = uTime - uShock; if (age < 0. || age > ${LASTS.toFixed(1)}) return 0.;
  vec2 a = (modelViewMatrix*vec4(p, 1.)).xy, b = (modelViewMatrix*vec4(uFrom, 1.)).xy;
  return max(0., 1. - abs(distance(a, b)/length(modelMatrix[0].xyz) - age*1.86)/.41)*(1. - age/${LASTS.toFixed(1)});
}`;
const ROSE = 'vec3(1., .165, .323)';

export class Brain extends Group {
  nodes: P[] = [];
  market: ReturnType<typeof makeMarket>;
  candles: InstancedMesh;
  material: ShaderMaterial;
  private lines: ShaderMaterial;
  private phase = 0;
  private shown: { open: number; close: number; wick: number }[];
  private wicks: InstancedMesh;
  core = new Group();
  ring = new Group();
  /** 1 at the moment of a shock, fading to 0. */
  energy = 0;
  private glow = { value: 0 }; private direction = 1;
  /** Turned by hand, on top of its own slow sway. */
  private turn = { yaw: 0, pitch: 0, spin: 0, held: 0 };

  constructor(count: number) {
    super();
    const random = generator(71), points: P[] = [];
    const shell = (n: number, shape: typeof cortex) => {
      for (let i = 0; i < n; i++) {
        const y = 2 * (i + .5) / n - 1, r = sqrt(1 - y * y), a = i * 2.399963 + .009 * random();
        points.push(shape(r * cos(a), y, r * sin(a)));
      }
    };
    shell(count, cortex);
    for (const p of points) {
      if (p.light < .65 || random() > .04) continue;
      if (this.nodes.every(q => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 > .034)) this.nodes.push(p);
    }
    shell(Math.floor(count * .13), (x, y, z) => ({ x: .51 + x * .425, y: .38 + .29 * y - x * .055, z: z * .52, light: .76 + .58 * sin(41 * y + 6 * x) }));
    for (let i = 0; i < count * .05; i++) {
      const t = random(), a = tau * random(), r = .16 - .086 * t;
      points.push({ x: .06 + .23 * t * t + r * cos(a), y: .32 + .56 * t, z: r * sin(a), light: (1.8 - .7 * t) * (.72 + .55 * sin(14 * a + 3 * t)) });
    }

    const pos = new Float32Array(points.length * 3), data = new Float32Array(points.length * 2);
    points.forEach((p, i) => { pos.set([p.x, -p.y, p.z], i * 3); data.set([p.light, random()], i * 2); });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aData', new BufferAttribute(data, 2));
    const shared = { ...G, uShock: { value: -10 }, uFrom: { value: new Vector3(0, 1, 0) }, uTouch: { value: new Vector3(0, 0, 9) }, uTouchOn: { value: 0 }, uForm: { value: 1 } };
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...shared, uSize: { value: Math.sqrt(26000 / count) * .0105 } },
      vertexShader: /* glsl */`
        attribute vec2 aData; varying vec3 vC; varying float vA;
        uniform float uTime, uSize, uBass, uKick, uHigh, uTouchOn, uForm; uniform vec3 uTouch; uniform vec2 uViewport; ${SHOCK}
        void main(){
          vec3 p = position; float light = aData.x, hit = shock(p);
          float wave = pow(.5 + .5*sin(p.x*4. - uTime*1.6 + p.y*2.), 10.);
          vec3 to = uTouch - p; float near = pow(max(0., 1. - dot(to, to)/.26), 2.)*uTouchOn;
          p *= 1. + .012*sin(uTime*.9) + .02*uKick*light + hit*.06; p += to*near*.3;
          // Arrive as a cloud that gathers into shape.
          vec3 far = normalize(p + .001)*(3. + 5.*aData.y) + vec3(sin(aData.y*90.), cos(aData.y*70.), sin(aData.y*50.))*1.6;
          p = mix(far, p, smoothstep(aData.y*.35, .65 + aData.y*.35, uForm));
          vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
          float k = smoothstep(-.95, 1.05, position.x + position.y*.25);
          vec3 c = mix(vec3(.42,.16,1.), vec3(.55,.42,1.), smoothstep(0., .5, k)); c = mix(c, vec3(.12,.86,.95), smoothstep(.42, .95, k));
          // Lit from the front left, with the far edge catching the light behind.
          vec3 n = normalize(normalMatrix*normalize(position*vec3(1.,1.2,1.15))); float key = max(dot(n, normalize(vec3(-.45,.62,.64))), 0.), edge = pow(1. - abs(n.z), 3.);
          float shine = light*light*(.44 + .16*uBass)*(.3 + 1.25*key) + .03 + .16*edge*light;
          c = mix(c, vec3(1.,.93,.98), .12*key*light);
          c = mix(c, ${ROSE}, smoothstep(.1, .3, hit));
          vC = c*shine*(1. + wave*.55 + uHigh*.4 + hit*2.2) + c*hit*(.1 + .5*light) + mix(c, vec3(1.), .55)*near*.5*(.2 + light);
          vA = 1.; gl_PointSize = clamp(uSize*(.8 + .5*light + hit*.4 + near*.3)*projectionMatrix[1][1]*uViewport.y*length(modelMatrix[0].xyz)/-v.z, 1., 26.);
        }`,
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vC*smoothstep(.5, .15, r), vA); }',
    });
    const cloud = new Points(g, this.material);
    cloud.renderOrder = 2; cloud.frustumCulled = false;

    // A dark body hides the far side and carries a violet-to-mint rim.
    const inner = new IcosahedronGeometry(1, 24), ip = inner.getAttribute('position');
    for (let i = 0; i < ip.count; i++) { const l = Math.hypot(ip.getX(i), ip.getY(i), ip.getZ(i)); const p = cortex(ip.getX(i) / l, -ip.getY(i) / l, ip.getZ(i) / l); ip.setXYZ(i, p.x * .968, -p.y * .968, p.z * .968); }
    inner.computeVertexNormals();
    const body = new Mesh(inner, new ShaderMaterial({
      uniforms: shared,
      vertexShader: 'varying vec3 vN, vV, vP; varying float vHit; uniform float uForm, uTime; ' + SHOCK + 'void main(){ vP = position; vHit = shock(position); vec4 v = modelViewMatrix*vec4(position*mix(.02,1.,smoothstep(.45,1.,uForm))*(1. + .012*sin(uTime*.9)), 1.); vN = normalMatrix*normal; vV = -v.xyz; gl_Position = projectionMatrix*v; }',
      fragmentShader: 'varying vec3 vN, vV, vP; varying float vHit; uniform float uKick, uForm; void main(){ float f = pow(1. - max(dot(normalize(vN), normalize(vV)), 0.), 2.6); vec3 c = mix(vec3(.4,.14,1.), vec3(.08,.8,.85), smoothstep(-.7,.8,vP.x)); gl_FragColor = vec4(vec3(.012,.008,.03) + (c*f*(.42 + .3*uKick) + ' + ROSE + '*vHit*(.1 + 1.3*f))*uForm, 1.); }',
    }));

    // Neurons and the signals that run between them.
    const np = new Float32Array(this.nodes.length * 3); this.nodes.forEach((p, i) => np.set([p.x * 1.012, -p.y * 1.012, p.z * 1.012], i * 3));
    const ng = new BufferGeometry(); ng.setAttribute('position', new BufferAttribute(np, 3));
    ng.setAttribute('aSeed', new BufferAttribute(new Float32Array(this.nodes.map(() => random())), 1));
    const lights = new Points(ng, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: shared,
      vertexShader: /* glsl */`attribute float aSeed; varying float vB; uniform float uTime, uNote, uForm; uniform vec2 uViewport; ${SHOCK}
        void main(){ vec4 v = modelViewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*v; float hit = shock(position);
          float on = step(.72, fract(aSeed*7. + floor(uTime*2.3)*.37))*uNote; vB = (.4 + .3*sin(uTime*2. + aSeed*40.) + on*1.4 + hit*3.2)*smoothstep(.8,1.,uForm);
          gl_PointSize = (.05 + .05*on + .075*hit)*projectionMatrix[1][1]*uViewport.y*length(modelMatrix[0].xyz)/-v.z; }`,
      fragmentShader: 'varying float vB; void main(){ float r = length(gl_PointCoord - .5)*2.; if (r > 1.) discard; gl_FragColor = vec4(vec3(.85,.88,1.)*(exp(-r*r*18.)*1.5 + exp(-r*r*4.)*.22)*vB, 1.); }',
    }));
    lights.renderOrder = 3;
    const lp: number[] = [], lt: number[] = [];
    this.nodes.forEach((a, i) => this.nodes.forEach((b, j) => {
      if (j <= i || (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 > .115) return;
      const s = random();
      for (let k = 0; k < 6; k++) for (const e of [k, k + 1]) {
        const t = e / 6, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t, r = Math.hypot(x, y, z);
        const n = cortex(x / r, y / r, z / r), lift = 1.02 + .045 * sin(t * Math.PI), nr = Math.hypot(n.x, n.y, n.z), want = max(nr, r);
        lp.push(x / r * want * lift, -y / r * want * lift, z / r * want * lift); lt.push(t, s);
      }
    }));
    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(lp), 3)); lg.setAttribute('aT', new BufferAttribute(new Float32Array(lt), 2));
    this.lines = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: shared,
      vertexShader: 'attribute vec2 aT; varying vec2 vT; varying float vHit; uniform float uTime; ' + SHOCK + 'void main(){ vT = aT; vHit = shock(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vT; varying float vHit; uniform float uTime, uNote, uForm; void main(){ float h = fract(uTime*(.25 + .3*vT.y) + vT.y*9.); float p = exp(-pow((vT.x - h*1.6 + .3)*7., 2.)); gl_FragColor = vec4(mix(vec3(.45,.35,1.), vec3(.4,1.,.9), vT.y)*(.1 + p*(.7 + uNote) + vHit*.7)*smoothstep(.85,1.,uForm), 1.); }',
    });
    const net = new LineSegments(lg, this.lines); net.renderOrder = 3;
    this.core.add(body, cloud, net, lights);
    this.core.rotation.set(.12, -.42, 0);

    // The price ring.
    this.market = makeMarket(this.nodes);
    this.shown = this.market.candles.map(c => ({ ...c }));
    const n = this.shown.length;
    const mat = () => new MeshStandardMaterial({ roughness: .35, metalness: .1, emissiveIntensity: .8 });
    this.candles = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .12), mat(), n);
    this.wicks = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, .1), mat(), n);
    for (const m of [this.candles, this.wicks]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.setColorAt(0, new Color());
      // Let each candle glow in its own colour.
      (m.material as MeshStandardMaterial).onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * (.62 + 1.1*uEnergy);').replace('void main() {', 'uniform float uEnergy; void main() {'); s.uniforms.uEnergy = this.glow; };
      this.ring.add(m);
    }
    // The line it trades around.
    const track = new LineLoop(new BufferGeometry().setFromPoints(Array.from({ length: 160 }, (_, i) => new Vector3(cos(i / 160 * tau) * 1.72, 0, sin(i / 160 * tau) * 1.72))), new LineBasicMaterial({ color: '#ac9aff', transparent: true, opacity: .28, depthWrite: false }));
    this.ring.add(track);
    this.ring.rotation.set(.16, 0, -.16);
    this.add(this.core, this.ring);
  }

  shock(from: Vector3, time: number) {
    this.material.uniforms.uFrom.value.copy(from);
    this.material.uniforms.uShock.value = time;
    this.market.advance((this.direction *= -1) * .5);
  }
  drag(dx: number, dy: number) {
    const t = this.turn; t.yaw += dx * .0075; t.pitch = clamp(t.pitch + dy * .0075, -1, 1); t.spin = clamp(dx * .45, -4, 4); t.held = .06;
  }

  /** `beat` is the music's push on the tape. */
  tick(time: number, dt: number, beat = 0) {
    const age = time - this.material.uniforms.uShock.value, t = this.turn;
    this.energy = this.glow.value = age < 0 ? 0 : Math.max(0, 1 - age / LASTS);
    t.held -= dt; if (t.held < 0) { t.yaw += t.spin * dt; t.spin *= Math.exp(-3 * dt); }
    this.core.rotation.set(.17 + t.pitch + .04 * sin(time * .46), -.42 + t.yaw + .28 * sin(time * .25), 0);
    // Prices stream past, and race after a shock.
    this.phase += dt * (1.98 + beat + 10 * this.energy);
    while (this.phase >= 1) { this.phase -= 1; this.market.advance(); this.shown.push(this.shown.shift()!); Object.assign(this.shown[this.shown.length - 1], this.market.candles[this.market.candles.length - 1]); }
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3(), c = new Color(), n = this.shown.length;
    for (let i = 0; i < n; i++) {
      const want = this.market.candles[i], k = this.shown[i];
      k.open = damp(k.open, want.open, 8, dt); k.close = damp(k.close, want.close, 8, dt); k.wick = want.wick;
      const a = -(i - this.phase) / n * tau + .7, r = 1.72 + .03 * sin(a * 3 + time * .4);
      const rise = k.close >= k.open, body = max(.022, Math.abs(k.close - k.open)), mid = (k.open + k.close) / 2; // a price of 1 stands 1.2 tall
      const ends = Math.min(1, (i - this.phase + 1) / 4, (n - i + this.phase) / 4);
      p.set(cos(a) * r, mid * 1.2 + this.direction * .37 * this.energy * sin(a * 5 - age * 9), sin(a) * r); q.setFromAxisAngle(up, -a);
      const pulse = 1 + G.uKick.value * .25 * sin(i * 1.7) ** 2;
      this.candles.setMatrixAt(i, m.compose(p, q, s.set(.042, body * 1.2 * pulse + .02, .042).multiplyScalar(max(.001, ends))));
      this.wicks.setMatrixAt(i, m.compose(p, q, s.set(.0075, body * 1.2 + k.wick * 2.2, .0075).multiplyScalar(max(.001, ends))));
      c.set(rise ? '#2fe0b4' : '#ff5f86'); this.candles.setColorAt(i, c); this.wicks.setColorAt(i, c);
    }
    for (const x of [this.candles, this.wicks]) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; }
  }
}

// A small recurrent network couples synthetic returns to the neurons.
export function makeMarket(nodes: { x: number; y: number; z: number }[]) {
  const random = generator(128);
  const neurons = nodes.map((p, i) => ({
    input: random() * 1.5 - .32,
    links: nodes.flatMap((q, j) => i === j || (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2 > .105 ? [] : [{ j, weight: (random() - .42) * .48 }]),
  }));
  let state = nodes.map(() => 0), price = 0;
  function tick(impulse = 0) {
    const open = price, signal = state.reduce((sum, a) => sum + a, 0) / state.length;
    const move = (random() - .5) * .23 + signal * .09 - open * .19 + impulse;
    price = .36 * tanh((open + move) / .36);
    state = neurons.map(({ input, links }, i) => tanh(.28 * state[i] + links.reduce((sum, { j, weight }) => sum + state[j] * weight, 0) + input * move * 6 + (random() - .5) * .75));
    return { open, close: price, wick: .016 + random() * .065 };
  }
  const candles = Array.from({ length: 112 }, () => tick());
  return { candles, advance(impulse = 0) { candles.shift(); candles.push(tick(impulse)); } };
}
