import {
  AdditiveBlending, BoxGeometry, BufferAttribute, CanvasTexture, Color, CurvePath, DynamicDrawUsage, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TextureLoader, TubeGeometry, Vector3, CatmullRomCurve3, SRGBColorSpace,
} from 'three';
import { font } from './word';
import { G, damp, generator } from '../engine/shared';
import type { Touchable } from '../engine/world';


/** The extruded name from the hero, in its dark-theme colours. Unit: cap height is about .7. */
export class Name extends Group {
  letters: { mesh: Mesh; y: number; v: number; h: number; goal: number }[] = [];
  width = 0;
  touch: Touchable[] = [];
  static async make(onTap: (i: number) => void) {
    const f = font, name = new Name();
    const bases = ['#fffaf1', '#eee6ff', '#cfb8ff', '#bb95ff', '#a4afff', '#68f4dd'];
    let x = 0;
    Array.from('Manish').forEach((ch, i) => {
      const geo = new ExtrudeGeometry(f.generateShapes(ch, 1), { depth: .16, curveSegments: 14, bevelEnabled: true, bevelThickness: .022, bevelSize: .014, bevelSegments: 4 });
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      // Shade the face from white down to the letter's own colour.
      const p = geo.getAttribute('position'), tint = new Float32Array(p.count * 3), base = new Color(bases[i]), low = base.clone().lerp(new Color('#6b4fd7'), .24), c = new Color();
      for (let k = 0; k < p.count; k++) {
        const t = (p.getY(k) / .74) * .8 + (1 - (p.getX(k) - box.min.x) / (box.max.x - box.min.x)) * .2;
        c.copy(low).lerp(base, Math.min(1, Math.max(0, t * 2))).lerp(new Color('#ffffff'), Math.min(1, Math.max(0, t * 2 - 1))).toArray(tint, k * 3);
      }
      geo.setAttribute('color', new BufferAttribute(tint, 3));
      const face = new MeshPhysicalMaterial({ vertexColors: true, roughness: .45, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .42, emissive: base, emissiveIntensity: .2 });
      const side = new MeshStandardMaterial({ color: base.clone().lerp(new Color('#3a16a0'), .8), roughness: .5, envMapIntensity: .5 });
      const mesh = new Mesh(geo, [face, side]);
      mesh.position.x = x - box.min.x;
      x += box.max.x - box.min.x + .035;
      const letter = { mesh, y: 0, v: 0, h: 0, goal: 0 };
      mesh.userData.touch = { enter: () => { letter.goal = 1; letter.v += 1.4; }, leave: () => { letter.goal = 0; }, tap: () => { letter.v += 3; onTap(i); } };
      // The holes in the letters count as letter too.
      const pad = new Mesh(new BoxGeometry(box.max.x - box.min.x, box.max.y - box.min.y, .1), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); box.getCenter(pad.position); pad.renderOrder = -1; mesh.add(pad);
      name.letters.push(letter); name.touch.push(mesh as unknown as Touchable); name.add(mesh);
    });
    name.width = x;
    const swash = new Mesh(stroke('M7 29 Q139 3 330 8 C496 12 490 18 400 20 Q264 23 187 37 Q385 13 521 29', x * .96 / 530, .017), ink(['#9271fd', '#a58bff', '#19bfae'], x));
    swash.position.set(.02, -.13, .1); name.add(swash);
    const hello = new Group();
    const paths = [
      'M3 22C-1 12 22 2 20 13L9 48', 'M5 35Q18 29 40 26', 'M43 7C37 18 24 56 37 46L46 36',
      'M45 37C60 33 58 23 51 26C43 29 39 49 52 44C66 39 81 4 73 7C66 9 52 54 68 42C80 33 94 2 86 6C79 9 67 54 82 40L89 32',
      'M99 27C94 21 83 40 91 42C101 45 106 21 99 27C95 31 101 36 110 29', 'M110 40Q110 44 103 51', 'M127 15Q137 11 152 10', 'M143 12L131 41', 'M121 44Q130 40 143 40', 'M159 9L154 18',
      'M151 41L157 25L152 38C163 19 169 20 163 37C175 18 179 21 175 32S178 40 187 30',
    ];
    const hs = .0062;
    paths.forEach((d, i) => { const m = new Mesh(stroke(d, hs, .0135), ink(['#fffaff', '#f1eaff', '#f1eaff'], 1)); m.userData.delay = i * .11; hello.add(m); });
    ['M185 16L188 7', 'M192 21L202 13', 'M196 29L206 28'].forEach((d, i) => { const m = new Mesh(stroke(d, hs, .009), ink(['#56e7c7', '#56e7c7', '#56e7c7'], 1)); m.userData.delay = 1.5 + i * .08; hello.add(m); });
    hello.position.set(.02, 1.5, .1); hello.rotation.z = .07;
    name.hello = hello; name.swash = swash; name.add(hello);
    return name;
  }
  hello!: Group; swash!: Mesh;
  /** The letters jump one after another, and the line under them is drawn again. */
  wave() { this.letters.forEach((l, i) => setTimeout(() => { l.v += 7; }, i * 70)); this.again = -1; }
  private again = 9;
  born = -1;
  tick(time: number, dt: number) {
    if (this.born < 0) this.born = time;
    const age = (time - this.born) * 1.45;
    this.letters.forEach((l, i) => {
      const drop = age - .35 - i * .085;
      l.v += (-l.y * 90 - l.v * 8) * dt; l.y += l.v * dt; l.h = damp(l.h, l.goal, 9, dt);
      const fall = drop < 0 ? 3 : drop < .34 ? 3 * (1 - (drop / .34) ** 2) : .35 * Math.abs(Math.sin((drop - .34) * 9)) * Math.exp(-(drop - .34) * 6);
      l.mesh.visible = drop > 0;
      l.mesh.position.y = l.y * .5 + fall + .035 * l.h;
      l.mesh.rotation.set(.12 * l.h + .015 * Math.sin(time * .8 + i), -.24 * l.h + .03 * Math.sin(time * .6 + i * .5), 0);
    });
    const draw = (m: Mesh, t: number) => { const n = m.geometry.index!.count; m.geometry.setDrawRange(0, Math.floor(n * Math.min(1, Math.max(0, t)) / 60) * 60); };
    if (this.again < 1) this.again = Math.min(1, this.again < 0 ? 0 : this.again + dt / .9);
    draw(this.swash, Math.min((age - 1.15) / .7, this.again < 0 ? 0 : this.again));
    this.hello.children.forEach(m => draw(m as Mesh, (age - (m.userData.delay as number) * .6) / .35));
  }
}

