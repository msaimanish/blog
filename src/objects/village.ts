import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import type { Model } from './miniatures';

/** A handful of houses around a square, whose windows light, and roofs jump, one after another, the way a rumour travels. */
export function village(): Model {
  const root = new Group(), wall = new MeshStandardMaterial({ color: '#efe6ff', roughness: .7 }), roof = new MeshStandardMaterial({ color: '#8f6cf5', roughness: .6 }), snow = new MeshStandardMaterial({ color: '#fffaff', roughness: .8 });
  const put = (g: BufferGeometry, m: MeshStandardMaterial, x: number, y: number, z: number, turn = 0, into = root) => { const o = new Mesh(g, m); o.position.set(x, y, z); o.rotation.y = turn; into.add(o); };
  put(new CylinderGeometry(1.15, 1.25, .16, 28), snow, 0, -.5, 0);
  const homes = [[-.55, .35, .5, .3], [.5, .42, .62, -.35], [-.1, -.5, .8, .1], [.66, -.36, .46, .5], [-.72, -.42, .44, -.4]].map(([x, z, h, turn]) => {
    const house = new Group(); root.add(house);
    put(new BoxGeometry(.44, h, .4), wall, x, h / 2 - .42, z, turn, house); put(new ConeGeometry(.42, .34, 4), roof, x, h - .25, z, turn + Math.PI / 4, house);
    const glow = new MeshStandardMaterial({ color: '#4a2c12', emissive: '#ffb14a', emissiveIntensity: 0 });
    put(new BoxGeometry(.13, .15, .42), glow, x, h * .5 - .42, z, turn, house); return { house, glow };
  });
  return { root, animate: [(t, hover, since) => homes.forEach(({ house, glow }, i) => {
    const told = since < 5 ? Math.min(1, Math.max(0, since * 2.4 - i * .7)) : 0, hush = .55 + .45 * Math.sin(t * .8 + i * 2.1);
    const hop = since * 4 - i * 1.1; house.position.y = hop > 0 && hop < 2 ? .22 * Math.sin(hop / 2 * Math.PI) : 0;
    glow.emissiveIntensity = .35 + .5 * hush + .5 * hover + 1.6 * told;
  })] };
}
