import {
  DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, Scene, WebGLRenderer,
} from 'three';
import { miniature } from './projectModels';

export type Pose = {
  index: number; dx: number; dy: number; hover: number; entry: number;
};
export type AtlasOptions = { size: number; models: string[] };
export type Frame = { elapsed: number; poses: Pose[] };
export type Tile = { index: number; bitmap: ImageBitmap };

// Render the visible miniatures in one WebGL pass. The same scene can run on
// an OffscreenCanvas in a worker or on a detached canvas in older browsers.
export function createAtlas(canvas: HTMLCanvasElement | OffscreenCanvas, { models, size }: AtlasOptions) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer = new WebGLRenderer({ canvas, context: context as WebGL2RenderingContext, alpha: true, antialias: true });
  const columns = Math.ceil(Math.sqrt(models.length));
  const rows = Math.ceil(models.length / columns);
  renderer.setSize(columns * size, rows * size, false);
  const scene = new Scene();
  const camera = new OrthographicCamera(0, columns * 2.8, rows * 2.8, 0, .1, 20);
  camera.position.z = 8;
  scene.add(new HemisphereLight(0xfffaff, 0xc8afff, 1.35));
  const key = new DirectionalLight(0xfff3de, 2.35);
  key.position.set(-3, 5, 4);
  const edge = new DirectionalLight(0xb6faff, 3);
  edge.position.set(3, 2, -2);
  scene.add(key, edge);

  const tiles = models.map((name, i) => {
    const model = miniature(name);
    if (!model) return null;
    const x = i % columns, y = Math.floor(i / columns);
    model.root.position.x = (x + .5) * 2.8;
    scene.add(model.root);
    return { ...model, name, x, y };
  });

  function draw({ elapsed, poses }: Frame, copy: (index: number, x: number, y: number) => void) {
    for (const tile of tiles) if (tile) tile.root.visible = false;
    for (const { index, dx, dy, hover, entry } of poses) {
      const tile = tiles[index];
      if (!tile) continue;
      const { root, name } = tile;
      const time = elapsed + index * 1.7;
      const hero = name === 'plane' || name === 'notebook';
      root.visible = true;
      if (hero) {
        const plane = name === 'plane';
        root.rotation.set(
          (plane ? -.1 : .2) + .12 * Math.cos(time) + dy * hover * .66,
          (plane ? .06 : -.4) + .13 * Math.sin(time) + dx * hover * .95,
          .08 * Math.cos(time * 1.4) + dx * hover * .22,
        );
      } else {
        root.rotation.set(
          .24 + .12 * Math.sin(time * 1.35) + hover * dy + entry * .6,
          -.34 + .23 * Math.sin(time) + hover * dx * 1.65 + entry * (index % 2 ? 1 : -1),
          .08 * Math.cos(time * 1.3),
        );
      }
      root.position.y = (rows - tile.y - .5) * 2.8 + .063 * Math.sin(time * 1.9);
      root.scale.setScalar((hero ? 1.12 : 1.06) + hover * .06);
      for (const act of tile.animate) act(time, hover);
    }
    renderer.render(scene, camera);
    for (const { index } of poses) {
      const tile = tiles[index];
      if (tile) copy(index, tile.x * size, tile.y * size);
    }
  }

  function dispose() {
    const resources = new Set<{ dispose(): void }>();
    scene.traverse(obj => {
      if (obj instanceof Mesh) {
        resources.add(obj.geometry);
        resources.add(obj.material);
      }
    });
    resources.forEach(resource => resource.dispose());
    renderer.dispose();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
  }
  return { draw, dispose };
}
