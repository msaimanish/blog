'use client';

import { useEffect, useRef } from 'react';
import { Play } from 'lucide-react';

const samples = Array.from({ length: 40 }, (_, i) => {
  const t = (i / 39 - .5) * 5;
  return { t, target: Math.sin(1.4 * t + .3) };
});

// Coordinates span the frequency and phase of a sinusoidal neuron.
function loss(x: number, z: number) {
  let total = 0;
  for (const { t, target } of samples) {
    const residual = Math.sin((1.4 + 2.1 * x) * t + 3.4 * z) - target;
    total += residual * residual;
  }
  return total / samples.length;
}

const grid = 40;
const vertices = Array.from({ length: (grid + 1) ** 2 }, (_, i) => {
  const x = (i % (grid + 1)) / grid * 2 - 1;
  const z = Math.floor(i / (grid + 1)) / grid * 2 - 1;
  return { x, z, h: loss(x, z) };
});
const faces = Array.from({ length: grid * grid }, (_, i) => {
  const a = i + Math.floor(i / grid);
  const corners = [a, a + 1, a + grid + 2, a + grid + 1];
  const h = corners.reduce((sum, k) => sum + vertices[k].h, 0) / 4;
  const slope = vertices[a].h - vertices[a + grid + 1].h;
  const warmth = Math.min(1, h / 2);
  const hue = 166 + warmth * 165;
  return { corners, fill: `hsl(${hue} 70% ${32 + 28 * warmth + 45 * slope}%)` };
});
const starts = [[.51,.66], [-.24,-.74], [.86,-.32], [-.65,.48]];

function descent(start: number[]) {
  let [x, z] = start;
  const path = [{ x, z, h: loss(x, z) }];
  for (let i = 0; i < 100; i++) {
    const e = .0001;
    const dx = (loss(x + e, z) - loss(x - e, z)) / (2 * e);
    const dz = (loss(x, z + e) - loss(x, z - e)) / (2 * e);
    if (Math.hypot(dx, dz) < .003) break;
    x = Math.max(-1, Math.min(1, x - .033 * dx));
    z = Math.max(-1, Math.min(1, z - .033 * dz));
    path.push({ x, z, h: loss(x, z) });
  }
  return path;
}

export default function LossLandscape() {
  const surface = useRef<HTMLCanvasElement>(null);
  const error = useRef<HTMLOutputElement>(null);
  const run = useRef<() => void>(() => {});

  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let yaw = -.68, pitch = .48, width = 0, height = 0, density = 1;
    let trial = 0, step = 0, frame = 0;
    let last: number | undefined;
    let path = descent(starts[trial]);
    let active: { id: number; x: number; y: number } | null = null;

    function draw() {
      if (!ctx || !width || !height) return;
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width / 3.05, height / 2.35);
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const project = ({ x, z, h }: typeof vertices[number]) => {
        const depth = x * sin + z * cos;
        return {
          x: width / 2 + (x * cos - z * sin) * scale,
          y: height * .53 + (depth * Math.sin(pitch) - (h - .95) * .77 * Math.cos(pitch)) * scale,
          depth,
        };
      };
      const screen = vertices.map(project);
      const sorted = faces.slice().sort((a, b) => screen[a.corners[0]].depth - screen[b.corners[0]].depth);
      ctx.lineWidth = .65;
      ctx.strokeStyle = '#cbd7ff68';
      for (const { corners, fill } of sorted) {
        ctx.beginPath();
        corners.forEach((k, i) => {
          const p = screen[k];
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
      }
      const end = Math.min(Math.floor(step), path.length - 1);
      ctx.beginPath();
      for (let i = 0; i <= end; i++) {
        const p = project(path[i]);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.lineWidth = 2.3;
      ctx.strokeStyle = '#ffefae';
      ctx.stroke();
      const tip = project(path[end]);
      ctx.fillStyle = '#35221c';
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      if (error.current) error.current.value = path[end].h.toFixed(3);
    }
    function tick(now: number) {
      const elapsed = last === undefined ? 0 : Math.max(0, now - last);
      step = Math.min(path.length - 1, step + elapsed / 43);
      last = now;
      draw();
      if (step < path.length - 1) frame = requestAnimationFrame(tick);
    }
    run.current = () => {
      cancelAnimationFrame(frame);
      path = descent(starts[trial++ % starts.length]);
      step = motion.matches ? path.length - 1 : 0;
      draw();
      last = undefined;
      if (!motion.matches) frame = requestAnimationFrame(tick);
    };
    function down(e: PointerEvent) {
      if (!canvas || active || e.button !== 0) return;
      active = { id: e.pointerId, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    }
    function move(e: PointerEvent) {
      if (active?.id !== e.pointerId) return;
      yaw += (e.clientX - active.x) * .013;
      pitch = Math.max(.18, Math.min(1, pitch + (e.clientY - active.y) * .007));
      active = { id: e.pointerId, x: e.clientX, y: e.clientY };
      draw();
    }
    function release(e: PointerEvent) {
      if (active?.id === e.pointerId) active = null;
    }
    function key(e: KeyboardEvent) {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft') yaw -= .15;
      if (e.key === 'ArrowRight') yaw += .15;
      if (e.key === 'ArrowUp') pitch = Math.min(1, pitch + .1);
      if (e.key === 'ArrowDown') pitch = Math.max(.18, pitch - .1);
      draw();
    }
    const resize = new ResizeObserver(() => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      density = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      draw();
    });
    resize.observe(canvas);
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('lostpointercapture', release);
      canvas.removeEventListener('keydown', key);
    };
  }, []);
  return (
    <figure className="loss-study">
      <figcaption><strong>Loss landscape</strong><span>Sine regression</span></figcaption>
      <canvas ref={surface} tabIndex={0} aria-label="Training error by frequency and phase. Drag or use arrow keys to rotate." />
      <div className="loss-controls">
        <span>Drag to rotate</span>
        <span>MSE <output ref={error} aria-live="off">{loss(starts[0][0], starts[0][1]).toFixed(3)}</output></span>
        <button type="button" onClick={() => run.current()}><Play size={12} aria-hidden="true" /> Run descent</button>
      </div>
    </figure>
  );
}
