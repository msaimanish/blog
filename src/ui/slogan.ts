import { reduced } from '../engine/shared';

// The classic line is 23.5px tall with a reach of 110px and a lift of 5px. Here they are in ems, so smaller type moves alike.
const REACH = 110 / 23.5, GROW = .24, LIFT = 5 / 23.5;

/**
 * The line under the name moves as it does on the classic site (`classic/components/FluidText.tsx`): letters near
 * the pointer swell and lift, then settle back like liquid. Words stay whole and no letter changes width, so the
 * lines never reflow. The line drifts with the camera and lets the pointer through to the scene, so this follows
 * the pointer over the whole page and asks where the line is while it moves.
 */
export function slogan(p: HTMLElement, showing: () => boolean) {
  const text = p.textContent!, letters: HTMLElement[] = [], line = document.createElement('span'), whole = document.createElement('span');
  line.setAttribute('aria-hidden', 'true'); whole.className = 'sr-only'; whole.textContent = text;
  text.split(' ').forEach((word, i) => {
    const w = document.createElement('span'); w.className = 'word';
    for (const c of word) { const l = document.createElement('span'); l.textContent = c; w.append(l); letters.push(l); }
    line.append(i ? ' ' : '', w);
  });
  p.replaceChildren(line, whole);

  const level = letters.map(() => 0); let spots: { x: number; y: number }[] = [], em = 20, x = -1e4, y = -1e4, frame = 0, last = 0;
  // offsetLeft and offsetTop ignore the swelling, so they can be read once and kept until the line wraps differently.
  const measure = () => { em = parseFloat(getComputedStyle(p).fontSize); spots = letters.map(l => ({ x: l.offsetLeft - p.offsetLeft + l.offsetWidth / 2, y: l.offsetTop - p.offsetTop + l.offsetHeight / 2 })); };
  new ResizeObserver(measure).observe(p); void document.fonts.ready.then(measure);

  const over = (r: DOMRect) => !reduced.matches && showing() && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  const tick = (now: number) => {
    const r = p.getBoundingClientRect(), inside = over(r), ease = 1 - .83 ** Math.min(4, (now - last) / 16.67); let moving = false; last = now;
    letters.forEach((l, i) => {
      const goal = inside ? Math.max(0, 1 - Math.hypot(x - r.left - spots[i].x, y - r.top - spots[i].y) / (REACH * em)) : 0;
      if (!goal && !level[i]) return;
      level[i] += (goal - level[i]) * ease; if (Math.abs(goal - level[i]) > .003) moving = true; else level[i] = goal;
      const t = level[i] * level[i] * (3 - 2 * level[i]); // a soft shoulder
      l.style.transform = t ? `translateY(${(-LIFT * t).toFixed(3)}em) scale(${(1 + GROW * t).toFixed(3)})` : '';
    });
    frame = moving || inside ? requestAnimationFrame(tick) : 0;
  };
  const point = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (!frame && over(p.getBoundingClientRect())) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const away = () => { x = y = -1e4; };
  addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => { if (e.pointerType === 'touch') away(); });
  document.documentElement.addEventListener('pointerleave', away); addEventListener('blur', away);
}
