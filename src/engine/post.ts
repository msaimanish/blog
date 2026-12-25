import { AdditiveBlending, Color, LinearFilter, RGBFormat, ShaderMaterial, UnsignedInt101111Type, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { G } from './shared';

const vertexShader = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** Packed float colour: half the memory traffic of RGBA16F, which is what limits an integrated GPU. */
export const packed = { format: RGBFormat, type: UnsignedInt101111Type } as const;
const LEVELS = 5;

/** Glow in a handful of small passes: halve five times, then widen on the way back up. */
class Glow {
  chain = Array.from({ length: LEVELS }, () => new WebGLRenderTarget(4, 4, { ...packed, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
  threshold = { value: .9 };
  private down = new ShaderMaterial({
    uniforms: { t: { value: null as unknown }, uTexel: { value: new Vector2() }, uFirst: { value: 0 }, uThreshold: this.threshold }, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 uTexel; uniform float uFirst, uThreshold;
      vec3 pick(vec2 o){ vec3 c = min(texture2D(t, vUv + o*uTexel).rgb, 6.); if (uFirst < .5) return c;
        float y = max(c.r, max(c.g, c.b)), k = clamp((y - uThreshold)/.5, 0., 1.); c *= k*k; return c/(1. + .5*max(c.r, max(c.g, c.b))); }
      void main(){ vec3 c = pick(vec2(0.))*.5 + (pick(vec2(-1.,-1.)) + pick(vec2(1.,-1.)) + pick(vec2(-1.,1.)) + pick(vec2(1.,1.)))*.125; gl_FragColor = vec4(c, 1.); }`,
  });
  private up = new ShaderMaterial({
    uniforms: { t: { value: null as unknown }, uTexel: { value: new Vector2() } }, vertexShader, depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending,
    fragmentShader: /* glsl */`varying vec2 vUv; uniform sampler2D t; uniform vec2 uTexel;
      void main(){ vec2 e = uTexel; vec3 c = texture2D(t, vUv).rgb*.25;
        c += (texture2D(t, vUv + vec2(e.x, 0.)).rgb + texture2D(t, vUv - vec2(e.x, 0.)).rgb + texture2D(t, vUv + vec2(0., e.y)).rgb + texture2D(t, vUv - vec2(0., e.y)).rgb)*.125;
        c += (texture2D(t, vUv + e).rgb + texture2D(t, vUv - e).rgb + texture2D(t, vUv + vec2(e.x, -e.y)).rgb + texture2D(t, vUv + vec2(-e.x, e.y)).rgb)*.0625;
        gl_FragColor = vec4(c*.85, 1.); }`,
  });
  private quad = new FullScreenQuad();
  size(w: number, h: number) { this.chain.forEach((r, i) => r.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))); }
  get texture() { return this.chain[0].texture; }
  render(renderer: WebGLRenderer, source: WebGLRenderTarget) {
    const d = this.down.uniforms, u = this.up.uniforms;
    let from = source;
    this.quad.material = this.down;
    for (const [i, to] of this.chain.entries()) {
      d.t.value = from.texture; d.uFirst.value = i ? 0 : 1; d.uTexel.value.set(.5 / to.width, .5 / to.height);
      renderer.setRenderTarget(to); this.quad.render(renderer); from = to;
    }
    const auto = renderer.autoClear; renderer.autoClear = false;
    this.quad.material = this.up;
    for (let i = LEVELS - 1; i > 0; i--) {
      u.t.value = this.chain[i].texture; u.uTexel.value.set(1 / this.chain[i].width, 1 / this.chain[i].height);
      renderer.setRenderTarget(this.chain[i - 1]); this.quad.render(renderer);
    }
    renderer.autoClear = auto;
  }
}

/** One scene pass, a cheap glow, and one finishing pass. */
export class Post {
  target: WebGLRenderTarget;
  glow = new Glow();
  u = { tScene: { value: null as unknown }, tGlow: { value: null as unknown }, uTime: G.uTime, uGlow: { value: 0 }, uWarp: { value: 0 }, uVignette: { value: .5 }, uFade: { value: 0 }, uAspect: { value: 1 }, uFlash: { value: 0 }, uTint: { value: new Color('#ffffff') } };
  private finish = new FullScreenQuad(new ShaderMaterial({
    uniforms: this.u, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: /* glsl */`
      varying vec2 vUv; uniform sampler2D tScene, tGlow; uniform vec3 uTint; uniform float uTime, uGlow, uWarp, uVignette, uFade, uAspect, uFlash;
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      // Khronos PBR neutral: keeps saturated hues where filmic curves wash them out.
      vec3 neutral(vec3 c){
        const float start = .76, desat = .15;
        float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25*x*x : .04; c -= o;
        float peak = max(c.r, max(c.g, c.b)); if (peak < start) return c;
        float d = 1. - start, np = 1. - d*d/(peak + d - start); c *= np/peak;
        return mix(c, vec3(np), 1. - 1./(desat*(peak - np) + 1.));
      }
      void main(){
        vec2 d = vUv - .5; float r = length(d*vec2(uAspect,1.)/max(1.,uAspect*.7));
        vec3 c;
        if (uWarp > .004) {
          // Streaks from the centre while flying.
          float jitter = hash(gl_FragCoord.xy + uTime); c = vec3(0.);
          for (int i = 0; i < 8; i++) c += texture2D(tScene, .5 + d*(1. - (float(i) + jitter)/8.*uWarp*.12*r)).rgb;
          c /= 8.;
        } else c = texture2D(tScene, vUv).rgb;
        c += texture2D(tGlow, vUv).rgb*uGlow;
        c += uTint*uFlash*exp(-r*r*2.4);
        c = max(c, 0.) * (1. - uVignette*smoothstep(.32, .95, r));
        c = neutral(c);
        c = mix(12.92*c, 1.055*pow(max(c, vec3(.0031)), vec3(1./2.4)) - .055, step(.0031308, c));
        c += (hash(gl_FragCoord.xy + fract(uTime)*61.) - .5) * .016;
        gl_FragColor = vec4(mix(c, vec3(.035,.031,.055), uFade), 1.);
      }`,
  }));
  constructor(private renderer: WebGLRenderer, samples: number) {
    this.target = new WebGLRenderTarget(4, 4, { ...packed, samples, resolveDepthBuffer: false });
    this.u.tScene.value = this.target.texture; this.u.tGlow.value = this.glow.texture;
  }
  /** The canvas keeps its size; only the scene behind it changes resolution, so an adjustment never shows as a jump. */
  size(w: number, h: number, ratio: number) {
    const x = Math.round(w * ratio), y = Math.round(h * ratio);
    this.target.setSize(x, y); this.glow.size(x, y); this.u.uAspect.value = w / h; G.uViewport.value.set(x, y);
  }
  render(scene: Scene, camera: Camera) {
    this.renderer.setRenderTarget(this.target); this.renderer.render(scene, camera);
    if (this.u.uGlow.value > .001) this.glow.render(this.renderer, this.target);
    this.renderer.setRenderTarget(null); this.finish.render(this.renderer);
  }
}
