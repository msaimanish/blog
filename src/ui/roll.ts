import { reduced } from '../engine/shared';

const busy = new WeakMap<Element, number>();
/** Write `text`, its digits tumbling into place from the left. Everything but the digits stays still, so nothing changes width. */
export function roll(el: HTMLElement, text: string, ms = 620) {
  clearInterval(busy.get(el));
  if (reduced.matches || !/\d/.test(text)) { el.textContent = text; return; }
  const chars = [...text], places = chars.flatMap((c, i) => /\d/.test(c) ? [i] : []), start = performance.now();
  const step = () => {
    const done = (performance.now() - start) / ms * (places.length + 2) - 2;
    if (done >= places.length) { clearInterval(id); el.textContent = text; return; }
    el.textContent = chars.map((c, i) => { const k = places.indexOf(i); return k < 0 || k <= done ? c : Math.floor(Math.random() * 10); }).join('');
  };
  const id = window.setInterval(step, 45); busy.set(el, id); step();
}
/** Write at once, and stop anything still tumbling. */
export function set(el: HTMLElement, text: string) { clearInterval(busy.get(el)); if (el.textContent !== text) el.textContent = text; }
