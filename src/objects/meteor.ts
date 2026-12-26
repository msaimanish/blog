import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

/** Falling stars: a thin streak each, reused, and not drawn at all while the sky is quiet. */
export class Meteors extends Group {
  private all = Array.from({ length: 6 }, () => {
    const mesh = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      // The head runs along the strip and the tail fades behind it.
      fragmentShader: `varying vec2 vP; uniform float uT; void main(){
        float back = uT*1.45 - vP.x, tail = back < 0. ? exp(back*160.) : exp(-back*6.), thin = exp(-pow((vP.y - .5)*mix(9., 26., min(back*2., 1.)), 2.));
        gl_FragColor = vec4(mix(vec3(.75,.85,1.), vec3(1.), exp(-abs(back)*40.))*tail*thin*smoothstep(1., .6, uT)*2.4, 1.); }`,
    }));
    mesh.visible = false; mesh.frustumCulled = false; mesh.raycast = () => {}; this.add(mesh);
    return { mesh, t: 9 };
  });
  fall(x: number, y: number, wait: number) {
    const m = this.all.reduce((a, b) => b.t > a.t ? b : a), long = 26 + Math.random() * 12, a = -.42 - Math.random() * .22, way = x > 8 ? -1 : 1;
    m.t = -wait; m.mesh.scale.set(long, 1.5, 1); m.mesh.rotation.z = way > 0 ? a : Math.PI - a;
    m.mesh.position.set(x + way * Math.cos(a) * long / 2, y + Math.sin(a) * long / 2, -70);
  }
  tick(dt: number) { for (const m of this.all) { if (m.t > 1) { m.mesh.visible = false; continue; } m.t += dt / (m.t < 0 ? 1 : .95); m.mesh.visible = m.t > 0 && m.t < 1; m.mesh.material.uniforms.uT.value = m.t; } }
}