function ink(colors: string[], width: number) {
  return new ShaderMaterial({
    uniforms: { uC: { value: colors.map(c => new Color(c)) }, uW: { value: width } },
    vertexShader: 'varying float vX; varying vec3 vN; uniform float uW; void main(){ vX = position.x/uW; vN = normalMatrix*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vX; varying vec3 vN; uniform vec3 uC[3]; void main(){ vec3 c = vX < .48 ? mix(uC[0],uC[1],clamp(vX/.48,0.,1.)) : mix(uC[1],uC[2],clamp((vX-.48)/.52,0.,1.)); gl_FragColor = vec4(c*(.62 + .35*max(normalize(vN).y,0.) + .1), 1.); }',
  });
}
/** Turn an SVG path into a tube. */
function stroke(d: string, scale: number, radius: number) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', d);
  const total = path.getTotalLength(), n = Math.max(6, Math.round(total / 5));
  const pts = Array.from({ length: n + 1 }, (_, i) => { const p = path.getPointAtLength(total * i / n); return new Vector3(p.x * scale, -p.y * scale, .02 * Math.sin(i * .5)); });
  return new TubeGeometry(new CatmullRomCurve3(pts), Math.round(n * 2.6), radius, 10);
}

/** The pop-art portrait as a relief of coloured beads. They part around the pointer, follow a stroke, and scatter from a tap before finding their way home. */
export function relief(url: string, size: number, side: number) {
  const max = side * side, geo = new SphereGeometry(.5, 7, 5), off = new InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage);
  geo.setAttribute('aOff', off);
  const mat = new MeshPhysicalMaterial({ roughness: .4, clearcoat: .8, envMapIntensity: .7 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = 'attribute vec3 aOff; uniform float uTime;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); vec3 home = instanceMatrix[3].xyz;
      mvPosition.xyz += aOff; mvPosition.z += sin(home.x*1.6 - uTime*1.4)*cos(home.y*1.3 + uTime)*.035;
      mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
  };
  const mesh = new InstancedMesh(geo, mat, max), home = new Float32Array(max * 2), loose = new Float32Array(max), vel = new Float32Array(max * 3), o = off.array as Float32Array;
  mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.setColorAt(0, new Color());
  new TextureLoader().load(url, t => {
    const cv = document.createElement('canvas'); cv.width = cv.height = side;
    const ctx = cv.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(t.image as HTMLImageElement, 0, 0, side, side);
    const px = ctx.getImageData(0, 0, side, side).data, m = new Matrix4(), c = new Color(), r = generator(3);
    let n = 0;
    for (let i = 0; i < max; i++) {
      const dx = i % side / (side - 1) - .5, dy = .5 - Math.floor(i / side) / (side - 1), out = Math.hypot(dx, dy); if (out > .5) continue;
      const R = px[i * 4], Gn = px[i * 4 + 1], B = px[i * 4 + 2], lum = (R * .3 + Gn * .59 + B * .11) / 255, d = size / side * (.86 + .3 * lum) * (1 - Math.max(0, out - .44) * 9);
      mesh.setMatrixAt(n, m.makeScale(d, d, d).setPosition(dx * size, dy * size, lum * size * .06 - out * out * size * .22));
      mesh.setColorAt(n, c.setRGB(R / 255, Gn / 255, B / 255, SRGBColorSpace)); home.set([dx * size, dy * size], n * 2); loose[n++] = .6 + .8 * r();
    }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  });
  let on = 0, goal = 0, px = 0, py = 0, vx = 0, vy = 0, fresh = true, awake = 0, burst: { x: number; y: number; t: number } | null = null;
  return {
    mesh, get moved() { let most = 0; for (let i = 0; i < mesh.count * 3; i++) most = Math.max(most, Math.abs(o[i])); return most; },
    /** The pointer, in the portrait's own plane. */
    point(x: number, y: number) { if (fresh) { px = x; py = y; fresh = false; } vx += (x - px) * 5; vy += (y - py) * 5; px = x; py = y; goal = 1; awake = 4; },
    leave() { goal = 0; fresh = true; },
    scatter(x: number, y: number) { burst = { x, y, t: 0 }; awake = 5; },
    tick(dt: number) {
      if (awake <= 0 || !mesh.count) return;
      if (!goal) awake -= dt;
      on = damp(on, goal, 9, dt); vx *= Math.exp(-9 * dt); vy *= Math.exp(-9 * dt);
      const step = Math.min(dt, 1 / 30), drag = Math.exp(-5.2 * step), reach = .4, n = mesh.count;
      const front = burst ? burst.t * 7 : 0, last = front - step * 7; if (burst) { burst.t += step; if (burst.t > 1) burst = null; }
      for (let i = 0; i < n; i++) {
        const k = i * 3, x = home[i * 2] + o[k], y = home[i * 2 + 1] + o[k + 1], w = loose[i];
        let ax = -46 * o[k], ay = -46 * o[k + 1], az = -46 * o[k + 2];
        const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
        if (on > .01 && d2 < reach * reach * 4) {
          const f = Math.exp(-d2 / (reach * reach) * 1.6) * on * w, d = Math.sqrt(d2) + .05;
          ax += f * (dx / d * 20 + vx * 26); ay += f * (dy / d * 20 + vy * 26); az += f * 30;
        }
        if (burst) { // a front that rolls outward and throws each bead as it passes
          const bx = home[i * 2] - burst.x, by = home[i * 2 + 1] - burst.y, d = Math.sqrt(bx * bx + by * by) + .02;
          if (d > last && d <= front) { const p = 5 * w * Math.exp(-d * .5); vel[k] += bx / d * p; vel[k + 1] += by / d * p; vel[k + 2] += p * 1.1; }
        }
        vel[k] = (vel[k] + ax * step) * drag; vel[k + 1] = (vel[k + 1] + ay * step) * drag; vel[k + 2] = (vel[k + 2] + az * step) * drag;
        o[k] += vel[k] * step; o[k + 1] += vel[k + 1] * step; o[k + 2] += vel[k + 2] * step;
      }
      if (awake <= 0) { o.fill(0); vel.fill(0); }
      off.needsUpdate = true;
    },
  };
}

