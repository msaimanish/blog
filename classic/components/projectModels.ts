import {
  Box3, BufferGeometry, DoubleSide, Float32BufferAttribute, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh,
  MeshPhongMaterial, SphereGeometry, TorusGeometry, TubeGeometry,
  Vector2, Vector3, Color,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const tau = Math.PI * 2;
const white = '#fffaff', ink = '#242046', purple = '#9160ff', mint = '#34debc', gold = '#ffad43';

// Every miniature is built in the same coordinate system, then fitted to the camera.
export function miniature(name: string) {
  const group = new Group();
  const materials = new Map<string, MeshPhongMaterial>();
  function part(shape: BufferGeometry, color: string, x: number, y: number, z: number) {
    if (!materials.has(color)) materials.set(color, new MeshPhongMaterial({
      color, specular: new Color('#b7b1cb'), shininess: 48,
    }));
    const obj = new Mesh(shape, materials.get(color));
    obj.position.set(x, y, z);
    group.add(obj);
    return obj;
  }
  function box(color: string, w: number, h: number, d: number, x: number, y: number, z: number, bevel = .08) {
    return part(new RoundedBoxGeometry(w, h, d, 3, bevel), color, x, y, z);
  }
  function ball(color: string, r: number, x: number, y: number, z: number) {
    return part(new SphereGeometry(r, 24, 16), color, x, y, z);
  }
  function loop(color: string, r: number, tube: number, x: number, y: number, z: number) {
    return part(new TorusGeometry(r, tube, 12, 60), color, x, y, z);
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
  const animate: ((t: number, hover: number) => void)[] = [];
  switch (name) {
    case 'nexcord': {
      box(purple, 1.74, 1.54, .44, 0, 0, 0, .21);
      box(white, 1.56, 1.05, .19, 0, -.14, .23, .12);
      for (const x of [-.48, .48]) loop(ink, .17, .062, x, .72, .09).rotation.y = Math.PI / 2;
      for (let i = 0; i < 5; i++) box(i === 1 ? gold : purple, .27, .23, .09, (i % 3 - 1) * .42, .05 - Math.floor(i / 3) * .37, .34);
      ball('#16be94', .4, .62, -.48, .42).scale.z = .45;
      check(.62, -.48, .6);
      break;
    }
    case 'invoice-reviewer': {
      box('#13bfab', 1.35, 1.75, .33, -.13, 0, 0, .15);
      box(white, 1.16, 1.54, .12, -.13, 0, .18);
      for (let i = 0; i < 4; i++) box(i ? '#434265' : '#04af9c', i ? .82 : .55, .1, .06, i ? -.14 : -.27, .51 - i * .29, .25);
      const ring = loop('#169e81', .42, .082, .33, -.22, .46);
      const handle = box(ink, .18, .63, .18, .8, -.73, .46);
      handle.rotation.z = .75;
      animate.push((t, hover) => {
        const dy = (.08 + .24 * hover) * Math.sin(2.4 * t);
        ring.position.y = -.22 + dy;
        handle.position.y = -.73 + dy;
      });
      break;
    }
    case 'forceboard': {
      [gold, mint, purple].forEach((color, i) => {
        const bar = box(color, .5, 1, .64, (i - 1) * .6, 0, 0, .12);
        animate.push((t, hover) => {
          bar.scale.y = .71 + .43 * i + (.16 + .24 * hover) * Math.sin(t * 2.5 - i);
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
      for (const x of [-.22,.22]) ball(ink, .1, x, .15, .56).scale.y = 1.45;
      const orbit = loop(purple, .97, .054, 0, -.2, 0);
      orbit.rotation.x = 1.42;
      animate.push(t => { orbit.rotation.y = .42 * Math.sin(t); });
      break;
    }
    case 'raid-relay': {
      box('#6140ce', 1.7, 1.3, .48, 0, .1, 0, .22);
      box('#6140ce', .52, .52, .32, -.32, -.52, .01).rotation.z = .78;
      for (const i of [-1,0,1]) {
        const dot = ball(i === 0 ? gold : white, .14, i * .42, .1, .29);
        animate.push(t => { dot.position.y = .12 + .18 * Math.max(0, Math.sin(t * 4 - i)); });
      }
      break;
    }
    case 'sifsentinel': {
      const shield = part(new CylinderGeometry(.92, .92, .44, 6), '#39cbb6', 0, 0, 0);
      shield.rotation.x = Math.PI / 2;
      loop(ink, .59, .055, 0, 0, .24);
      box(white, .17, .56, .16, 0, .14, .29);
      ball(white, .1, 0, -.33, .29);
      break;
    }
    case 'classsense':
      bust(-.48, .2, 0, purple, 1.14);
      bust(.48, .2, 0, '#ff925e', 1.14);
      bust(0, -.2, .64, '#41cbbb', 1.14);
      break;
    case 'smartspend': {
      box('#23bd90', 1.68, 1.12, .65, 0, -.22, 0, .2);
      box(ink, .67, .4, .2, .54, -.18, .32);
      ball(gold, .087, .42, -.18, .42);
      const coin = part(new CylinderGeometry(.42,.42,.13,40), gold, -.19, .48, 0);
      coin.rotation.x = Math.PI / 2;
      animate.push((t, hover) => {
        coin.position.y = .52 + (.13 + hover * .17) * Math.sin(2.7 * t);
        coin.rotation.z = t * 1.6;
      });
      break;
    }
    case 'recognition': {
      box('#4c90ff', 1.7, 1.7, .39, 0, 0, 0, .2);
      bust(0, .06, .21, white, 1.05);
      const scan = box('#28efc3', 1.83, .075, .11, 0, 0, .61);
      animate.push(t => { scan.position.y = .6 * Math.sin(2.1 * t); });
      break;
    }
    case 'havana': {
      box('#f967a6', 1.94, 1.16, .34, 0, 0, 0, .17);
      for (let i = -2; i <= 2; i++) box(white, .064, .13, .06, .48, i * .2, .19);
      const star = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? .195 : .375;
        return new Vector3(-.22 + r * Math.sin(i * tau / 10), r * Math.cos(i * tau / 10), .225);
      });
      part(new TubeGeometry(new CatmullRomCurve3(star, true), 60, .067, 8, true), '#ffe08a', 0, 0, 0);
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
      animate.push((t,h) => {
        pencil.position.y = -.04 + Math.sin(1.85*t)*(.055 + .08*h);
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
      group.add(new Mesh(geometry, new MeshPhongMaterial({ vertexColors: true, side: DoubleSide, shininess: 16 })));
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
      }
      break;
    }
    case 'browser': {
      box('#7445db',1.9,1.54,.28,0,0,0,.14);
      box(ink,1.68,1.02,.05,0,-.125,.15);
      [gold,mint,'#ff7791'].forEach((color,i)=>ball(color,.068,-.68+i*.2,.558,.15));
      for (const side of [-1,1]) for (const half of [-1,1]) {
        box(white,.085,.32,.055,.38*side,-.12+half*.1,.2).rotation.z = .84*half*side;
      }
      box(mint,.075,.64,.06,0,-.12,.21).rotation.z = -.36;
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
