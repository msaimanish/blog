import { generator, makeBrain, makeMarket, tau, type Point } from './model';

const { sin, cos, min, max, abs, PI } = Math;
const night = ['#8451ff','#9e74ff','#b694ff','#9fafff','#7cd7ff','#54eeff'];
const day = ['#c99aff','#bb9eff','#acc1ff','#8bdbff','#74f5ff','#57ffda'];

// A soft, low-resolution silhouette under the light theme's luminous particles.
// Accumulate coverage in model space so its cost stays fixed on Retina displays.
function makeUnderpaint() {
  const layer = document.createElement('canvas');
  const side = 144, step = 2;
  layer.width = layer.height = side;
  const paint = layer.getContext('2d')!;
  const gradient = paint.createLinearGradient(26, 102, 118, 36);
  gradient.addColorStop(0, '#391078');
  gradient.addColorStop(.48, '#241969');
  gradient.addColorStop(1, '#005f80');
  paint.fillStyle = gradient;
  paint.fillRect(1, 1, side - 2, side - 2);
  const image = paint.getImageData(0, 0, side, side);
  const coverage = new Float32Array(side * side);
  return {
    add(x: number, y: number, z: number) {
      const u = x / step + (side - 1) / 2, v = y / step + (side - 1) / 2;
      const col = Math.floor(u), row = Math.floor(v);
      const dx = u - col, dy = v - row, index = row * side + col;
      const weight = min(1, .3 + max(0, z) * 3);
      coverage[index] += weight * (1 - dx) * (1 - dy);
      coverage[index + 1] += weight * dx * (1 - dy);
      coverage[index + side] += weight * (1 - dx) * dy;
      coverage[index + side + 1] += weight * dx * dy;
    },
    covers(x: number, y: number) {
      const col = Math.floor(x / step + side / 2), row = Math.floor(y / step + side / 2);
      return col >= 0 && col < side && row >= 0 && row < side && image.data[4 * (row * side + col) + 3] > 145;
    },
    render(ctx: CanvasRenderingContext2D) {
      // Soften the contour as the point cloud turns, without blurring the dots.
      const c = coverage;
      for (let i = side + 1; i < c.length - side - 1; i++) {
        const sum = 4 * c[i] + 2 * (c[i-1] + c[i+1] + c[i-side] + c[i+side])
          + c[i-side-1] + c[i-side+1] + c[i+side-1] + c[i+side+1];
        image.data[i * 4 + 3] = 248 * (1 - Math.exp(-sum * .16));
      }
      coverage.fill(0);
      paint.putImageData(image, 0, 0);
      ctx.globalAlpha = 1;
      const size = side * step;
      ctx.drawImage(layer, -size / 2, -size / 2, size, size);
    },
  };
}

function sceneScale(width: number, height: number) {
  return min(width / 428, height / 252);
}

export function scenePointer(canvas: HTMLCanvasElement, e: PointerEvent) {
  const rect = canvas.getBoundingClientRect();
  const scale = sceneScale(rect.width, rect.height);
  return {
    x: (e.clientX - rect.left - rect.width / 2) / scale,
    y: (e.clientY - rect.top - rect.height / 2) / scale,
  };
}

function aura(color: string) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const ctx = sprite.getContext('2d')!;
  const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, color);
  g.addColorStop(.18, color + '85');
  g.addColorStop(.45, color + '31');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return sprite;
}