/** Text that always faces the reader. */
export function label(text: string, size: number, color = '#dcd8ea', weight = 600) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d')!, px = 64;
  const face = `${weight} ${px}px "Google Sans Variable", sans-serif`;
  const s = new Sprite(new SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })), m = s.material;
  const draw = () => {
    ctx.font = face; const w = Math.ceil(ctx.measureText(text).width) + 24;
    cv.width = w; cv.height = 92; ctx.font = face; ctx.fillStyle = color; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(14, 8, 40, .6)'; ctx.shadowBlur = 11; ctx.fillText(text, 12, 48); // readable over a bright sky too
    m.map?.dispose(); const map = m.map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.minFilter = LinearFilter; map.generateMipmaps = false;
    s.scale.set(size * w / 92, size, 1);
  };
  draw();
  // On a slow connection the typeface can arrive after the word was drawn.
  if (!document.fonts.check(face)) void document.fonts.load(face).then(draw, () => {});
  return s;
}

export function halo(color: string, size: number, power = 1) {
  return new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uA: { value: new Color(color) }, uP: { value: power } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv*2.-1.; vec4 v = modelViewMatrix*vec4(0.,0.,0.,1.); v.xy += position.xy; gl_Position = projectionMatrix*v; }',
    fragmentShader: 'varying vec2 vP; uniform vec3 uA; uniform float uP; void main(){ float r = length(vP); gl_FragColor = vec4(uA*uP*exp(-r*r*5.)*smoothstep(1.,.6,r), 1.); }',
  }));
}
export { CurvePath };
