import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type PerspectiveCamera } from 'three';
import { Portal } from '../engine/portal';
import { G, NOISE, REACH, reduced, smooth } from '../engine/shared';
import { World } from '../engine/world';
import { beads, sky } from '../objects/scenery';
import { MAP, type Place } from './map';

const R = 2.45;

/** Where every visit starts: a dark shore, still water, and one doorway with the mind visible inside it. */
export class Threshold extends World {
  first = true; eager = 4; // one clear swipe opens the way in
  name = 'threshold'; title = 'Manish'; accent = '#9160ff';
  grade = { bloom: .45, threshold: .85, vignette: .3 };
  lighting = { key: '#ffffff', power: 0 };
  door: Portal;
  private born = -1; private floor: Mesh<PlaneGeometry, ShaderMaterial>;
  constructor(to: Place) {
    super();
    this.scene.add(sky({ top: '#050409', mid: '#0a0813', low: '#050409', a: '#26135e', b: '#0a3a3a', strength: .1 }), beads(34, [24, 11, 12], [0, 3, -5]));
    this.door = new Portal(to, R, MAP[to].a, MAP[to].b);
    // The words in front of the door already say where it leads.
    this.door.word?.removeFromParent(); this.door.word = null;
    this.door.detail = 1024; this.door.pace = .9; if (to === 'cortex') this.door.glimpse = 'door'; this.door.open = 0; this.door.position.y = R * 1.1;
    this.exits = [this.door]; this.scene.add(this.door);
    const face = this.door.face.material.uniforms;
    // Still water. Each point follows its reflected line of sight back to the doorway and shows what stands there.
    this.floor = new Mesh(new PlaneGeometry(70, 40), new ShaderMaterial({
      uniforms: { ...G, tWorld: face.tWorld, uCapture: face.uCapture, uReady: face.uReady, uOpen: face.uOpen, uA: face.uA, uB: face.uB, uHover: face.uHover, uAt: { value: this.door.position }, uR: { value: R }, uDark: { value: new Color('#050409') } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`${NOISE}
        varying vec3 vW; uniform sampler2D tWorld; uniform mat4 uCapture; uniform vec3 uA, uB, uAt, uDark; uniform float uTime, uReady, uOpen, uR, uHover; ${REACH}
        void main(){
          vec3 e = normalize(vW - cameraPosition); float d = length(vW.xz - uAt.xz);
          float n1 = snoise(vec3(vW.x*.9, vW.z*2.2, uTime*.22)), n2 = snoise(vec3(vW.x*2.6, vW.z*5.5, uTime*.35));
          // Rings spread from the foot of the doorway.
          float rings = sin(d*5. - uTime*1.5)*exp(-d*.55)*.6;
          // And from wherever the visitor points or taps.
          vec3 q = offRay(vW, uRayO, uRayD); float near = feel(vW, 1.5), hit = ring(vW, 3.2, .6); rings += sin(length(q)*9. - uTime*6.)*near*.9 + hit*2.;
          vec3 n = normalize(vec3((n1 + .5*n2)*.028, 1., (n1*.6 - n2*.5 + rings)*.03)), r = reflect(e, n);
          vec3 c = uDark; float fr = .25 + .75*pow(1. - max(-e.y, 0.), 3.);
          float t = (uAt.z - vW.z)/min(r.z, -.0001);
          if (vW.z > uAt.z) {
            vec3 p = vW + r*t; vec2 q = (p.xy - uAt.xy)/uR/max(uOpen, .001); float l = length(q), a = atan(q.y, q.x);
            vec4 s = uCapture*vec4(p, 1.); vec2 uv = clamp(s.xy/s.w*.5 + .5, .002, .998);
            vec3 seen = (texture2D(tWorld, uv).rgb + texture2D(tWorld, uv + vec2(.004, .012)).rgb + texture2D(tWorld, uv - vec2(.004, .012)).rgb)/3.*uReady;
            vec3 rim = mix(uA, uB, .5 + .5*sin(a - uTime*.4));
            vec3 o = seen*smoothstep(1.02, .97, l) + rim*(exp(-abs(l - 1.04)*26.)*.85 + exp(-max(l - 1., 0.)*3.2)*.1)*(1. + .6*uHover);
            c += o*fr*.62*exp(-d*.1)*smoothstep(0., .4, uOpen);
          }
          c += mix(uA, uB, .5 + .5*sin(vW.x*.4))*(exp(-d*d*.35)*.05 + hit*.05 + near*.012)*uOpen;
          gl_FragColor = vec4(mix(c, uDark, smoothstep(9., 20., d)), 1.);
        }`,
    }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.position.z = 1; this.scene.add(this.floor);
    this.stops = [{ id: 'door', label: 'Enter', focus: new Vector3(0, R * 1.02, 0), pitch: .035, dist: 11.4, side: 'center' }];
  }
  onLayout = (cam: PerspectiveCamera, tall: boolean) => { this.stops[0].lift = tall ? -.12 : -.16; void cam; };
  /** The door opens at once; what lies behind it comes into view when it is ready. */
  protected update(time: number) {
    if (this.born < 0) this.born = time;
    const x = reduced.matches ? 1 : smooth(time - this.born, 0, .8);
    this.door.open = Math.max(.001, x);
  }
}
