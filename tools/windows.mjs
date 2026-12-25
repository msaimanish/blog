// Takes the small pictures shown in portals and in the search until each world has loaded (src/content/windows).
// Run it after changing how a world looks: npm run build, npm run preview, then npm run windows.
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 })).newPage();
await page.goto('http://localhost:5198/?hour=18'); await page.waitForSelector('body[data-state=ready]');
await page.waitForFunction(() => playground.engine.worlds.size === 8, null, { timeout: 40_000 });
/** The window of one portal, as a square picture. */
const take = (name, prepare) => page.evaluate(([name, prepare]) => {
  const e = playground.engine, r = e.renderer; e.frozen = true; e.windows = 6;
  const p = new Function('e', prepare)(e), face = p.face, Mesh = face.constructor, Material = face.material.constructor, Plane = p.aura.geometry.constructor, Scene = e.world.scene.constructor;
  const scene = new Scene(), quad = new Mesh(new Plane(2, 2), new Material({ uniforms: { t: { value: p.target.texture } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = vec4(pow(clamp(texture2D(t, u).rgb, 0., 1.), vec3(1./2.2)), 1.); }', depthTest: false }));
  quad.frustumCulled = false; scene.add(quad); r.setRenderTarget(null); r.render(scene, e.camera);
  const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, 320, 320);
  return c.toDataURL('image/webp', .8);
}, [name, prepare]).then(url => { const file = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(new URL(`../src/content/windows/${name}.webp`, import.meta.url), file); console.log(name, `${(file.length / 1024).toFixed(1)} KB`); });

// The doorway shows Home before the brain has gathered in it.
await take('door', 'const c = e.worlds.get("cortex"); for (let i = 0; i < 60; i++) e.step(1/60); c.since = e.time; e.step(1/60); return e.world.door;');
await page.evaluate(() => { playground.engine.frozen = false; }); await page.click('#quiet');
await page.waitForFunction(() => playground.engine.world.name === 'cortex' && !playground.engine.flight, null, { timeout: 20_000 }); await page.waitForTimeout(2500);
for (const name of ['work', 'about', 'toolkit', 'milestones', 'notes', 'contact']) await take(name, `const w = e.world, p = w.exits.find(x => x.to === '${name}'), i = w.exits.indexOf(p); w.angle = i/6*Math.PI*2 + ${name === 'toolkit' ? -.8 : .3}; w.speed = w.extra = 0; for (let k = 0; k < 4; k++) e.step(1/600); return p;`);
await page.evaluate(() => { const e = playground.engine; e.travel('work'); for (let i = 0; i < 260; i++) e.step(1 / 30); e.go(e.world.end); for (let i = 0; i < 200; i++) e.step(1 / 30); });
await take('cortex', 'for (let k = 0; k < 4; k++) e.step(1/60); return e.world.exits.find(x => x.to === "cortex");');
await browser.close();
