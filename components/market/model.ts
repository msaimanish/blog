const { cos, max, sin, sqrt, tanh, PI } = Math;
export const tau = PI * 2;

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export type Point = { x: number; y: number; z: number };
type Sample = Point & { light: number };

function cortex(x: number, y: number, z: number): Sample {
  // Warp the folds in object space so the grooves continue around the lobes.
  const u = x + .09 * sin(8 * y + 3 * z) + .05 * sin(11 * z - 4 * x);
  const v = y + .11 * cos(7 * x - z) + .04 * sin(12 * z + 4 * y);
  const w = z + .08 * sin(6 * y + 4 * x);
  const fold = sin(11 * u + 4 * w) + sin(12 * v - 3 * u) + .85 * cos(11 * w + 2 * v);
  const ridge = 1 - Math.exp(-3.5 * fold * fold);
  const cleft = Math.exp(-160 * z * z);
  const fissure = Math.exp(-115 * (y - .27 + .32 * x + .055 * sin(8 * x)) ** 2) * max(0, 1 - 2 * x * x);
  const radius = .93 + .08 * ridge - .14 * cleft - .1 * fissure;
  const lower = max(0, y);
  return {
    x: 1.13 * x * radius + .06 * y,
    y: .81 * y * radius + .06 * x - .17 * lower * (1 + x) - .15
      - .16 * Math.exp(-22 * (x + .53) ** 2) * lower,
    z: .85 * z * radius,
    light: (.09 + .91 * ridge) * (1 - .88 * cleft) * (1 - .82 * fissure),
  };
}

export function makeBrain() {
  const random = generator(71);
  const points: Sample[] = [];
  function shell(count: number, shape: typeof cortex) {
    // Fibonacci sampling avoids a dense patch at either pole.
    for (let i = 0; i < count; i++) {
      const y = 2 * (i + .5) / count - 1;
      const r = sqrt(1 - y * y), a = i * 2.399963 + .009 * random();
      points.push(shape(r * cos(a), y, r * sin(a)));
    }
  }
  shell(24000, cortex);
  const nodes: Sample[] = [];
  for (const p of points) {
    if (p.light < .65 || random() > .05) continue;
    if (nodes.every(q => (p.x-q.x)**2 + (p.y-q.y)**2 + (p.z-q.z)**2 > .034)) nodes.push(p);
  }

  // The striated cerebellum and the tapering brainstem sit below the cortex.
  shell(3200, (x, y, z) => ({
    x: .51 + x * .425, y: .38 + .29 * y - x * .055, z: z * .52,
    light: .76 + .58 * sin(41 * y + 6 * x),
  }));
  for (let i = 0; i < 1200; i++) {
    const t = random(), a = tau * random(), r = .16 - .086 * t;
    points.push({ x: .06 + .23 * t * t + r * cos(a), y: .32 + .56 * t, z: r * sin(a),
      light: (1.8 - .7 * t) * (.72 + .55 * sin(14 * a + 3 * t)) });
  }
  return { points, nodes };
}

// A small, fixed recurrent network couples synthetic returns to the nodes.
// Each neuron takes feedback from its neighbours and the most recent move.
// The mean response drives the next move, with a restoring force toward zero.
export function makeMarket(nodes: Point[]) {
  const random = generator(128);
  const neurons = nodes.map((p, i) => ({
    input: random() * 1.5 - .32,
    links: nodes.flatMap((q, j) => {
      if (i === j || (p.x-q.x)**2 + (p.y-q.y)**2 + (p.z-q.z)**2 > .105) return [];
      return [{ j, weight: (random() - .42) * .48 }];
    }),
  }));
  let state = nodes.map(() => 0);
  let price = 0;
  function tick(impulse = 0) {
    const open = price;
    const signal = state.reduce((sum, a) => sum + a, 0) / state.length;
    const move = (random() - .5) * .23 + signal * .09 - open * .19 + impulse;
    price = .36 * tanh((open + move) / .36);
    state = neurons.map(({input, links}, i) => {
      const feedback = links.reduce((sum, {j, weight}) => sum + state[j] * weight, 0);
      return tanh(.28 * state[i] + feedback + input * move * 6 + (random() - .5) * .75);
    });
    return { open, close: price, wick: .016 + random() * .065 };
  }
  const candles = Array.from({length: 112}, () => tick());
  return {
    candles, neurons,
    get activity() { return state; },
    advance(impulse = 0) {
      candles.shift();
      candles.push(tick(impulse));
    },
  };
}
