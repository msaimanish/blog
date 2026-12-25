import { Color, Vector2, Vector3 } from 'three';

// Uniform objects shared by reference: change .value once, every material sees it.
export const G = {
  uTime: { value: 0 },
  uViewport: { value: new Vector2(1, 1) },
  uBass: { value: 0 },
  uMid: { value: 0 },
  uHigh: { value: 0 },
  uKick: { value: 0 },
  uNote: { value: 0 },
  // The pointer as a line through the scene, how present it is, and the last tap.
  uRayO: { value: new Vector3() }, uRayD: { value: new Vector3(0, 0, -1) }, uRayOn: { value: 0 }, uWakeD: { value: new Vector3(0, 0, -1) },
  uTapO: { value: new Vector3() }, uTapD: { value: new Vector3(0, 0, -1) }, uTapAt: { value: -99 },
};

/** How strongly a place in the world feels the pointer, and the ring that rolls out from a tap. Goes after `uTime` is declared. */
export const REACH = /* glsl */`
uniform vec3 uRayO, uRayD, uWakeD, uTapO, uTapD; uniform float uRayOn, uTapAt;
vec3 offRay(vec3 w, vec3 o, vec3 d){ vec3 q = w - o; return q - d*dot(q, d); }
float feel(vec3 w, float reach){ vec3 a = offRay(w, uRayO, uRayD); return exp(-dot(a, a)/(reach*reach))*uRayOn; }
float ring(vec3 w, float speed, float width){ float t = uTime - uTapAt; if (t < 0. || t > 4.) return 0.; float x = (length(offRay(w, uTapO, uTapD)) - t*speed)/width; return exp(-x*x)*exp(-t*1.1)*smoothstep(4., 3., t); }
vec3 part(vec3 w, float reach, float amount){
  // Loose things follow the pointer's wake: late, softly, and not at all at its very centre, so nothing snaps from side to side.
  vec3 a = offRay(w, uRayO, uWakeD)/reach, b = offRay(w, uTapO, uTapD);
  return amount*(a*exp(-dot(a, a))*uRayOn + b/(length(b) + reach*.5)*ring(w, reach*1.6, reach)*.6);
}
`;

export const INK = '#242046', PURPLE = '#9160ff', MINT = '#34debc', GOLD = '#ffad43', CREAM = '#fffaff', ROSE = '#ff719a', ICE = '#72e7f5';
export const col = (hex: string) => new Color(hex);

export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const tau = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A critically damped spring: starts gently, arrives gently, never overshoots. Returns the new value; `v.v` holds its speed. */
export function spring(x: number, v: { v: number }, to: number, rate: number, dt: number) {
  const d = x - to, k = (v.v + rate * d) * dt, e = Math.exp(-rate * dt);
  v.v = (v.v - rate * k) * e;
  return to + (d + k) * e;
}
/** Frame-rate independent approach toward a target. */
export const damp = (a: number, b: number, rate: number, dt: number) => mix(a, b, 1 - Math.exp(-rate * dt));

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const NOISE = /* glsl */`
float hash1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;} vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);} vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3))); p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*snoise(p); p=p*2.03+7.1; a*=.5; } return s; }
`;
