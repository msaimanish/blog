'use client';

import { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Pause, Play, Rotate3d, SlidersHorizontal, Zap } from 'lucide-react';
import { createScene, scenePointer } from './market/render';

export default function MarketCortex() {
  const figure = useRef<HTMLElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ shock: () => void; play: (on: boolean) => void; adjust: (value: number) => void } | null>(null);
  const [volatility, setVolatility] = useState(40);
  const [playing, setPlaying] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [settings, setSettings] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const [canExpand, setCanExpand] = useState(false);

  useEffect(() => {
    if (!settings) return;
    function dismiss(e: PointerEvent) {
      if (!figure.current?.contains(e.target as Node)) setSettings(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [settings]);

  useEffect(() => {
    const ctx = surface.current?.getContext('2d');
    if (!ctx) return;
    const canvas = ctx.canvas;
    const { view, draw, shock } = createScene(ctx);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let running = !motion.matches, visible = false, last = 0, frame = 0;
    let spin = 0;
    function setTheme() {
      view.dark = document.documentElement.dataset.theme === 'dark';
      draw(0);
    }
    const theme = new MutationObserver(setTheme);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    setTheme();
    let drag: { id: number; x: number; y: number; time: number; moved: boolean } | null = null;

    function tick(now: number) {
      frame = 0;
      if (!running || !visible) return;
      if (drag || !last || now - last >= 1000 / 36) {
        const dt = last ? Math.min(.08, (now - last) / 1000) : 0;
        if (!drag) {
          view.yaw += spin * dt;
          const target = motion.matches || document.fullscreenElement ? 0 : Math.min(1, Math.max(0, scrollY / innerHeight));
          view.scroll += (target - view.scroll) * (1 - Math.exp(-8 * dt));
          spin *= Math.exp(-5 * dt);
        }
        draw(dt);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    function schedule() {
      last = 0;
      if (running && visible && !frame) frame = requestAnimationFrame(tick);
    }
    function play(on: boolean) {
      running = on;
      spin = 0;
      setPlaying(on);
      schedule();
    }
    function resetMotion() { play(!motion.matches); }
    function onFullscreen() { setFullscreen(document.fullscreenElement === figure.current); }
    setCanExpand(document.fullscreenEnabled);
    resetMotion();
    function trigger(at?: {x: number; y: number}) {
      shock(at);
      window.dispatchEvent(new Event('market-shock'));
      // Show one still of the ripple when motion is disabled.
      draw(running ? 0 : .24);
    }
    controls.current = {
      play, shock: () => trigger(),
      adjust(value) { view.volatility = value; draw(0); },
    };
    function rotate(x: number, y: number) {
      view.yaw += x;
      view.pitch = Math.max(-.85, Math.min(1.18, view.pitch + y));
      if (!running) draw(0);
    }
    function down(e: PointerEvent) {
      if (drag || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: false };
      spin = 0;
      canvas.setPointerCapture(e.pointerId);
      view.hover = null;
    }
    function move(e: PointerEvent) {
      if (!drag) {
        if (e.pointerType === 'mouse') view.hover = scenePointer(canvas, e);
        return;
      }
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 4) return;
      const speed = 5 / canvas.clientWidth;
      const velocity = dx * speed * 1000 / Math.max(8, e.timeStamp - drag.time);
      spin = Math.max(-4, Math.min(4, velocity));
      drag = { ...drag, x: e.clientX, y: e.clientY, time: e.timeStamp, moved: true };
      rotate(dx * speed, dy * speed);
    }
    function release(e: PointerEvent) {
      if (drag?.id !== e.pointerId) return;
      if (!drag.moved && e.type === 'pointerup') trigger(scenePointer(canvas, e));
      if (!running || e.timeStamp - drag.time > 70 || e.type !== 'pointerup') spin = 0;
      drag = null;
    }
    function leave() { view.hover = null; }
    function key(e: KeyboardEvent) {
      switch (e.key) {
        case 'ArrowLeft': rotate(-.2, 0); break;
        case 'ArrowRight': rotate(.2, 0); break;
        case 'ArrowUp': rotate(0, .13); break;
        case 'ArrowDown': rotate(0, -.13); break;
        case 'Enter': trigger(); break;
        case ' ': play(!running); break;
        default: return;
      }
      e.preventDefault();
    }
    const resize = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      draw(0);
    });
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    });
    resize.observe(canvas);
    intersection.observe(canvas);
    const listeners = new AbortController();
    const { signal } = listeners;
    motion.addEventListener('change', resetMotion, {signal});
    document.addEventListener('fullscreenchange', onFullscreen, {signal});
    canvas.addEventListener('pointerdown', down, {signal});
    canvas.addEventListener('pointermove', move, {signal});
    canvas.addEventListener('pointerup', release, {signal});
    canvas.addEventListener('lostpointercapture', release, {signal});
    canvas.addEventListener('pointerleave', leave, {signal});
    canvas.addEventListener('keydown', key, {signal});
    return () => {
      controls.current = null;
      listeners.abort();
      theme.disconnect();
      resize.disconnect();
      intersection.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <figure ref={figure} className="market" aria-label="Market Cortex"
      onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setSettings(false); }}
      onKeyDown={e => {
        if (settings && e.key === 'Escape') {
          setSettings(false);
          toggle.current?.focus();
        }
      }}>
      <canvas ref={surface} tabIndex={0} onPointerDown={() => setSettings(false)}
        aria-label="3D neural network with simulated market candles. Drag or use arrow keys to rotate. Tap or press Enter for a shock. Space pauses or plays." />
      <figcaption>
        <span className="market-hint"><Rotate3d size={15} /> Drag to rotate · Tap to shock</span>
        <button ref={toggle} type="button" aria-label="Market Cortex settings" title="Market Cortex settings"
          aria-expanded={settings} aria-controls="market-settings" onClick={() => setSettings(!settings)}>
          <SlidersHorizontal size={15} />
        </button>
        <button type="button" aria-label={playing ? 'Pause simulation' : 'Play simulation'}
          onClick={() => controls.current?.play(!playing)}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>
        {canExpand && <button type="button" aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          onClick={() => fullscreen ? document.exitFullscreen() : figure.current?.requestFullscreen()}>
          {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>}
        <div id="market-settings" className="market-controls" hidden={!settings && !fullscreen}>
          <div className="market-title">Market Cortex <span>{playing ? 'Simulation' : 'Paused'}</span></div>
          <label>
            Volatility
            <input type="range" value={volatility} aria-valuetext={volatility + '%'}
              onChange={e => {
                setVolatility(e.target.valueAsNumber);
                controls.current?.adjust(e.target.valueAsNumber);
              }} />
            <span aria-hidden="true">{volatility}%</span>
          </label>
          <button type="button" onClick={() => controls.current?.shock()}>
            <Zap size={15} /> Market shock
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
