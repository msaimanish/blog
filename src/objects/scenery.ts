import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh,
  Mesh, NormalBlending, PlaneGeometry, Points, ShaderMaterial, SphereGeometry, Vector3, type Camera,
} from 'three';
import { G, NOISE, REACH, generator, tau } from '../engine/shared';

/** Gradient sky with drifting cloud light. Follows whichever camera is drawing. */
export function sky(o: { top: string; mid: string; low: string; a: string; b: string; strength?: number; glow?: string; glowAt?: [number, number, number]; glowSize?: number; stars?: number; disc?: { size: number; color: string; power: number }; last?: boolean }) {
  const m = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: !!o.last,
    uniforms: {
      ...G, uTop: { value: new Color(o.top) }, uMidC: { value: new Color(o.mid) }, uLow: { value: new Color(o.low) },
      uA: { value: new Color(o.a) }, uB: { value: new Color(o.b) }, uS: { value: o.strength ?? .25 },
      uGlow: { value: new Color(o.glow ?? '#000') }, uAt: { value: new Vector3(...(o.glowAt ?? [0, 0, -1])).normalize() },
      uSize: { value: o.glowSize ?? 6 }, uStars: { value: o.stars ?? 0 },
      uDisc: { value: new Vector3(Math.cos(o.disc?.size ?? 0), Math.cos((o.disc?.size ?? 0) * 1.06), o.disc?.power ?? 0) }, uDiscC: { value: new Color(o.disc?.color ?? '#000') },
    },
    // Slow noise is worked out per vertex: it looks the same and costs a fraction of doing it per pixel.
    vertexShader: /* glsl */`${NOISE}
      varying vec3 vD; varying vec2 vN; uniform float uTime;
      void main(){
        vD = position; vec3 d = normalize(position);
        vN.x = fbm(d*1.7 + vec3(0., uTime*.012, uTime*.008)); vN.y = fbm(d*2.6 + 9. + vN.x);
        gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.);
        ${o.last ? 'gl_Position.z = gl_Position.w*.99999; // Painted last, and only where nothing stands in front of it.' : ''}
      }`,
    fragmentShader: /* glsl */`${NOISE}
      varying vec3 vD; varying vec2 vN; uniform vec3 uTop, uMidC, uLow, uA, uB, uGlow, uAt, uDisc, uDiscC; uniform float uTime, uS, uSize, uStars, uBass;
      void main(){
        vec3 d = normalize(vD);
        vec3 c = d.y > 0. ? mix(uMidC, uTop, pow(d.y, .65)) : mix(uMidC, uLow, pow(-d.y, .55));
        float n = vN.x, m = vN.y;
        c += uA * smoothstep(.0, .8, n) * uS * (1. + .25*uBass) + uB * smoothstep(.05, .75, m) * uS;
        float toSun = dot(d, uAt);
        c += uGlow * pow(max(toSun, 0.), uSize);
        // The sun or moon itself, with a tight glow, so the light in a scene has a source.
        if (uDisc.z > 0.) c += uDiscC * uDisc.z * (smoothstep(uDisc.y, uDisc.x, toSun) + .3*pow(max(toSun, 0.), 260.) + .1*pow(max(toSun, 0.), 40.));
        if (uStars > 0.) {
          vec3 g = d*90.; vec3 id = floor(g); float h = hash1(id.xy + id.z*17.);
          float s = smoothstep(.32, 0., length(fract(g) - .5)) * step(.985, h);
          c += s * uStars * (.6 + .4*sin(uTime*2. + h*900.));
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(100, 120, 64), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = o.last ? 10 : -10;
  return mesh;
}

/** The tricolour beads that drift over the original site. */
export function beads(count: number, size: [number, number, number], at: [number, number, number], colors = ['#a58bff', '#56c9a8', '#d99a74'], scale = 1) {
  const r = generator(count + 7), pos = new Float32Array(count * 3), data = new Float32Array(count * 3), tint = new Float32Array(count * 3);
  const c = new Color();
  for (let i = 0; i < count; i++) {
    pos.set([(r() - .5) * size[0], (r() - .5) * size[1], (r() - .5) * size[2]], i * 3);
    data.set([(.03 + .11 * r() ** 3) * scale, r() * tau, .3 + r()], i * 3);
    c.set(colors[Math.floor(r() * colors.length)]).toArray(tint, i * 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('aData', new BufferAttribute(data, 3));
  g.setAttribute('aTint', new BufferAttribute(tint, 3));
  const points = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...G },
    vertexShader: /* glsl */`
      attribute vec3 aData, aTint; varying vec3 vC; varying float vFade; uniform float uTime; uniform vec2 uViewport; ${REACH}
      void main(){
        vec3 p = position + vec3(sin(uTime*.12*aData.z + aData.y), cos(uTime*.1*aData.z + aData.y*2.), sin(uTime*.08 + aData.y*3.)) * .7;
        vec4 w = modelMatrix * vec4(p, 1.); w.xyz += part(w.xyz, 1.8, .8);
        vec4 v = viewMatrix * w;
        gl_Position = projectionMatrix * v;
        gl_PointSize = min(aData.x * projectionMatrix[1][1] * uViewport.y / max(.1, -v.z), 90.);
        vC = aTint; vFade = smoothstep(.6, 3.5, -v.z) * (1. - smoothstep(38., 62., -v.z));
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vFade;
      void main(){
        vec2 p = gl_PointCoord*2. - 1.; float r2 = dot(p, p); if (r2 > 1.) discard;
        vec3 n = vec3(p.x, -p.y, sqrt(1. - r2)); float l = max(dot(n, normalize(vec3(-.4,.7,.6))), 0.);
        vec3 c = vC * (.16 + .8*l) + pow(l, 26.)*.7;
        gl_FragColor = vec4(c, (1. - smoothstep(.8, 1., r2)) * vFade);
      }`,
  }));
  points.position.set(...at);
  return points;
}

/** The twisting band of strands under the site's hero, as geometry. */
export function wave(o: { width: number; height: number; strands?: number; colors?: string[]; thickness?: number; speed?: number; power?: number; edge?: number }) {
  const strands = o.strands ?? 30, sections = 220, pos: number[] = [], idx: number[] = [];
  for (let k = 0; k < strands; k++) for (let i = 0; i <= sections; i++) {
    for (const e of [-1, 1]) pos.push(i / sections, strands > 1 ? 2 * k / (strands - 1) - 1 : 0, e);
    if (i < sections) { const a = (k * (sections + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  const colors = (o.colors ?? ['#8ce9d7', '#9b86ff', '#fcacb0', '#b789ff', '#60e2df']).map(c => new Color(c));
  const mesh = new Mesh(g, new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false,
    uniforms: { ...G, uW: { value: o.width }, uH: { value: o.height }, uT: { value: o.thickness ?? .012 }, uC: { value: colors }, uSpeed: { value: o.speed ?? 1 }, uPower: { value: o.power ?? .6 }, uEdge: { value: o.edge ?? 1 } },
    vertexShader: /* glsl */`
      uniform float uTime, uW, uH, uT, uBass, uSpeed, uEdge; varying float vU, vT; varying float vA; ${REACH}
      vec3 at(float u, float t){
        float time = uTime*uSpeed, e = pow(2.*u - 1., 8.)*uEdge, ph = 8.*u + time*.52, bend = sin(time*.6);
        float lift = sin(ph)*.24 + cos(u*16. - time*.35)*.12 + uBass*.1*sin(u*22. - time*3.);
        float spread = (.42 + e*.55)*sin(ph + bend), twist = .26*cos(ph + bend);
        return vec3((u - .5)*uW, uH*(e*1.85 - lift + t*spread + (1. - t*t)*twist), uH*(t*.62*cos(ph + bend) + twist*.4));
      }
      void main(){
        vU = position.x; vT = position.y;
        // Strands bow away from the pointer, and a tap plucks them.
        vec4 a = modelMatrix * vec4(at(vU, vT), 1.), b = modelMatrix * vec4(at(vU + .004, vT), 1.);
        float r = max(uH*.55, distance(a.xyz, cameraPosition)*.055);
        a.xyz += part(a.xyz, r, r*.5); b.xyz += part(b.xyz, r, r*.5); a = viewMatrix*a; b = viewMatrix*b;
        vec2 d = normalize(b.xy - a.xy + 1e-5);
        // Never thinner than a pixel, or distant strands break up.
        a.xy += vec2(-d.y, d.x) * position.z * max(uT, -a.z*.0009);
        vA = .3 + .5*vT*vT;
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: /* glsl */`
      varying float vU, vT, vA; uniform vec3 uC[5]; uniform float uTime, uPower, uMid;
      void main(){
        float x = vU*4.; int i = int(floor(x)); vec3 c = i < 1 ? mix(uC[0],uC[1],fract(x)) : i < 2 ? mix(uC[1],uC[2],fract(x)) : i < 3 ? mix(uC[2],uC[3],fract(x)) : mix(uC[3],uC[4],clamp(x-3.,0.,1.));
        float run = pow(.5 + .5*sin(vU*18. - uTime*1.4 + vT*5.), 12.);
        gl_FragColor = vec4(c*(1. + run*(.8 + uMid)), vA*uPower*(1. + run*.6));
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Project cards sit on fanned contour lines; here they stand behind each object. */
export function contours(color: string, second: string, size: number) {
  const mesh = new Mesh(new PlaneGeometry(size, size, 32, 32), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { ...G, uA: { value: new Color(color) }, uB: { value: new Color(second) }, uOn: { value: 0 }, uHere: { value: 1 } },
    vertexShader: NOISE + 'varying vec2 vP; varying float vN; varying vec3 vW; uniform float uTime; void main(){ vP = uv*2. - 1.; vW = (modelMatrix*vec4(position, 1.)).xyz; vN = snoise(vec3(vP*1.15, uTime*.05)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      varying vec2 vP; varying float vN; varying vec3 vW; uniform vec3 uA, uB; uniform float uTime, uOn, uBass, uHere; ${REACH}
      void main(){
        float r = length(vP); if (r > uHere) discard;
        float near = feel(vW, 1.3), hit = ring(vW, 4.5, .7);
        float f = r*11. + 1.5*vN - uTime*.12 - uBass*.5 + near*.9 + hit*1.4;
        float w = fwidth(f), line = 1. - smoothstep(w*.6, w*1.7, abs(fract(f) - .5));
        float fade = smoothstep(1., .45, r) * smoothstep(.1, .42, r);
        float glow = exp(-r*r*5.) * .26;
        vec3 c = mix(uA, uB, smoothstep(-.7, .8, vP.x + vP.y*.4));
        // Rings open outward as the object arrives.
        float k = (line*fade*(.4 + .55*uOn + .5*near + 1.3*hit) + glow*(.5 + uOn))*uHere*smoothstep(uHere, uHere - .25*(2. - uHere), r);
        gl_FragColor = vec4(c*k, 1.);
      }`,
  }));
  return mesh as Mesh<PlaneGeometry, ShaderMaterial>;
}