export function createScene(ctx: CanvasRenderingContext2D) {
  const { points, nodes } = makeBrain();
  const market = makeMarket(nodes);
  const random = generator(76);
  const clouds = ['#7251ff', '#9682ff', '#51cfff', '#34e9bf', '#ff719a'].map(aura);
  const stars = Array.from({length: 240}, () => ({
    x: (random() - .5) * 494, y: (random() - .5) * 280, s: random() ** 3 * 1.15 + .22,
  }));
  let time = 0, offset = 0, shockTime = -10, direction = 1, signalPhase = 0;
  let origin = { x: 0, y: 0 };
  const view = { dark: false, scroll: 0, yaw: -.42, pitch: .17, volatility: 40, hover: null as {x: number; y: number} | null };
  const pointer = { x: 0, y: 0, strength: 0 };
  const projected = nodes.map(() => ({ x: 0, y: 0, z: 0, intensity: 0 }));
  let underpaint: ReturnType<typeof makeUnderpaint> | undefined;

  function glow(x: number, y: number, size: number, color: number, alpha: number) {
    ctx.globalAlpha = min(1, alpha);
    ctx.drawImage(clouds[color], x - size, y - size, 2 * size, 2 * size);
  }
  function dot(x: number, y: number, r: number, color: string, alpha: number) {
    ctx.globalAlpha = min(1, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }
  function draw(dt: number) {
    const { width, height } = ctx.canvas;
    if (!width || !height) return;
    const { dark } = view;
    const colors = dark ? night : day;
    const mint = dark ? '#4affd6' : '#008c79', rose = dark ? '#ff719a' : '#d72868';
    time += dt;
    const elapsed = time - shockTime;
    const energy = max(0, 1 - elapsed / 2.6);
    const vol = view.volatility / 100;
    signalPhase += dt * (.46 + vol + energy);
    if (view.hover) {
      pointer.x = view.hover.x;
      pointer.y = view.hover.y;
    }
    pointer.strength += ((view.hover ? 1 : 0) - pointer.strength) * (1 - Math.exp(-14 * dt));
    offset += dt * (1.3 + vol * 1.7 + 10 * energy);
    while (offset >= 1) {
      market.advance();
      offset--;
    }
    const scale = sceneScale(width, height);
    ctx.setTransform(scale, 0, 0, scale, width / 2, height / 2);
    ctx.clearRect(-width / scale, -height / scale, 2 * width / scale, 2 * height / scale);
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (const { x, y, s } of stars) {
      ctx.globalAlpha = .38 + .24 * sin(time * 1.6 + x);
      ctx.fillStyle = dark ? '#a9baff' : '#7852c7';
      ctx.fillRect(x, y, s, s);
    }

    const yaw = view.yaw + view.scroll * 1.24 + .28 * sin(time * .25);
    const pitch = view.pitch + view.scroll * .33 + .04 * sin(time * .46);
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
    const pulse = (x: number, y: number) => {
      if (!energy) return 0;
      const d = Math.sqrt((x - origin.x)**2 + (y - origin.y)**2);
      return max(0, 1 - abs(d - elapsed * 186) / 41) * energy;
    };
    // The price tape runs from the rear, around the viewer and back again.
    // Render the far half first, fading into the silhouette of the brain.
    const tilt = -.26 + .07 * sin(view.yaw + .42);
    const depth = .34 + .105 * sin(view.pitch - .17);
    function orbit(front: boolean) {
      const left = front ? -PI / 2 : PI / 2;
      ctx.save();
      ctx.translate(0, 6);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.ellipse(0, 0, 176, 176 * depth, 0, left + PI / 2, left + 1.5 * PI);
      ctx.lineWidth = .55;
      ctx.strokeStyle = dark ? '#ac9aff' : '#6741c8';
      ctx.globalAlpha = front ? .45 : .19;
      ctx.stroke();
      const count = market.candles.length;
      market.candles.forEach(({open, close, wick}, i) => {
        const a = (i - offset) * tau / count - PI;
        const z = cos(a);
        if ((z >= 0) !== front) return;
        const x = 176 * sin(a), y = 176 * z * depth;
        const gain = 300 * vol;
        const wave = direction * 37 * energy * sin(a * 5 - elapsed * 9);
        // Softly compress extreme prices near the edge of the viewport.
        const baseline = x * sin(tilt) + y * cos(tilt) + 6;
        const project = (price: number) => {
          const delta = wave - gain * price;
          const room = 116 - Math.sign(delta) * baseline;
          return y + room * Math.tanh(delta / room);
        };
        const top = project(max(open, close));
        const length = max(1.7, project(min(open, close)) - top);
        const high = project(max(open, close) + wick);
        const low = project(min(open, close) - wick * .85);
        const w = 1.6 + 3.4 * abs(z);
        const middle = top + length / 2;
        const overBrain = !dark && front && underpaint?.covers(
          x * cos(tilt) - middle * sin(tilt), x * sin(tilt) + middle * cos(tilt) + 6,
        );
        const color = !vol ? '#ae9fe8' : close > open
          ? (overBrain ? '#4affd6' : mint)
          : (overBrain ? '#ff719a' : rose);
        const alpha = front ? .66 + .34 * z : .08 + .58 * (1 + z) ** 3;
        glow(x, middle, 8 + length * .6, close > open ? 3 : 4, alpha * .32);
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * .85;
        ctx.fillRect(x - .47, high, .94, low - high);
        ctx.globalAlpha = alpha;
        ctx.fillRect(x - w / 2, top, w, length);
      });
      ctx.restore();
    }
    orbit(false);
    glow(-42, -13, 126, 0, dark ? .39 : .19);
    glow(60, -8, 118, 2, dark ? .29 : .18);

    // Orthographic projection, in hundredths of the model radius.
    function transform(p: Point, out: Point) {
      const d = p.z * cy - p.x * sy;
      out.x = 100 * (p.x * cy + p.z * sy);
      out.y = 100 * (p.y * cp + d * sp) - 5;
      out.z = d * cp - p.y * sp;
      if (pointer.strength < .01 || out.z < -.14) return 0;
      const dx = pointer.x - out.x, dy = pointer.y - out.y;
      const pull = max(0, 1 - (dx * dx + dy * dy) / 2304) ** 2 * pointer.strength;
      out.x += dx * pull * .36;
      out.y += dy * pull * .36;
      return pull;
    }
    const screen = { x: 0, y: 0, z: 0 };
    if (!dark) {
      underpaint ??= makeUnderpaint();
      for (const p of points) {
        transform(p, screen);
        if (screen.z < -.14) continue;
        const scale = 1 + pulse(screen.x, screen.y) * .05;
        underpaint.add(screen.x * scale, screen.y * scale, screen.z);
      }
      underpaint.render(ctx);
    }
    for (const p of points) {
      const pull = transform(p, screen);
      const { x, y, z } = screen;
      if (z < -.14) continue;
      const wave = pulse(x, y);
      const brightness = p.light * min(1, .37 + 1.4 * z) + pull * .15;
      const size = .55 + .65 * brightness + wave * .22;
      ctx.globalAlpha = min(1, .04 + (dark ? .7 : .86) * brightness + wave * .15);
      ctx.fillStyle = wave > .22 ? rose : colors[max(0, min(5, Math.floor(3 + (x - .48 * y) / 39)))];
      ctx.fillRect(x + x * wave * .05, y + y * wave * .05, size, size);
    }
    projected.forEach((p, i) => {
      const hover = transform(nodes[i], p);
      p.intensity = abs(market.activity[i]) * (.45 + vol * .75) + pulse(p.x, p.y) + hover;
    });
    ctx.lineWidth = .62;
    ctx.strokeStyle = dark ? '#a5c5ff' : '#afdaff';
    projected.forEach((p, i) => {
      if (p.z < -.1) return;
      for (const {j} of market.neurons[i].links) {
        if (j < i) continue;
        const q = projected[j];
        ctx.globalAlpha = min(.9, .17 + .3 * p.intensity);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(q.x, q.y);
        ctx.stroke();
        if ((i + j) % 9 === 0) {
          const t = (signalPhase + i * .618) % 1;
          dot(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, 1.05, '#fffaff', .94);
        }
      }
      const r = .6 + p.intensity * 1.5 + (i % 5 === 0 ? .7 : 0);
      glow(p.x, p.y, r * 6, p.x < 0 ? 1 : 2, .72);
      if (!dark) dot(p.x, p.y, r + .75, p.x > 0 ? '#38f8ff' : '#ac8bff', .9);
      dot(p.x, p.y, r, '#f0faff', .94);
    });
    ctx.globalCompositeOperation = 'source-over';
    orbit(true);
    ctx.globalAlpha = 1;
  }
  return {
    view, draw,
    shock(at = { x: 0, y: 0 }) {
      shockTime = time;
      origin = at;
      direction *= -1;
      market.advance(direction * .5);
    },
  };
}
