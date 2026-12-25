import { BackSide, Color, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, PlaneGeometry, DoubleSide } from 'three';

type Box = [color: string, power: number, w: number, h: number, x: number, y: number, z: number];
// Each world is lit by its own softboxes, so its objects reflect the place they stand in.
const SETS: Record<string, { room: string; boxes: Box[] }> = {
  cortex: { room: '#1b1530', boxes: [['#fff6ee', 9, 7, 3, 3, 9, 6], ['#ffffff', 4, 1.5, 9, -9, 3, 5], ['#8a5cff', 10, 5, 8, -10, 0, -5], ['#3ff0cf', 8, 5, 8, 11, 1, -3], ['#ff9f6a', 2.5, 9, 2, 0, -9, 4]] },
  work: { room: '#120a2c', boxes: [['#f4ecff', 11, 5, 3, 2, 10, 5], ['#ffffff', 5, 1.2, 9, -9, 2, 6], ['#7a4dff', 14, 16, 4, 0, 2, -11], ['#ff8ad0', 6, 3, 7, 11, 1, -2], ['#3f2bd0', 3, 12, 5, 0, -9, 0]] },
  about: { room: '#2a1024', boxes: [['#fff0da', 8, 5, 3, 3, 10, 5], ['#ff9a4a', 18, 14, 3, 0, 1, -11], ['#ff5f7a', 7, 4, 8, -11, 1, -3], ['#8f6cff', 6, 5, 8, 11, 3, 3], ['#5a2468', 3, 12, 5, 0, -9, 0]] },
  toolkit: { room: '#04141c', boxes: [['#eafffb', 10, 5, 3, -3, 10, 5], ['#34debc', 12, 4, 9, -11, 1, -4], ['#5b8dff', 10, 4, 9, 11, 1, -4], ['#ffffff', 4, 1.2, 8, 8, 3, 7], ['#9160ff', 4, 10, 3, 0, -9, 2]] },
  milestones: { room: '#1c0b0c', boxes: [['#fff3dc', 13, 5, 3, 3, 10, 5], ['#ffb04a', 18, 9, 5, 0, 4, -11], ['#ffffff', 5, 1.2, 9, -9, 2, 6], ['#ff4f78', 6, 3, 8, -11, 0, -3], ['#2fd8a8', 6, 3, 8, 11, 0, -2]] },
  notes: { room: '#1d1638', boxes: [['#fff2dc', 9, 6, 4, 4, 10, 5], ['#ffffff', 4, 1.4, 9, -9, 3, 6], ['#8f6cff', 7, 5, 8, -10, 0, -5], ['#ffb37a', 7, 5, 7, 11, 1, -3]] },
  contact: { room: '#4a5a9c', boxes: [['#fff6e4', 7, 7, 5, 5, 10, 3], ['#ffffff', 4, 3, 9, -9, 3, 6], ['#7ea2ff', 3, 6, 8, -10, 0, -5], ['#ffc9a8', 3, 6, 7, 11, 1, -3]] },
};
export function studio(pmrem: PMREMGenerator, name: string) {
  const { room, boxes } = SETS[name] ?? SETS.cortex, scene = new Scene();
  scene.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: room, side: BackSide })));
  for (const [color, power, w, h, x, y, z] of boxes) {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  }
  return pmrem.fromScene(scene, .02).texture;
}