/** Soft disc of light where an object floats above a surface. */
export function pool(color: string, radius: number) {
  const m = new Mesh(new PlaneGeometry(radius * 2, radius * 2), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { ...G, uA: { value: new Color(color) }, uOn: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv*2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`varying vec2 vP; uniform vec3 uA; uniform float uTime, uKick, uOn;
      void main(){ float r = length(vP); if (r > 1.) discard;
        float ring = 0.; for (int i = 0; i < 3; i++) { float p = fract(uTime*.16 + float(i)/3.); ring += smoothstep(.018, 0., abs(r - p)) * (1. - p); }
        float edge = smoothstep(.014, 0., abs(r - .52));
        gl_FragColor = vec4(uA*(exp(-r*r*7.)*(.5 + .25*uKick) + ring*.3 + edge*(.45 + .5*uOn)) * (1. - r), 1.); }`,
  }));
  m.rotation.x = -Math.PI / 2;
  return m as Mesh<PlaneGeometry, ShaderMaterial>;
}

/** Dark water, with a sheen that follows the view. */
export function water(color: string, tint: string, sun: { at: [number, number, number]; color: string }, size = 260) {
  const m = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { ...G, uA: { value: new Color(color) }, uB: { value: new Color(tint) }, uFog: { value: new Color(color) }, uSun: { value: new Vector3(...sun.at).normalize() }, uSunC: { value: new Color(sun.color) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`${NOISE}
      varying vec3 vW; uniform vec3 uA, uB, uSun, uSunC; uniform float uTime, uBass; ${REACH}
      void main(){
        vec3 e = cameraPosition - vW; float d = length(e); e /= d;
        vec2 p = vW.xz*.55;
        float n1 = snoise(vec3(p, uTime*.16)), n2 = snoise(vec3(p*2.3 + 4., uTime*.24));
        // Ripples run out from the pointer, and further from a tap.
        vec3 q = offRay(vW, uRayO, uRayD), o = offRay(vW, uTapO, uTapD); float near = feel(vW, 2.2), hit = ring(vW, 5., .9);
        vec2 rip = q.xz/max(length(q), .01)*sin(length(q)*7. - uTime*7.)*near*.05 + o.xz/max(length(o), .01)*sin(length(o)*6. - uTime*9.)*hit*.16;
        vec3 n = normalize(vec3((n1 + n2*.5)*.05 + rip.x, 1., (n2 - n1*.4)*.05 + rip.y));
        float fr = pow(1. - max(dot(e, n), 0.), 3.);
        float glint = pow(max(snoise(vec3(vW.x*.7, vW.z*.12, uTime*.1)), 0.), 3.) * fr;
        vec3 c = uA + uB*(fr*.5 + glint*(.55 + .4*uBass) + abs(rip.x + rip.y)*3. + hit*.1);
        // The light's path across the ripples.
        vec3 m = normalize(n + vec3(n2*.06, 0., n1*.05)); float spec = max(dot(reflect(-e, m), uSun), 0.);
        c += uSunC*(pow(spec, 420.)*1.6 + pow(spec, 46.)*.16);
        float a = mix(.76, .97, fr) * (1. - smoothstep(24., 88., d));
        gl_FragColor = vec4(c, a);
      }`,
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Ground drawn as rows of strands that hide what is behind them. */
export function strandland(o: { near: string; far: string; high: string; fill: string; fog: string; width?: number; depth?: number; tall?: number; valley?: number; row?: number }) {
  const W = o.width ?? 170, D = o.depth ?? 190;
  const geo = new PlaneGeometry(W, D, 190, 310);
  geo.rotateX(-Math.PI / 2);
  const m = new Mesh(geo, new ShaderMaterial({
    uniforms: {
      ...G, uN: { value: new Color(o.near) }, uF: { value: new Color(o.far) }, uTop: { value: new Color(o.high) }, uFill: { value: new Color(o.fill) },
      uFog: { value: new Color(o.fog) }, uTall: { value: o.tall ?? 9 }, uValley: { value: o.valley ?? 7 }, uRow: { value: o.row ?? 1.15 },
    },
    vertexShader: /* glsl */`${NOISE}
      varying vec3 vW; varying float vH, vD, vR; uniform float uTime, uTall, uValley, uBass; ${REACH}
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.);
        float side = smoothstep(uValley*.35, uValley*3.2, abs(w.x + 3.*sin(w.z*.045)));
        float n = fbm(vec3(w.x*.045, w.z*.045, uTime*.018)), r = 1. - abs(snoise(vec3(w.x*.07 + 3., w.z*.055, uTime*.02)));
        float h = side * uTall * (.35 + .55*n + .6*r*r) + .22*snoise(vec3(w.x*.3, w.z*.3, uTime*.12));
        h += side * uBass * 1.3 * max(0., snoise(vec3(w.x*.1, w.z*.1 + uTime*.35, 2.)));
        // The ground swells toward the pointer, and a tap sends a wave over the hills.
        vR = feel(w.xyz, 4.) + 1.4*ring(w.xyz, 13., 3.); h += vR*1.5;
        w.y += h; vH = h / uTall; vW = w.xyz;
        vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vW; varying float vH, vD, vR; uniform vec3 uN, uF, uTop, uFill, uFog; uniform float uTime, uRow, uMid;
      void main(){
        float f = vW.z*uRow, w = fwidth(f);
        float line = 1. - smoothstep(max(w*.7, .035), max(w*1.6, .075), abs(fract(f) - .5));
        line *= 1. - smoothstep(.35, .9, w);
        float k = smoothstep(4., 90., vD);
        vec3 c = mix(uN, uF, k); c = mix(c, uTop, smoothstep(.35, .95, vH));
        float run = pow(.5 + .5*sin(vW.x*.32 + floor(f)*1.7 - uTime*1.3), 14.);
        vec3 o = uFill + c*line*(.5 + .7*clamp(vH, 0., 1.) + run*(.8 + uMid) + vR*.9);
        o += c*smoothstep(.3, .9, w)*.13;
        gl_FragColor = vec4(mix(o, uFog, smoothstep(38., 118., vD)), 1.);
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

/** Loose sheets of ruled paper on a slow current. */
export function papers(count: number, o: { inner: number; outer: number; length: number; ink: string }) {
  const r = generator(31), geo = new PlaneGeometry(1.05, 1.4, 6, 8);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([r(), r(), r(), r()], i * 4);
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  const mesh = new InstancedMesh(geo, new ShaderMaterial({
    side: DoubleSide, transparent: true,
    uniforms: { ...G, uIn: { value: o.inner }, uOut: { value: o.outer }, uLen: { value: o.length }, uInk: { value: new Color(o.ink) } },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; uniform float uTime, uIn, uOut, uLen, uBass; varying vec2 vUv; varying vec3 vN; varying float vD, vS; ${REACH}
      mat3 rot(vec3 a, float t){ a = normalize(a); float s = sin(t), c = cos(t), o = 1. - c;
        return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
      void main(){
        vUv = uv; vS = aSeed.w; vec3 p = position;
        float b = .5 + .5*aSeed.y, wob = uTime*(.8 + aSeed.x) + aSeed.z*30.;
        p.z += b*.22*sin(position.x*2.4 + wob) + .13*sin(position.y*3. + wob*1.2);
        vec3 n = normalize(vec3(-b*.5*cos(position.x*2.4 + wob), -.35*cos(position.y*3. + wob*1.2), 1.));
        float ang = aSeed.x*${tau.toFixed(5)} + uTime*(.028 + .03*aSeed.y), rad = mix(uIn, uOut, sqrt(aSeed.z)) + uBass*.3;
        float z = -mod(aSeed.w*uLen + uTime*.35, uLen);
        // Sheets blow away from the pointer, tumbling as they go.
        vec3 at = vec3(cos(ang)*rad, sin(ang)*rad*.72 + .8*sin(uTime*.3 + aSeed.y*9.), z), gust = part(at, 2.6, 2.);
        mat3 R = rot(aSeed.xyz - .45, uTime*(.12 + .22*aSeed.w) + aSeed.y*40. + length(gust)*1.1);
        p = R*p*(.7 + .8*aSeed.z); n = R*n; p += at + gust;
        vec4 v = modelViewMatrix * vec4(p, 1.); vN = normalMatrix*n; vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN; varying float vD, vS; uniform vec3 uInk;
      void main(){
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        float l = .5 + .5*dot(n, normalize(vec3(-.3,.8,.5)));
        vec3 c = mix(vec3(.62,.55,.82), vec3(1.,.985,.95), smoothstep(.05,.95,l));
        float y = vUv.y*15., w = fwidth(y), ln = 1. - smoothstep(w*.5 + .05, w*1.4 + .07, abs(fract(y) - .5));
        float words = step(.16, vUv.x)*step(vUv.x, .55 + .35*fract(sin(floor(y)*12.9 + vS*78.)*43758.5))*step(1.5, y)*step(y, 13.);
        c = mix(c, uInk, ln*words*.5*(1. - smoothstep(16., 38., vD)));
        c = mix(c, vec3(1.,.45,.6), (1. - smoothstep(.0, .012, abs(vUv.x - .12)))*.35);
        gl_FragColor = vec4(c, smoothstep(1.2, 3.2, vD)*(1. - smoothstep(20., 42., vD)));
      }`,
  }), count);
  mesh.frustumCulled = false;
  return mesh;
}

/** Volumetric-looking clouds from a handful of soft sprites. */
export function clouds(count: number, spread: [number, number, number], light: string, shade: string, seed = 5) {
  const r = generator(seed), geo = new PlaneGeometry(1, 1, 26, 18), at = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const side = r() < .5 ? -1 : 1;
    at.set([side * (3 + r() * spread[0]), (r() - .5) * spread[1], -r() * spread[2], 7 + r() * 13], i * 4);
  }
  geo.setAttribute('aAt', new InstancedBufferAttribute(at, 4));
  const m = new InstancedMesh(geo, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: NormalBlending,
    uniforms: { ...G, uL: { value: new Color(light) }, uS: { value: new Color(shade) }, uLen: { value: spread[2] } },
    vertexShader: /* glsl */`${NOISE}
      attribute vec4 aAt; varying vec2 vP; varying float vN, vF; uniform float uTime, uLen; ${REACH}
      void main(){ vP = uv*2. - 1.; vN = fbm(vec3(vP*1.5, aAt.x*3.1 + aAt.y + uTime*.025)); vec3 c = aAt.xyz; c.z = -mod(-c.z - uTime*.9, uLen); vec4 w = modelMatrix*vec4(c, 1.); w.xyz += part(w.xyz, 6., 3.2);
        vec4 v = viewMatrix*w; v.xy += position.xy*aAt.w*vec2(1.5, .85);
        vF = smoothstep(1., 12., -v.z)*(1. - smoothstep(uLen*.7, uLen, -c.z)); gl_Position = projectionMatrix*v; }`,
    fragmentShader: /* glsl */`
      varying vec2 vP; varying float vN, vF; uniform vec3 uL, uS; uniform float uTime;
      void main(){ float r = length(vP); if (r > 1.) discard;
        float n = vN, a = smoothstep(.95, .1, r + n*.55);
        float lit = clamp(.5 + vP.y*.6 + n*.7, 0., 1.);
        gl_FragColor = vec4(mix(uS, uL, lit), a*a*.62*vF); }`,
  }), count);
  m.frustumCulled = false;
  return m as InstancedMesh<PlaneGeometry, ShaderMaterial>;
}

export function follow(mesh: Mesh, cam: Camera) { mesh.position.copy(cam.position); }
export { Group };
