import { clamp } from '../engine/shared';
import type { Place } from '../worlds/map';
import { Score } from './score';

/** Owns the audio context: starts on a click, rests when the tab is hidden or muted. */
export class Player {
  score: Score | null = null;
  on = false;
  levels = { bass: 0, mid: 0, high: 0, kick: 0, note: 0 };
  spectrum = new Uint8Array(512);
  private ctx: AudioContext | null = null;
  private timer = 0; private place: Place = 'cortex'; private rest = 0;
  changed?: (on: boolean) => void;

  constructor() { document.addEventListener('visibilitychange', () => { if (!this.ctx || !this.on) return; if (document.hidden) void this.ctx.suspend(); else this.wake(); });
    // A phone call or another app can take the sound away: the next touch brings it back.
    for (const type of ['pointerup', 'keydown', 'pageshow']) addEventListener(type, () => this.wake());
  }
  private wake() { if (this.on && this.ctx && this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume().catch(() => {}); }

  async set(on: boolean) {
    this.on = on; this.changed?.(on);
    clearTimeout(this.rest);
    if (on) {
      if (!this.ctx) {
        // They asked for sound, so an iPhone's silent switch shouldn't mute it.
        const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (session) session.type = 'playback';
        this.ctx = new AudioContext({ latencyHint: 'playback' });
        this.score = new Score(this.ctx);
        this.score.out.gain.value = 0; this.score.out.connect(this.ctx.destination);
        this.score.begin(this.ctx.currentTime + .12); this.score.arrange(this.place, this.ctx.currentTime, .4);
        this.timer = window.setInterval(() => this.pump(), 60);
        this.pump();
      }
      await this.ctx.resume();
      this.score!.out.gain.setTargetAtTime(.85, this.ctx.currentTime, .5);
    } else if (this.ctx) {
      this.score!.out.gain.setTargetAtTime(0, this.ctx.currentTime, .16);
      this.rest = window.setTimeout(() => { if (!this.on) void this.ctx!.suspend(); }, 900);
    }
  }
  private pump() {
    if (this.ctx?.state !== 'running') return;
    this.score!.catchUp(this.ctx.currentTime); this.score!.schedule(this.ctx.currentTime + .36);
  }
  arrange(place: Place) { this.place = place; if (this.ctx) this.score!.arrange(place); }
  do(f: (s: Score) => void) { if (this.on && this.score && this.ctx?.state === 'running') f(this.score); }

  /** What the visuals react to. With the sound off they keep a quiet pulse of their own. */
  read(time: number) {
    const l = this.levels;
    if (!this.on || this.ctx?.state !== 'running') {
      const b = (time * 88 / 60) % 2; l.bass = .16 + .07 * Math.sin(time * .9); l.mid = .15; l.high = .1; l.kick = .35 * Math.exp(-b * 4); l.note = .3 * Math.exp(-(time * 1.9 % 1) * 3); return l;
    }
    const s = this.score!, d = this.spectrum, now = this.ctx.currentTime; s.analyser.getByteFrequencyData(d);
    const avg = (a: number, b: number) => { let x = 0; for (let i = a; i < b; i++) x += d[i]; return x / (b - a) / 255; };
    l.bass = clamp(avg(1, 5) * 1.15 - .3); l.mid = clamp(avg(8, 60) * 1.4 - .2); l.high = clamp(avg(90, 260) * 1.8 - .1);
    l.kick *= .88; l.note *= .9;
    while (s.marks.length && s.marks[0].t <= now) { const m = s.marks.shift()!; if (now - m.t > .3) continue; if (m.kind === 'kick') l.kick = 1; else l.note = 1; }
    s.marks.sort((a, b) => a.t - b.t);
    return l;
  }
  stop() { clearInterval(this.timer); }
}
