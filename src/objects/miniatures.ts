import {
  Box3, BufferGeometry, type Object3D, Quaternion, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh,
  MeshPhysicalMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry,
  Vector2, Vector3, Color,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const tau = Math.PI * 2;
/** Up and back down once, starting `wait` seconds after a tap. */
const bump = (since: number, wait: number, long: number) => { const x = (since - wait) / long; return x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0; };
/** One full, eased turn after a tap. */
const round = (since: number, long: number) => { const x = Math.min(1, since / long), e = 1 - (1 - x) ** 3; return e * tau; };
const white = '#fffaff', ink = '#242046', purple = '#9160ff', mint = '#34debc', gold = '#ffad43', ROSE = '#ff719a';

export type Model = { root: Group; animate: ((t: number, hover: number, since: number) => void)[] };
// Every miniature is built in the same coordinate system, then fitted to the camera.
export function miniature(name: string) {
  const group = new Group();
  const shiny = ['cup', 'pay', 'rosette'].includes(name);
  const materials = new Map<string, MeshPhysicalMaterial>();
  function part(shape: BufferGeometry, color: string, x: number, y: number, z: number) {
    if (!materials.has(color)) materials.set(color, new MeshPhysicalMaterial({
      color: shiny && color === gold ? '#ffb84d' : color, roughness: shiny && color === gold ? .2 : .38, metalness: shiny && color === gold ? .92 : 0,
      clearcoat: 1, clearcoatRoughness: .14, envMapIntensity: shiny && color === gold ? 1.25 : .62,
      emissive: new Color(color), emissiveIntensity: .035,
    }));
    const obj = new Mesh(shape, materials.get(color));
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function box(color: string, w: number, h: number, d: number, x: number, y: number, z: number, bevel = .08) {
    return part(new RoundedBoxGeometry(w, h, d, 5, Math.min(bevel, w / 2, h / 2, d / 2)), color, x, y, z);
  }
  function ball(color: string, r: number, x: number, y: number, z: number) {
    return part(new SphereGeometry(r, 40, 28), color, x, y, z);
  }
  function loop(color: string, r: number, tube: number, x: number, y: number, z: number) {
    return part(new TorusGeometry(r, tube, 16, 80), color, x, y, z);
  }
  function check(x: number, y: number, z: number) {
    box(white, .26, .095, .09, x - .12, y - .05, z).rotation.z = -.8;
    box(white, .42, .095, .09, x + .075, y + .01, z).rotation.z = .86;
  }
  function bust(x: number, y: number, z: number, color: string, scale: number) {
    ball(color, scale * .33, x, y + .31 * scale, z);
    const body = ball(color, scale * .53, x, y - .43 * scale, z);
    body.scale.set(1, .58, .6);
  }
  /** Regroup parts so they turn and grow around a point of their own. */
  function pivot(x: number, y: number, z: number, ...parts: Object3D[]) {
    const g = new Group(); g.position.set(x, y, z);
    for (const p of parts) { p.position.sub(g.position); g.add(p); }
    group.add(g); return g;
  }
  /** Everything added while `make` runs, as one group. */
  function gather(x: number, y: number, z: number, make: () => void) { const n = group.children.length; make(); return pivot(x, y, z, ...group.children.slice(n)); }
  // `since` counts seconds from the last tap: each model answers in its own way.
  const animate: ((t: number, hover: number, since: number) => void)[] = [];
  switch (name) {
    case 'nexcord': {
      box(purple, 1.74, 1.54, .44, 0, 0, 0, .21);
      box(white, 1.56, 1.05, .19, 0, -.14, .23, .12);
      for (const x of [-.48, .48]) loop(ink, .17, .062, x, .72, .09).rotation.y = Math.PI / 2;
      const days = Array.from({ length: 5 }, (_, i) => box(i === 1 ? gold : purple, .27, .23, .09, (i % 3 - 1) * .42, .05 - Math.floor(i / 3) * .37, .34));
      const stamp = gather(.62, -.48, .42, () => { ball('#16be94', .4, .62, -.48, .42).scale.z = .45; check(.62, -.48, .6); });
      animate.push((_, hover, s) => {
        days.forEach((d, i) => { const b = bump(s, i * .09, .4); d.scale.set(1 + .35 * b, 1 + .35 * b, 1 + 2.5 * b); });
        const b = bump(s, .55, .5); stamp.scale.setScalar(1 + .08 * hover + .4 * b); stamp.position.z = .42 + .4 * b;
      });
      break;
    }
    case 'invoice-reviewer': {
      box('#13bfab', 1.35, 1.75, .33, -.13, 0, 0, .15);
      box(white, 1.16, 1.54, .12, -.13, 0, .18);
      for (let i = 0; i < 4; i++) box(i ? '#434265' : '#04af9c', i ? .82 : .55, .1, .06, i ? -.14 : -.27, .51 - i * .29, .25);
      const ring = loop('#169e81', .42, .082, .33, -.22, .46);
      const handle = box(ink, .18, .63, .18, .8, -.73, .46);
      handle.rotation.z = .75;
      animate.push((t, hover, s) => {
        // A tap has it read the page, line by line.
        const read = bump(s, 0, 1.9), dy = (.08 + .24 * hover) * Math.sin(2.4 * t) * (1 - read) + read * .62, dx = read * (-.42 + .34 * Math.sin(s * 9));
        ring.position.set(.33 + dx, -.22 + dy, .46);
        handle.position.set(.8 + dx, -.73 + dy, .46);
      });
      break;
    }
    case 'forceboard': {
      [gold, mint, purple].forEach((color, i) => {
        const bar = box(color, .5, 1, .64, (i - 1) * .6, 0, 0, .12);
        animate.push((t, hover, s) => {
          bar.scale.y = .71 + .43 * i + (.16 + .24 * hover) * Math.sin(t * 2.5 - i) + .9 * bump(s, i * .13, .7);
          bar.position.y = -.8 + bar.scale.y / 2;
        });
      });
      box(ink, 1.97, .18, .85, 0, -.9, 0);
      break;
    }
    case 'ghostnet': {
      const ghost = part(new LatheGeometry([
        new Vector2(.01, -.56), new Vector2(.67, -.71), new Vector2(.61, .17),
        ...Array.from({ length: 13 }, (_, i) => new Vector2(.61 * Math.cos(i * Math.PI / 24), .17 + .61 * Math.sin(i * Math.PI / 24))),
      ], 48), '#72e7f5', 0, 0, 0);
      const pos = ghost.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < -.65) pos.setY(i, -.62 + .09 * Math.cos(7 * Math.atan2(pos.getZ(i), pos.getX(i))));
      }
      ghost.geometry.computeVertexNormals();
      const eyes = [-.22,.22].map(x => ball(ink, .1, x, .15, .56));
      const orbit = loop(purple, .97, .054, 0, -.2, 0);
      orbit.rotation.x = 1.42;
      // Boo.
      animate.push((t, hover, s) => {
        const b = bump(s, 0, .9); orbit.rotation.y = .42 * Math.sin(t) + round(s, 1.5) * 2; orbit.scale.setScalar(1 + .22 * b);
        ghost.scale.set(1 - .1 * b, 1 + .2 * b, 1 - .1 * b); eyes.forEach(e => { e.scale.set(1 + .75 * b + .1 * hover, 1.45 + .8 * b + .15 * hover, 1); });
      });
      break;
    }
    case 'raid-relay': {
      box('#6140ce', 1.7, 1.3, .48, 0, .1, 0, .22);
      box('#6140ce', .52, .52, .32, -.32, -.52, .01).rotation.z = .78;
      for (const i of [-1,0,1]) {
        const dot = ball(i === 0 ? gold : white, .14, i * .42, .1, .29);
        animate.push((t, _, s) => { const b = bump(s, .13 * (i + 1), .5); dot.position.y = .12 + .18 * Math.max(0, Math.sin(t * 4 - i)) + .7 * b; dot.scale.setScalar(1 + .5 * b); });
      }
      break;
    }
    case 'sifsentinel': {
      const shield = part(new CylinderGeometry(.92, .92, .44, 6), '#39cbb6', 0, 0, 0);
      shield.rotation.x = Math.PI / 2;
      const alarm = loop(ink, .59, .055, 0, 0, .24);
      const sign = gather(0, 0, .29, () => { box(white, .17, .56, .16, 0, .14, .29); ball(white, .1, 0, -.33, .29); });
      animate.push((t, hover, s) => {
        const b = bump(s, 0, .5) + .7 * bump(s, .5, .5) + .4 * bump(s, 1, .5);
        shield.rotation.y = round(s, 1.4) / 6 * 2; alarm.scale.setScalar(1 + .24 * b + .03 * hover * Math.sin(t * 6)); sign.scale.setScalar(1 + .35 * b); sign.position.z = .29 + .25 * b;
      });
      break;
    }
    case 'classsense':
      // Hands up, one after another.
      ([[-.48, .2, 0, purple], [.48, .2, 0, '#ff925e'], [0, -.2, .64, '#41cbbb']] as const).forEach(([x, y, z, color], i) => {
        const who = gather(x, y, z, () => bust(x, y, z, color, 1.14));
        animate.push((t, hover, s) => { who.position.y = y + .5 * bump(s, i * .16, .5) + .05 * hover * Math.sin(t * 5 - i * 2); });
      });
      break;
    case 'smartspend': {
      box('#23bd90', 1.68, 1.12, .65, 0, -.22, 0, .2);
      box(ink, .67, .4, .2, .54, -.18, .32);
      ball(gold, .087, .42, -.18, .42);
      const coin = part(new CylinderGeometry(.42,.42,.13,40), gold, -.19, .48, 0);
      coin.rotation.x = Math.PI / 2;
      animate.push((t, hover, s) => {
        coin.position.y = .52 + (.13 + hover * .17) * Math.sin(2.7 * t) + 1.05 * bump(s, 0, 1);
        coin.rotation.x = Math.PI / 2 + round(s, 1) * 2; coin.rotation.z = t * 1.6;
      });
      break;
    }
    case 'recognition': {
      box('#4c90ff', 1.7, 1.7, .39, 0, 0, 0, .2);
      const face = gather(0, .06, .21, () => bust(0, .06, .21, white, 1.05));
      const scan = box('#28efc3', 1.83, .075, .11, 0, 0, .61);
      animate.push((t, hover, s) => { const b = bump(s, 0, 1.4); scan.position.y = .6 * (Math.sin(2.1 * t) * (1 - b) + b * Math.sin(s * 13)); scan.scale.y = 1 + 1.4 * b; face.scale.setScalar(1 + .1 * hover + .16 * b); });
      break;
    }
    case 'havana': {
      box('#f967a6', 1.94, 1.16, .34, 0, 0, 0, .17);
      for (let i = -2; i <= 2; i++) box(white, .064, .13, .06, .48, i * .2, .19);
      const star = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? .195 : .375;
        return new Vector3(r * Math.sin(i * tau / 10), r * Math.cos(i * tau / 10), 0);
      });
      const badge = part(new TubeGeometry(new CatmullRomCurve3(star, true), 60, .067, 8, true), '#ffe08a', -.22, 0, .225);
      animate.push((t, hover, s) => { const b = bump(s, 0, 1); badge.rotation.z = .08 * Math.sin(t * 1.6) - round(s, 1.2); badge.scale.setScalar(1 + .1 * hover + .35 * b); badge.position.z = .225 + .35 * b; });
      break;
    }
    case 'notebook': {
      // The page block, covers and brass binding all turn together.
      box('#45218e', 1.42, 1.8, .095, -.1, 0, -.18, .05);
      for (let i = 0; i < 6; i++) box(i % 2 ? '#eadbfd' : white, 1.36, 1.72, .04, -.11, 0, -.12 + i * .04, .022);
      box('#8251ed', 1.42, 1.8, .105, -.1, 0, .15, .05);
      box('#bea8ff', .022, 1.78, .017, -.57, 0, .2);
      for (let i = 0; i < 8; i++) {
        const y = -.71 + i * .203;
        ball('#45218e', .063, -.68, y, .18);
        loop('#ffbc60', .245, .032, -.79, y, 0).rotation.x = Math.PI / 2;
      }
      [mint, gold, '#ff7da7'].forEach((color,i)=>box(color,.28,.22,.036,.56,.58-i*.28,.036,.025));
      // Raised code mark and a tiny constellation on the cover.
      for (const side of [-1,1]) {
        for (const half of [-1,1]) box(white,.065,.27,.055,.319*side,.1 + half*.087,.23,.03).rotation.z = .83*half*side;
      }
      box(mint,.07,.55,.06,0,.11,.235).rotation.z = -.36;
      for (const [x,y,r] of [[-.33,.58,.034],[.22,.66,.046],[.34,-.56,.03],[-.26,-.55,.05]]) ball('#ffdc8b',r,x,y,.22);
      const pencil = new Group();
      function segment(top: number, bottom: number, height: number, y: number, color: string, edges = 24) {
        const piece = part(new CylinderGeometry(top,bottom,height,edges), color, 0,y,0);
        pencil.add(piece);
      }
      segment(.088,.088,1.18,0,gold,6);
      segment(.09,.09,.15,.645,'#724ace');
      segment(.085,.085,.11,.77,'#ff94b9');
      segment(.088,.019,.2,-.69,'#ffd498',6);
      segment(.033,.003,.077,-.812,ink);
      pencil.position.set(.75,-.04,.56);
      pencil.rotation.z = -.36;
      group.add(pencil);
      animate.push((t,h,s) => {
        // A tap sets it writing across the cover.
        const w = Math.min(1, bump(s,0,2)*1.6);
        pencil.position.set(.75 - w*(.95 - Math.min(1, s/2)*.75), -.04 + Math.sin(1.85*t)*(.055 + .08*h)*(1 - w) + w*(.34 + .1*Math.sin(s*21)), .56 + w*.12);
        pencil.rotation.z = -.36 + .055*Math.sin(t) - h*.22;
      });
      group.rotation.z = -.18;
      break;
    }
    case 'plane': {
      // Four folds share the same nose. Vertex colours keep the creases legible
      // as the plane banks, even with the light directly behind a wing.
      const nose = [.95,.69,0];
      const folds = [[-1,.18,-.26],[-.33,-.16,.05],[-.26,-.76,-.23],[-.06,-.32,.13],[.54,-.87,.32]];
      const tints = [['#b99aff','#7950ee'],['#5123a4','#351978'],['#bba6ff','#6441d3'],['#9e75ff','#6a32df']];
      const geometry = new BufferGeometry();
      const vertices: number[] = [], shades: number[] = [];
      tints.forEach(([from,to],i) => {
        vertices.push(...nose, ...folds[i], ...folds[i+1]);
        shades.push(...new Color(i % 2 ? '#cdbfff' : '#a88aff').toArray(), ...new Color(from).toArray(), ...new Color(to).toArray());
      });
      geometry.setAttribute('position', new Float32BufferAttribute(vertices,3));
      geometry.setAttribute('color', new Float32BufferAttribute(shades,3));
      geometry.computeVertexNormals();
      group.add(new Mesh(geometry, new MeshPhysicalMaterial({ vertexColors: true, side: DoubleSide, roughness: .5, clearcoat: .5, flatShading: true })));
      // A barrel roll about its own nose.
      const axis = new Vector3(...nose).normalize(), roll = new Quaternion();
      animate.push((_, __, s) => { group.quaternion.copy(roll.setFromAxisAngle(axis, round(s, 1.5))); });
      for (const i of [0,1,3,4]) {
        const edge = new CatmullRomCurve3([new Vector3(...nose),new Vector3(...folds[i])]);
        part(new TubeGeometry(edge,2,.006,6,false),'#dfd3ff',0,0,0);
      }
      break;
    }
    case 'plot': {
      loop('#5562a6',.92,.046,0,0,0);
      for (let i=0; i<12; i++) {
        const angle = i*tau/12;
        const h = .45 + .33*Math.sin(2*angle+.8);
        const bar = part(new CylinderGeometry(.16*h,.014,h,8), [gold,mint,purple,'#ff7791'][i%4],
          Math.sin(angle)*h*.5, Math.cos(angle)*h*.5,.08);
        bar.rotation.z = -angle;
        animate.push((t, hover, s) => { const k = 1 + .12*hover*Math.sin(t*3 + i) + .6*bump(s, i*.06, .55); bar.scale.y = k; bar.position.set(Math.sin(angle)*h*.5*k, Math.cos(angle)*h*.5*k, .08); });
      }
      break;
    }
    case 'browser': {
      box('#7445db',1.9,1.54,.28,0,0,0,.14);
      box(ink,1.68,1.02,.05,0,-.125,.15);
      [gold,mint,'#ff7791'].forEach((color,i)=>ball(color,.068,-.68+i*.2,.558,.15));
      const ends = [-1,1].map(side => gather(.38*side,-.12,.2,() => { for (const half of [-1,1]) box(white,.085,.32,.055,.38*side,-.12+half*.1,.2).rotation.z = .84*half*side; }));
      const slash = box(mint,.075,.64,.06,0,-.12,.21); slash.rotation.z = -.36;
      animate.push((t, hover, s) => { const b = bump(s,0,.9); ends.forEach((e,i) => { e.position.x = (i ? 1 : -1)*(.38 + .06*hover + .22*b); }); slash.rotation.z = -.36 - round(s,1.1)/2; slash.scale.y = 1 + .25*b; });
      break;
    }
    // ---- Made for the 3D site, in the same toy-like language.
    case 'bag': {
      box('#8b5cf6', 1.55, 1.5, .7, 0, -.2, 0, .16);
      box('#a988ff', 1.6, .2, .74, 0, .5, 0, .09);
      for (const z of [-.2, .2]) {
        const grip = part(new TorusGeometry(.36, .055, 14, 40, Math.PI), gold, 0, .58, z);
        grip.scale.y = 1.25;
      }
      loop(white, .4, .07, 0, -.24, .37);
      ball(ink, .36, 0, -.24, .32).scale.z = .5;
      const iris = ball(mint, .17, 0, -.24, .47);
      iris.scale.z = .5;
      // It looks all the way around, wide-eyed.
      animate.push((t, hover, s) => { const b = Math.min(1, bump(s, 0, 1.6) * 1.8), a = s * 7.8; iris.position.x = .1 * Math.sin(t * 1.3) * (1 - b) + b * .15 * Math.sin(a); iris.position.y = -.24 + .06 * Math.sin(t * 2.1) * (1 - b) + b * .15 * Math.cos(a); iris.scale.set(1 + .15 * hover + .3 * b, 1 + .15 * hover + .3 * b, .5); });
      break;
    }
    case 'bolt': {
      const shape = new Shape();
      [[.18, 1], [-.62, -.12], [-.08, -.12], [-.26, -1], [.62, .2], [.08, .2], [.46, 1]].forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
      const bolt = part(new ExtrudeGeometry(shape, { depth: .26, bevelEnabled: true, bevelSize: .07, bevelThickness: .08, bevelSegments: 5 }), gold, 0, 0, -.13);
      const rings = [1.12, 1.3].map((r, i) => { const l = loop(i ? mint : purple, r, .035, 0, 0, 0); l.rotation.x = 1.2; return l; });
      animate.push((t, hover, s) => {
        const b = bump(s, 0, .9), spin = round(s, 1.6);
        rings.forEach((l, i) => { l.rotation.x = 1.2 + .35 * Math.sin(t * .9 + i * 2) + spin * (i ? 1 : -1); l.rotation.y = .4 * Math.cos(t * .7 + i); });
        bolt.scale.setScalar(1 + .03 * hover * Math.sin(t * 9) + .3 * b); bolt.position.x = .04 * b * Math.sin(s * 60);
      });
      break;
    }
    case 'rosette': {
      for (const x of [-1, 1]) { const tail = box(purple, .42, 1.1, .1, x * .28, -.82, -.08, .04); tail.rotation.z = x * .24; }
      const petals = new Group();
      for (let i = 0; i < 14; i++) petals.add(ball(i % 2 ? '#7b4df0' : '#a988ff', .27, .62 * Math.cos(i * tau / 14), .62 * Math.sin(i * tau / 14), 0));
      petals.scale.z = .45; petals.position.y = .22; group.add(petals);
      const disc = part(new CylinderGeometry(.6, .6, .2, 60), gold, 0, .22, .12); disc.rotation.x = Math.PI / 2;
      loop('#ffd58c', .5, .035, 0, .22, .23);
      check(0, .2, .27);
      animate.push((t, _, s) => { petals.rotation.z = t * .3 + round(s, 1.6); petals.scale.set(1 + .22 * bump(s, 0, 1), 1 + .22 * bump(s, 0, 1), .45); });
      break;
    }
    case 'cap': {
      const board = box(ink, 1.75, .11, 1.75, 0, .32, 0, .05); board.rotation.y = Math.PI / 4;
      box('#4a3f8f', 1.62, .03, 1.62, 0, .385, 0, .014).rotation.y = Math.PI / 4;
      part(new CylinderGeometry(.6, .68, .55, 48), purple, 0, 0, 0);
      loop(mint, .665, .035, 0, -.24, 0).rotation.x = Math.PI / 2;
      ball(gold, .085, 0, .42, 0);
      const tassel = new Group();
      const cord = part(new CylinderGeometry(.022, .022, .62, 10), gold, 0, -.3, 0);
      const tip = part(new CylinderGeometry(.05, .13, .3, 20), gold, 0, -.72, 0);
      tassel.add(cord, tip); tassel.position.set(.96, .38, .3); group.add(tassel);
      const across = part(new CylinderGeometry(.02, .02, 1, 10), gold, .48, .4, .15); across.rotation.set(0, -.3, Math.PI / 2);
      // Thrown in the air, as on the day.
      const whole = pivot(0, 0, 0, ...group.children.slice());
      animate.push((t, hover, s) => { const b = bump(s, 0, 1.1); whole.position.y = 1 * b; whole.rotation.x = -round(s, 1.1); tassel.rotation.z = (.12 + .3 * hover + .7 * b) * Math.sin(t * 2.2); tassel.rotation.x = .08 * Math.cos(t * 1.7); });
      break;
    }
    case 'workflow': {
      const core = ball(purple, .4, -1.25, .5, 0);
      loop(mint, .56, .03, -1.25, .5, 0).rotation.x = 1.1;
      for (let i = 0; i < 3; i++) { box(i % 2 ? '#37306e' : ink, .85, .24, .6, -.1, -.65 + i * .28, 0, .07); ball([mint, gold, ROSE][i], .045, .2, -.65 + i * .28, .31); }
      box(purple, 1.15, .95, .2, 1.15, .35, 0, .1); box(ink, 1, .64, .05, 1.15, .27, .1);
      check(1.15, .27, .16);
      const paths = [[[-1.25, .5, 0], [-.9, -.3, .1], [-.5, -.4, 0]], [[.3, -.4, 0], [.8, -.55, .1], [1.1, -.1, 0]]].map(p => new CatmullRomCurve3(p.map(([x, y, z]) => new Vector3(x, y, z))));
      paths.forEach(c => part(new TubeGeometry(c, 30, .028, 8), '#b8a6ff', 0, 0, 0));
      const beads = paths.map(() => ball(gold, .075, 0, 0, 0));
      let run = 0, was = 0;
      animate.push((t, hover, s) => {
        run += Math.max(0, Math.min(.1, t - was)) * (.45 + .5 * hover + 2.6 * bump(s, 0, 2)); was = t;
        beads.forEach((b, i) => { b.position.copy(paths[i].getPoint((run + i * .5) % 1)); b.scale.setScalar(1 + .6 * bump(s, 0, 2)); });
        core.scale.setScalar(1 + .05 * Math.sin(t * 3) + .25 * bump(s, 0, .5));
      });
      break;
    }
    case 'cup': {
      part(new LatheGeometry([[.001, -.36], [.16, -.36], [.34, -.22], [.56, .1], [.66, .55], [.68, .84], [.62, .84], [.58, .5], [.46, .1], [.001, -.12]].map(([x, y]) => new Vector2(x, y)), 72), gold, 0, .1, 0);
      part(new CylinderGeometry(.09, .13, .36, 32), gold, 0, -.42, 0);
      part(new CylinderGeometry(.36, .42, .14, 48), gold, 0, -.64, 0);
      box(ink, 1.02, .34, 1.02, 0, -.88, 0, .09);
      box('#ffd58c', .5, .16, .03, 0, -.88, .52, .01);
      for (const x of [-1, 1]) { const h = part(new TorusGeometry(.28, .055, 14, 40, Math.PI * 1.15), gold, x * .62, .55, 0); h.rotation.z = x > 0 ? -1.75 : 1.4; }
      const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .1 : .21; return new Vector2(r * Math.sin(i * tau / 10), r * Math.cos(i * tau / 10)); });
      const badge = part(new ExtrudeGeometry(new Shape(star), { depth: .06, bevelEnabled: true, bevelSize: .025, bevelThickness: .03 }), white, 0, .5, .62);
      const whole = pivot(0, 0, 0, ...group.children.slice());
      animate.push((t, hover, s) => { whole.rotation.y = round(s, 1.5); whole.position.y = .35 * bump(s, 0, .8); badge.scale.setScalar(1 + (.06 + .2 * hover) * Math.sin(t * 3)); });
      break;
    }
    case 'pay': {
      const coin = part(new CylinderGeometry(.95, .95, .2, 72), gold, 0, 0, 0); coin.rotation.x = Math.PI / 2;
      loop('#ffd58c', .84, .05, 0, 0, .11);
      bust(0, .02, .18, white, .92);
      const flip = pivot(0, 0, 0, ...group.children.slice());
      const scan = box(mint, 1.5, .05, .08, 0, 0, .62);
      for (const x of [-1, 1]) for (const y of [-1, 1]) { box(mint, .3, .06, .06, x * .78, y * .92, .5); box(mint, .06, .3, .06, x * .92, y * .78, .5); }
      animate.push((t, hover, s) => { scan.position.y = .62 * Math.sin(1.9 * t); flip.rotation.y = round(s, 1.4) * 2; flip.scale.setScalar(1 + .04 * hover - .22 * bump(s, 0, 1.2)); });
      break;
    }
    case 'sprout': {
      part(new CylinderGeometry(.52, .4, .5, 48), '#ff925e', 0, -.78, 0);
      loop('#ffab80', .52, .07, 0, -.53, 0).rotation.x = Math.PI / 2;
      part(new CylinderGeometry(.46, .46, .06, 40), ink, 0, -.54, 0);
      const stem = new CatmullRomCurve3([new Vector3(0, -.55, 0), new Vector3(.05, -.1, 0), new Vector3(-.03, .3, 0)]);
      part(new TubeGeometry(stem, 24, .055, 10), '#23bd90', 0, 0, 0);
      const leaves = [-1, 1].map(x => { const l = ball(x > 0 ? mint : '#23bd90', .42, x * .36, .42, 0); l.scale.set(1, .36, .6); l.rotation.z = x * .55; return l; });
      const frame = new Group();
      for (const x of [-1, 1]) for (const y of [-1, 1]) { frame.add(box(white, .34, .055, .055, x * .74, y * .66, .3), box(white, .055, .34, .055, x * .88, y * .52, .3)); }
      frame.position.y = .22; group.add(frame);
      animate.push((t, hover, s) => { leaves.forEach((l, i) => { const g = bump(s, i * .15, 1.3); l.rotation.z = (i ? 1 : -1) * (.55 + .12 * Math.sin(t * 2 + i) + .3 * g); l.scale.set(1 + .45 * g, .36 + .2 * g, .6 + .3 * g); }); frame.scale.setScalar(1 - .1 * hover + .03 * Math.sin(t * 2.6)); });
      break;
    }
    default: return null;
  }
  const bounds = new Box3().setFromObject(group);
  group.position.sub(bounds.getCenter(new Vector3()));
  const root = new Group();
  root.add(group);
  return { root, animate };
}
