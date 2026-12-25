import { Box3, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, Vector3, type BufferGeometry, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import type { Model } from './miniatures';

const tau = Math.PI * 2, white = '#fffaff';
/** One full turn after a tap, slowing into place. */
const round = (since: number, long: number) => (1 - (1 - Math.min(1, since / long)) ** 3) * tau;
const bump = (since: number, wait: number, long: number) => { const x = (since - wait) / long; return x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0; };

/** A logo's outline, cut from a solid slab. It is as wide as `size` and stands centred on the origin. */
function cut(d: string, view: number, depth: number, size = 2) {
  const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`), k = size / view, bevel = .022 / k;
  const g = new ExtrudeGeometry(paths.flatMap(p => p.toShapes()), { depth: depth / k - bevel * 2, bevelThickness: bevel, bevelSize: bevel * .6, bevelOffset: -bevel * .6, bevelSegments: 3, curveSegments: 14 });
  // Drawings count downwards, the scene upwards.
  return g.translate(-view / 2, -view / 2, -depth / k / 2 + bevel).rotateX(Math.PI).scale(k, k, k);
}
const solid = (g: BufferGeometry, color: string, rough = .34, gloss = 1) => new Mesh(g, new MeshPhysicalMaterial({ color, roughness: rough, clearcoat: gloss, clearcoatRoughness: .12, envMapIntensity: .75 * gloss, emissive: color, emissiveIntensity: .05 }));
const tile = (color: string) => solid(new RoundedBoxGeometry(2, 2, .4, 6, .19), color);

const CAT = 'M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z';
const WING = 'M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308z';

type Build = (add: <T extends Object3D>(o: T) => T) => Model['animate'][number];
/** The places to find Manish online, each as its own object with its own answer to a tap. */
const platforms: Record<string, Build> = {
  // A heavy coin that flips.
  GitHub: add => {
    const coin = add(new Group());
    coin.add(solid(new CylinderGeometry(.965, .965, .3, 72).rotateX(Math.PI / 2), white), solid(cut(CAT, 16, .44), '#0a0812', .6, .16)) // a large flat face would mirror the lights and turn grey;
    return (_, hover, s) => { coin.rotation.y = round(s, 1.4) + .12 * hover; };
  },
  // The dot of the i hops, and the n stretches after it.
  LinkedIn: add => {
    add(tile('#0a66c2'));
    const stem = add(solid(cut('M7.119 20.452H3.555V9h3.564z', 24, .56, 1.9), white)), dot = add(solid(cut('M5.337 7.433a2.063 2.063 0 1 1 0-4.128 2.063 2.063 0 0 1 0 4.128z', 24, .56, 1.9), white));
    const n = add(solid(cut('M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286z', 24, .56, 1.9), white));
    return (_, hover, s) => { dot.position.y = .5 * bump(s, 0, .55) + .06 * hover; dot.position.z = .3 * bump(s, 0, .55); stem.scale.z = 1 + 1.2 * bump(s, .1, .5); n.scale.z = 1 + 1.6 * bump(s, .22, .6); };
  },
  // The letter spins inside its tile.
  X: add => {
    add(tile('#17151f'));
    const x = add(solid(cut('M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z', 24, .56, 1.28), white));
    return (_, hover, s) => { x.rotation.z = -round(s, 1.2); x.scale.z = 1 + .3 * hover + 1.4 * bump(s, 0, 1); };
  },
  // A butterfly: two wings on one hinge.
  Bluesky: add => {
    const left = add(new Group()), right = add(new Group()), wing = solid(cut(WING, 24, .3, 2.1), '#1c8bff', .28), twin = wing.clone();
    twin.rotation.y = Math.PI; left.add(wing); right.add(twin);
    return (t, hover, s) => { const beat = .16 + .1 * Math.sin(t * 2.2) + .22 * hover * (.5 + .5 * Math.sin(t * 7)) + .62 * Math.exp(-s * 1.3) * (.5 - .5 * Math.cos(s * 15)); left.rotation.y = beat; right.rotation.y = -beat; };
  },
  // The nut turns around its letter.
  DevPost: add => {
    const nut = add(solid(cut('M6.002 1.61L0 12.004 6.002 22.39h11.996L24 12.004 17.998 1.61z', 24, .42, 2.1), '#00566f'));
    const d = add(solid(cut('M7.595 5.694h3.947c3.605 0 6.276 1.695 6.276 6.31 0 4.436-3.21 6.302-6.456 6.302H7.595zM10.112 8.143v7.714h1.241c2.646 0 3.862-1.55 3.862-3.861.009-2.569-1.096-3.853-3.767-3.853z', 24, .58, 2.1), white));
    return (_, hover, s) => { nut.rotation.z = -round(s, 1.5) + .1 * hover; d.scale.z = 1 + .2 * hover + .9 * bump(s, .1, .9); };
  },
};

export function platform(name: string): Model {
  const root = new Group(), inner = new Group(); root.add(inner);
  const animate = [platforms[name](o => { inner.add(o); return o; })];
  inner.position.sub(new Box3().setFromObject(inner).getCenter(new Vector3()));
  return { root, animate };
}
export const hasPlatform = (name: string) => name in platforms;
