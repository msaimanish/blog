import type { Frame, Pose, Tile } from './portfolioAtlas';

export function mount(controller: AbortController) {
  const { signal } = controller;
  const projects = Array.from(document.querySelectorAll<HTMLCanvasElement>('[data-model]'));
  if (!projects.length) return;
  const size = projects.some(canvas => canvas.closest('.page-art'))
    ? 480 : Math.min(210, Math.ceil(132 * window.devicePixelRatio));
  const options = { size, models: projects.map(canvas => canvas.dataset.model!) };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, last = 0, elapsed = 0;
  const tiles = projects.map((canvas, index) => {
    canvas.width = canvas.height = size;
    const host = canvas.closest<HTMLElement>('.project-card, .post-card, .page-art, .reading-head')!;
    const tile = { wrapper: canvas.parentElement!, ctx: canvas.getContext('2d'), index,
      visible: false, dx: 0, dy: 0, active: 0, hover: 0 };
    host.addEventListener('pointermove', e => {
      const rect = host.getBoundingClientRect();
      tile.dx = (e.clientX - rect.left) / rect.width - .5;
      tile.dy = (e.clientY - rect.top) / rect.height - .5;
      tile.active = 1;
    }, { signal });
    host.addEventListener('pointerleave', () => { tile.active = 0; }, { signal });
    host.addEventListener('focusin', () => { tile.active = 1; }, { signal });
    host.addEventListener('focusout', () => { tile.active = 0; }, { signal });
    return tile;
  });

  function paint(index: number, source: CanvasImageSource, x = 0, y = 0) {
    const { ctx, wrapper } = tiles[index];
    if (!ctx) return;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(source, x, y, size, size, 0, 0, size, size);
    if (!wrapper.dataset.ready) wrapper.dataset.ready = 'true';
  }

  let render: ((data: Frame) => void) | undefined;
  let busy = false, pending = false;
  function draw(now: number) {
    frame = 0;
    if (!render || document.hidden || !tiles.some(t => t.visible)) return;
    // At most one outstanding worker frame, including during rapid scrolling.
    if (busy) { pending = true; return; }
    const dt = Math.min(.08, (now - last) / 1000);
    if (!motion.matches && dt < .032) { wake(); return; }
    last = now;
    if (!motion.matches) elapsed += dt;
    const poses: Pose[] = [];
    for (const tile of tiles) {
      if (!tile.visible) continue;
      tile.hover = motion.matches ? 0 : tile.hover + (tile.active - tile.hover) * .25;
      const { index, dx, dy, hover } = tile;
      const top = tile.wrapper.getBoundingClientRect().top;
      const entry = motion.matches ? 0 : Math.min(1, Math.max(0, (top / innerHeight - .65) / .35));
      poses.push({ index, dx, dy, hover, entry });
    }
    render({ elapsed, poses });
    if (!motion.matches) wake();
  }
  function wake() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const tile = tiles.find(t => t.ctx?.canvas === entry.target);
      if (tile) tile.visible = entry.isIntersecting;
    }
    wake();
  }, { rootMargin: '90px' });
  projects.forEach(canvas => observer.observe(canvas));
  document.addEventListener('visibilitychange', wake, { signal });
  motion.addEventListener('change', wake, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    for (const tile of tiles) delete tile.wrapper.dataset.ready;
  }, { once: true });

  let localStarted = false;
  async function localRenderer() {
    if (localStarted || signal.aborted) return;
    localStarted = true;
    busy = false;
    render = undefined;
    try {
      const { createAtlas } = await import('./portfolioAtlas');
      if (signal.aborted) return;
      const surface = document.createElement('canvas');
      const atlas = createAtlas(surface, options);
      surface.addEventListener('webglcontextlost', () => controller.abort(), { signal });
      signal.addEventListener('abort', atlas.dispose, { once: true });
      render = data => atlas.draw(data, (i, x, y) => paint(i, surface, x, y));
      wake();
    } catch {
      controller.abort();
    }
  }

  if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') {
    void localRenderer();
    return;
  }
  try {
    const worker = new Worker(new URL('./portfolio.worker.ts', import.meta.url));
    signal.addEventListener('abort', () => worker.terminate(), { once: true });
    function fallback() {
      worker.onmessage = worker.onerror = null;
      worker.terminate();
      void localRenderer();
    }
    worker.onerror = e => { e.preventDefault(); fallback(); };
    worker.onmessage = ({ data }: MessageEvent<Tile[] | null>) => {
      if (!data) { fallback(); return; }
      for (const { index, bitmap } of data) {
        paint(index, bitmap);
        bitmap.close();
      }
      busy = false;
      if (pending) { pending = false; wake(); }
    };
    worker.postMessage(options);
    render = data => { busy = true; worker.postMessage(data); };
  } catch {
    void localRenderer();
  }
}
