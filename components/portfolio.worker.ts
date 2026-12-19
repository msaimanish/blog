import { createAtlas, type AtlasOptions, type Frame, type Tile } from './portfolioAtlas';

let render: (frame: Frame) => void;
self.onmessage = ({ data }: MessageEvent<AtlasOptions | Frame>) => {
  if ('models' in data) {
    const { size } = data;
    const surface = new OffscreenCanvas(1, 1);
    surface.addEventListener('webglcontextlost', () => self.postMessage(null));
    const atlas = createAtlas(surface, data);
    const tile = new OffscreenCanvas(size, size);
    const ctx = tile.getContext('2d')!;
    // Warm the shaders and the first tile while the reader is still in the hero.
    atlas.draw({ elapsed: 0, poses: [{ index: 0, dx: 0, dy: 0, hover: 0, entry: 0 }] }, (_, x, y) => {
      ctx.drawImage(surface, x, y, size, size, 0, 0, size, size);
      tile.transferToImageBitmap().close();
    });
    render = frame => {
      const results: Tile[] = [];
      atlas.draw(frame, (index, x, y) => {
        ctx.drawImage(surface, x, y, size, size, 0, 0, size, size);
        results.push({ index, bitmap: tile.transferToImageBitmap() });
      });
      self.postMessage(results, { transfer: results.map(t => t.bitmap) });
    };
  } else {
    render(data);
  }
};
