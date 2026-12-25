import { generator } from '../engine/shared';
import type { Place } from '../worlds/map';

// "Follow-through": 88 bpm, D minor, sixteen bars. Two bars to a chord.
export const BPM = 88;
const beat = 60 / BPM, step = beat / 4, bar = beat * 4;
type Chord = { bass: number; notes: number[]; last?: number[] };
const CHORDS: Chord[] = [
  { bass: 38, notes: [53, 57, 60, 64] },                          // Dm9
  { bass: 34, notes: [53, 57, 60, 62] },                          // Bbmaj9
  { bass: 33, notes: [53, 57, 60, 67] },                          // F/A
  { bass: 36, notes: [52, 55, 60, 62] },                          // Cadd9
  { bass: 31, notes: [53, 57, 58, 62] },                          // Gm9
  { bass: 34, notes: [53, 57, 62, 65] },                          // Bbmaj7
  { bass: 41, notes: [53, 57, 62, 64] },                          // Dm9/F
  { bass: 33, notes: [52, 55, 57, 62], last: [52, 55, 57, 61] },  // A7sus4, resolving to A7
];
// [beat, note, length]
const MELODY: [number, number, number][] = [
  [0, 69, 1.5], [1.5, 72, .5], [2, 74, 1], [3, 76, 3], [6, 74, 1], [7, 72, 1],
  [8, 74, 2.5], [10.5, 72, .5], [11, 69, 3], [14, 65, 1], [15, 67, 1],
  [16, 69, 2.5], [18.5, 67, .5], [19, 72, 3], [22, 69, 1], [23, 67, 1],
  [24, 67, 2], [26, 64, 1], [27, 62, 1], [28, 64, 3.5],
  [32, 70, 1.5], [33.5, 69, .5], [34, 67, 1], [35, 74, 3], [38, 72, 1], [39, 70, 1],
  [40, 69, 2.5], [42.5, 70, .5], [43, 77, 3], [46, 74, 1], [47, 72, 1],
  [48, 76, 2.5], [50.5, 74, .5], [51, 72, 2], [53, 69, 3],
  [56, 67, 2], [58, 69, 1], [59, 74, 1.5], [60.5, 73, 3],
];
const ARPS = {
  drift: [0, -1, 2, -1, 1, -1, 3, -1, 4, -1, 2, -1, 3, -1, 1, -1],
  run: [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 5, 3, 6, 4, 3, 1],
  skip: [0, -1, 3, 1, -1, 4, 2, -1, 5, -1, 3, 4, -1, 2, 1, -1],
};

const LAYERS = ['pad', 'air', 'arp', 'pulse', 'sub', 'kick', 'hats', 'clap', 'drum', 'lead', 'keys', 'wind'] as const;
type Layer = (typeof LAYERS)[number];
type Mix = Partial<Record<Layer, number>> & { tone: number; arpStyle: keyof typeof ARPS; floor: 2 | 4 };
const MIXES: Record<Place, Mix> = {
  cortex:     { pad: .95, air: .5, arp: .55, pulse: .4, sub: .85, kick: .6, hats: .28, clap: .2, drum: .3, lead: .0, keys: .7, wind: .5, tone: 1500, arpStyle: 'drift', floor: 2 },
  work:       { pad: .72, air: .3, arp: .75, pulse: 1, sub: .95, kick: 1, hats: .85, clap: .8, drum: .5, lead: .45, keys: .25, wind: .25, tone: 2300, arpStyle: 'skip', floor: 4 },
  about:      { pad: 1, air: .7, arp: .28, pulse: .3, sub: .85, kick: .5, hats: .22, clap: .25, drum: .4, lead: .3, keys: 1, wind: .4, tone: 1800, arpStyle: 'drift', floor: 2 },
  toolkit:    { pad: .65, air: .6, arp: 1, pulse: .75, sub: .85, kick: .8, hats: .7, clap: .45, drum: .3, lead: .15, keys: .4, wind: .4, tone: 2700, arpStyle: 'run', floor: 4 },
  milestones: { pad: 1, air: .7, arp: .6, pulse: .85, sub: 1, kick: 1, hats: .65, clap: .9, drum: 1, lead: .95, keys: .3, wind: .2, tone: 2900, arpStyle: 'skip', floor: 4 },
  notes:      { pad: .7, air: .95, arp: .4, pulse: .12, sub: .55, kick: .22, hats: .16, clap: 0, drum: 0, lead: 0, keys: 1, wind: .3, tone: 3200, arpStyle: 'drift', floor: 2 },
  contact:    { pad: 1, air: .9, arp: .55, pulse: .35, sub: .8, kick: .5, hats: .3, clap: .2, drum: .35, lead: .65, keys: .5, wind: .7, tone: 2400, arpStyle: 'drift', floor: 2 },
};
// Trim so every layer sits right with its fader at 1. Set from each layer's measured loudness.
const TRIM: Record<Layer, number> = { pad: .058, air: .1, arp: .27, pulse: .2, sub: .088, kick: .25, hats: .17, clap: .25, drum: .16, lead: .22, keys: .15, wind: .1 };

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Score {
  out: GainNode;
  analyser: AnalyserNode;
  marks: { t: number; kind: 'kick' | 'note' }[] = [];
  private bus = {} as Record<Layer, GainNode>;
  private level = {} as Record<Layer, number>;
  private duck: GainNode; private hall: GainNode; private echo: GainNode; private master: GainNode; private fx: GainNode; private sweep: BiquadFilterNode;
  private padFilter: BiquadFilterNode;
  private noise: AudioBuffer;
  private bell: PeriodicWave;
  private n = 0; private start = 0;
  private mix: Mix = MIXES.cortex;
  private r = generator(9);

  constructor(private ctx: BaseAudioContext) {
    const c = ctx;
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = this.r() * 2 - 1;
    this.bell = c.createPeriodicWave(new Float32Array([0, 1, .18, .3, .05, .09, 0, .04]), new Float32Array(8));

    // Master: gentle glue, soft clipping, then a safety limiter.
    this.out = this.gain(1); this.analyser = c.createAnalyser(); this.analyser.fftSize = 1024; this.analyser.smoothingTimeConstant = .72;
    this.master = this.gain(.74);
    this.sweep = this.filter('lowpass', 19000, .4);
    const low = c.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 28;
    const shine = c.createBiquadFilter(); shine.type = 'highshelf'; shine.frequency.value = 5200; shine.gain.value = 4;
    const mud = c.createBiquadFilter(); mud.type = 'peaking'; mud.frequency.value = 290; mud.Q.value = .8; mud.gain.value = -2.5;
    const glue = c.createDynamicsCompressor(); Object.assign(glue.threshold, { value: -17 }); glue.ratio.value = 2.6; glue.attack.value = .018; glue.release.value = .22; glue.knee.value = 12;
    const soft = c.createWaveShaper(); soft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 1.25) / Math.tanh(1.25)); soft.oversample = '2x';
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -3.5; limit.ratio.value = 20; limit.attack.value = .002; limit.release.value = .09; limit.knee.value = 0;
    this.master.connect(this.sweep).connect(low).connect(mud).connect(shine).connect(glue).connect(soft).connect(limit).connect(this.out);
    limit.connect(this.analyser);

    // Shared space: a long hall and a dotted-eighth ping-pong.
    this.hall = this.gain(1); const conv = c.createConvolver(); conv.buffer = this.impulse(4.6); const wet = this.gain(.5);
    const cut = this.filter('highpass', 190, .5); this.hall.connect(cut).connect(conv).connect(wet).connect(this.master);
    this.echo = this.gain(1); const l = c.createDelay(2), rr = c.createDelay(2); l.delayTime.value = rr.delayTime.value = beat * .75;
    const back = this.gain(.46), damp = this.filter('lowpass', 3400, .3), pl = c.createStereoPanner(), pr = c.createStereoPanner(); pl.pan.value = -.75; pr.pan.value = .75;
    this.echo.connect(l); l.connect(pl); l.connect(rr); rr.connect(pr); rr.connect(damp).connect(back).connect(l);
    const taps = this.gain(.5); pl.connect(taps); pr.connect(taps); taps.connect(this.master); taps.connect(this.send(.35, this.hall));

    // Everything sustained breathes with the kick.
    this.duck = this.gain(1); this.duck.connect(this.master);
    this.fx = this.gain(1); this.fx.connect(this.master); this.fx.connect(this.send(.7, this.hall));
    const wetness: Record<Layer, [number, number, boolean]> = { // hall, echo, ducked
      pad: [.55, 0, true], air: [1.4, .3, true], arp: [.5, .75, true], pulse: [.1, .1, true], sub: [0, 0, true], kick: [.03, 0, false], hats: [.12, .08, false], clap: [.6, .05, false], drum: [.55, 0, false], lead: [.55, .5, true], keys: [.6, .4, false], wind: [.4, 0, true],
    };
    for (const k of LAYERS) {
      const g = this.bus[k] = this.gain(0); this.level[k] = 0;
      const [h, e, ducked] = wetness[k];
      g.connect(ducked ? this.duck : this.master);
      if (h) g.connect(this.send(h, this.hall)); if (e) g.connect(this.send(e, this.echo));
    }

    // The pad runs through one slowly moving filter and a wide chorus.
    this.padFilter = this.filter('lowpass', 700, .7);
    const lfo = c.createOscillator(), depth = this.gain(260); lfo.frequency.value = .07; lfo.connect(depth).connect(this.padFilter.frequency); lfo.start();
    const dry = this.gain(.7); this.padFilter.connect(dry).connect(this.bus.pad);
    [[-.9, .013, .23], [.9, .019, .31]].forEach(([pan, time, rate]) => {
      const dl = c.createDelay(.1), p = c.createStereoPanner(), o = c.createOscillator(), a = this.gain(.0032); dl.delayTime.value = time; p.pan.value = pan; o.frequency.value = rate; o.connect(a).connect(dl.delayTime); o.start();
      this.padFilter.connect(dl).connect(p).connect(this.bus.pad);
    });
    const wind = c.createBufferSource(), wf = this.filter('bandpass', 700, .8), wl = c.createOscillator(), wd = this.gain(420); wind.buffer = this.noise; wind.loop = true; wl.frequency.value = .045; wl.connect(wd).connect(wf.frequency); wl.start(); wind.connect(wf).connect(this.bus.wind); wind.start();
  }

  private gain(v: number) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  private send(v: number, to: AudioNode) { const g = this.gain(v); g.connect(to); return g; }
  private filter(type: BiquadFilterType, f: number, q = .7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  private impulse(seconds: number) {
    const rate = this.ctx.sampleRate, n = Math.floor(rate * seconds), buf = this.ctx.createBuffer(2, n, rate), pre = Math.floor(rate * .022);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / (n - pre), k = .72 * (1 - t) ** 1.6 + .05; // darker as it decays
        lp += ((this.r() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 6.2) * Math.min(1, (i - pre) / (rate * .012));
      }
      for (let e = 0; e < 7; e++) d[pre + Math.floor(rate * (.006 + e * .0093 + this.r() * .006))] += (.5 - e * .055) * (e % 2 ? 1 : -1);
    }
    return buf;
  }

  /** Cross-fade to a world's arrangement. */
  arrange(place: Place, at = this.ctx.currentTime, ease = 1.1) {
    this.mix = MIXES[place];
    for (const k of LAYERS) this.level[k] = this.mix[k] ?? 0;
    this.balance(at, ease);
  }
  private balance(at: number, ease: number) {
    const { drums, tune } = this.arc();
    for (const k of LAYERS) {
      const by = k === 'kick' || k === 'hats' || k === 'clap' || k === 'pulse' ? drums : k === 'lead' ? tune : 1;
      this.bus[k].gain.setTargetAtTime(this.level[k] * TRIM[k] * by, at, ease);
    }
    this.padFilter.frequency.setTargetAtTime(this.mix.tone * .85 * (.72 + .28 * drums), at, ease * 1.6);
  }
  /** The piece rises and falls over 48 bars, so it never simply loops. */
  private arc() {
    const b = Math.floor(this.n / 16);
    if (b < 4) return { drums: 0, tune: 0 };
    if (b < 8) return { drums: .5, tune: .2 };
    const s = (b - 8) % 48;
    if (s < 16) return { drums: .85, tune: .75 };
    if (s < 28) return { drums: 1, tune: 1 };
    if (s < 32) return { drums: .22, tune: .5 };
    if (s < 44) return { drums: 1, tune: 1 };
    return { drums: .1, tune: .3 };
  }

  begin(at: number) { this.start = at; this.n = 0; }
  /** Queue every sixteenth that falls before `until`. */
  schedule(until: number) {
    while (this.start + this.n * step < until) { this.play(this.n, this.start + this.n * step); this.n++; }
    // After a stall, skip ahead rather than cramming in missed notes.
  }
  catchUp(now: number) { const due = Math.ceil((now - this.start) / step); if (due > this.n + 2) this.n = due; }

  private chord(n: number) { return CHORDS[Math.floor(n / 32) % CHORDS.length]; }
  private human(amount = .006) { return (this.r() - .35) * amount; }

  private play(n: number, t: number) {
    const s = n % 16, b = Math.floor(n / 16), inPhrase = n % 256, chord = this.chord(n), m = this.mix;
    if (s === 0) this.balance(t, .5);
    const on = (k: Layer) => this.level[k] > .02;
    if (n % 32 === 0) { this.pad(chord.notes, t, bar * (chord.last ? 1 : 2)); this.sub(chord.bass, t, bar * 2); if (on('air')) this.air(chord.notes, t, bar * 2); }
    if (n % 32 === 16 && chord.last) this.pad(chord.last, t, bar);
    const { drums, tune } = this.arc();

    if (on('arp')) {
      const pattern = ARPS[m.arpStyle], k = pattern[s];
      if (k >= 0) {
        const tones = [...(n % 32 >= 16 && chord.last ? chord.last : chord.notes)], note = tones[k % 4] + 12 * (1 + Math.floor(k / 4));
        const accent = [1, .45, .6, .85, .5, .55, .9, .5, .7, .5, .85, .5, .6, .8, .5, .55][s];
        this.glass(note, t + this.human(), .5 * accent, m.arpStyle === 'run' ? .28 : .55, this.bus.arp, Math.sin(n * 1.7) * .7);
        if (accent > .8) this.marks.push({ t, kind: 'note' });
      }
    }
    if (on('pulse') && drums > .05) {
      const hit = [1, 0, .5, .7, 0, .6, .8, 0, .9, 0, .5, .75, 0, .55, .85, .4][s];
      if (hit) this.bass(chord.bass + (s === 11 || s === 14 ? 12 : 0), t, hit, m.tone);
    }
    if (on('kick') && drums > .05) {
      const four = m.floor === 4, hit = four ? (s % 4 === 0 ? 1 : s === 14 && b % 4 === 3 ? .5 : 0) : s === 0 ? 1 : s === 10 ? .7 : s === 7 && b % 2 ? .4 : 0;
      if (hit) this.kick(t, hit);
    }
    if (on('hats') && drums > .3) {
      const v = [.35, .25, .9, .3, .4, .22, .85, .45, .35, .25, .95, .3, .4, .28, .8, .55][s];
      this.hat(t + (s % 2 ? .012 : 0) + this.human(.004), v, s === 14 && b % 2 === 1);
    }
    if (on('clap') && drums > .3 && (m.floor === 4 ? s === 4 || s === 12 : s === 8)) this.clap(t);
    if (on('drum') && (inPhrase === 0 || (b % 8 === 7 && [10, 12, 14, 15].includes(s)) || (b % 4 === 0 && s === 0))) this.drum(t, inPhrase === 0 ? 1 : s === 0 ? .6 : .32 + (s - 10) * .06);
    if (inPhrase === 240 && drums > .05) this.riser(t, bar, .16);

    const now = inPhrase / 4;
    for (const [at, note, length] of MELODY) if (at === now) {
      if (on('keys')) this.keys(note, t + this.human(.014), length * beat);
      if (on('lead') && tune > .15) this.lead(note, t, length * beat);
      this.marks.push({ t, kind: 'note' });
    }
    // Low chords under the melody, rolled like a hand would.
    if (on('keys') && (s === 0 || (s === 10 && b % 2))) (n % 32 >= 16 && chord.last ? chord.last : chord.notes).forEach((p, i) => this.keys(p, t + i * .018 + this.human(.01), beat * 1.6, .3));
  }

  // ---- instruments

  private voice(type: OscillatorType | PeriodicWave, f: number, t: number, end: number, to: AudioNode, cents = 0) {
    const o = this.ctx.createOscillator();
    if (type instanceof PeriodicWave) o.setPeriodicWave(type); else o.type = type;
    o.frequency.setValueAtTime(f, t); o.detune.value = cents; o.connect(to); o.start(t); o.stop(end); return o;
  }
  private env(t: number, peak: number, attack: number, decay: number, to: AudioNode) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setTargetAtTime(0.0001, t + attack, decay); g.connect(to); return g;
  }
  private hiss(t: number, length: number, to: AudioNode, rate = 1) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate; s.connect(to); s.start(t, this.r() * 2, length); return s; }

  private pad(notes: number[], t: number, length: number) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.24, t + 1.1); g.gain.setValueAtTime(.24, t + length - .1); g.gain.setTargetAtTime(.0001, t + length, .7); g.connect(this.padFilter);
    const end = t + length + 3.4;
    notes.forEach((p, i) => { for (const c of [-7, 6]) this.voice('sawtooth', hz(p), t, end, g, c + i); this.voice('triangle', hz(p - 12), t, end, g, -i * 2); });
    this.voice('sawtooth', hz(notes[3] + 12), t, end, this.half(g, .35), 4);
  }
  private half(to: AudioNode, v: number) { const g = this.gain(v); g.connect(to); return g; }
  private air(notes: number[], t: number, length: number) {
    notes.slice(1).forEach((p, i) => {
      const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.3, t + 2.2 + i * .4); g.gain.setTargetAtTime(.0001, t + length - .4, .9);
      const trem = this.ctx.createGain(), l = this.ctx.createOscillator(), a = this.gain(.35); trem.gain.value = .65; l.frequency.value = 3.1 + i * .7; l.connect(a).connect(trem.gain); l.start(t); l.stop(t + length + 4);
      const pan = this.ctx.createStereoPanner(); pan.pan.value = (i - 1) * .8;
      this.voice('sine', hz(p + 24), t, t + length + 4, g, i * 3 - 3); this.voice('triangle', hz(p + 12), t, t + length + 4, this.half(g, .5), 5);
      g.connect(trem).connect(pan).connect(this.bus.air);
    });
  }
  private sub(p: number, t: number, length: number) {
    const note = p > 36 ? p - 12 : p;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.62, t + .09); g.gain.setTargetAtTime(.44, t + .1, 1.2); g.gain.setTargetAtTime(.0001, t + length - .12, .07); g.connect(this.bus.sub);
    this.voice('sine', hz(note), t, t + length + .6, g); this.voice('triangle', hz(note + 12), t, t + length + .6, this.half(g, .2));
  }
  private bass(p: number, t: number, v: number, tone: number) {
    const f = this.filter('lowpass', 120, 5), g = this.env(t, .5 * v, .004, .085, this.bus.pulse); f.connect(g);
    f.frequency.setValueAtTime(120 + tone * .36 * v, t); f.frequency.setTargetAtTime(150, t, .07);
    const note = p < 36 ? p + 12 : p;
    this.voice('sawtooth', hz(note), t, t + .6, f, -5); this.voice('square', hz(note), t, t + .6, this.half(f, .5), 6); this.voice('sine', hz(note), t, t + .6, this.half(g, .6));
  }
  /** FM glass: a sine bent by a bright partial that fades fast. */
  private glass(p: number, t: number, v: number, length: number, to: AudioNode, pan = 0) {
    const f = hz(p), pn = this.ctx.createStereoPanner(); pn.pan.value = pan; pn.connect(to);
    const g = this.env(t, v, .003, length * .42, pn), mod = this.ctx.createGain(); mod.gain.setValueAtTime(f * 2.1 * v, t); mod.gain.setTargetAtTime(f * .3, t, .07);
    const c = this.voice('sine', f, t, t + length * 2.7, g); this.voice('sine', f * 3.5, t, t + length * 2.7, mod); mod.connect(c.frequency);
    this.voice('sine', f * 4.01, t, t + length, this.half(g, .16));
  }
  /** Felted electric piano. */
  private keys(p: number, t: number, length: number, v = .62) {
    const f = hz(p), lp = this.filter('lowpass', 1400 + 2400 * v, .4), g = this.ctx.createGain(); lp.connect(g).connect(this.bus.keys);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.setTargetAtTime(v * .36, t + .006, .22); g.gain.setTargetAtTime(.0001, t + Math.max(.3, length), .28);
    const end = t + length + 2, mod = this.ctx.createGain(); mod.gain.setValueAtTime(f * 1.5 * v, t); mod.gain.setTargetAtTime(f * .16, t, .16);
    const a = this.voice(this.bell, f, t, end, lp, -3); this.voice('sine', f * 2, t, end, mod); mod.connect(a.frequency);
    this.voice('triangle', f, t, end, this.half(lp, .4), 5);
    const tap = this.env(t, .06 * v, .001, .012, this.bus.keys), tf = this.filter('bandpass', 2100, 1.2); tf.connect(tap); this.hiss(t, .05, tf);
  }
  private slide = 0;
  private lead(p: number, t: number, length: number) {
    const f = hz(p), from = this.slide || f, lp = this.filter('lowpass', 900, 1.4), g = this.ctx.createGain(); this.slide = f; lp.connect(g).connect(this.bus.lead);
    lp.frequency.setValueAtTime(700, t); lp.frequency.linearRampToValueAtTime(2500, t + .16); lp.frequency.setTargetAtTime(1300, t + .16, .5);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.5, t + .05); g.gain.setTargetAtTime(.36, t + .05, .4); g.gain.setTargetAtTime(.0001, t + length * .96, .11);
    const vib = this.ctx.createOscillator(), depth = this.ctx.createGain(); vib.frequency.value = 5.1; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(length > beat ? 9 : 0, t + .6); vib.connect(depth); vib.start(t); vib.stop(t + length + 1);
    for (const [type, cents, v] of [['sawtooth', -8, .5], ['sawtooth', 7, .5], ['square', 0, .22]] as const) { const o = this.voice(type, from, t, t + length + 1, this.half(lp, v), cents); o.frequency.exponentialRampToValueAtTime(f, t + .055); depth.connect(o.detune); }
    this.voice('sawtooth', f * 2, t, t + length + 1, this.half(lp, .12), 3);
  }
  private kick(t: number, v: number) {
    const g = this.ctx.createGain(); g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(v * .7, t, .03); g.gain.setTargetAtTime(.0001, t + .07, .085); g.connect(this.bus.kick);
    const o = this.voice('sine', 165, t, t + .7, g); o.frequency.setTargetAtTime(47, t, .028);
    const c = this.env(t, .2 * v, .0008, .006, this.bus.kick), hp = this.filter('highpass', 1800); hp.connect(c); this.hiss(t, .03, hp);
    const depth = 1 - .5 * v * Math.min(1, this.level.kick);
    this.duck.gain.setTargetAtTime(depth, t, .008); this.duck.gain.setTargetAtTime(1, t + .05, .11);
    this.marks.push({ t, kind: 'kick' });
  }
  private hat(t: number, v: number, open: boolean) {
    const g = this.env(t, v, .001, open ? .09 : .02, this.bus.hats), hp = this.filter('highpass', 7200, .9), p = this.ctx.createStereoPanner(); p.pan.value = .22; hp.connect(p).connect(g); this.hiss(t, open ? .5 : .14, hp, 1.3);
  }
  private clap(t: number) {
    const bp = this.filter('bandpass', 1500, .9), g = this.ctx.createGain(); bp.connect(g).connect(this.bus.clap); g.gain.setValueAtTime(.0001, t);
    for (const d of [0, .011, .023]) { g.gain.setValueAtTime(.9, t + d); g.gain.setTargetAtTime(.12, t + d, .004); }
    g.gain.setValueAtTime(.85, t + .034); g.gain.setTargetAtTime(.0001, t + .034, .075); this.hiss(t, .6, bp);
    const body = this.env(t, .35, .001, .05, this.bus.clap), o = this.voice('triangle', 240, t, t + .3, body); o.frequency.setTargetAtTime(170, t, .03);
  }
  private drum(t: number, v: number) {
    const g = this.env(t, v, .002, .3, this.bus.drum), o = this.voice('sine', 118, t, t + 2, g); o.frequency.setTargetAtTime(52, t, .06);
    const n = this.env(t, .3 * v, .002, .07, this.bus.drum), lp = this.filter('lowpass', 850); lp.connect(n); this.hiss(t, .5, lp, .6);
  }
  private riser(t: number, length: number, v: number) {
    const f = this.filter('bandpass', 300, 1.4), g = this.ctx.createGain(); f.connect(g).connect(this.fx);
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6800, t + length); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + length * .96); g.gain.setTargetAtTime(.0001, t + length * .96, .03);
    this.hiss(t, Math.min(2.9, length + .2), f).loop = true;
  }

  // ---- things the visitor does, always in key

  private grid(t: number) { const k = step / 2; return Math.max(t, this.start + Math.ceil((t - this.start) / k) * k); }
  /** A note for an object. */
  touch(i: number, t = this.ctx.currentTime) {
    const scale = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84]; this.glass(scale[((i % 10) + 10) % 10] + 12, this.grid(t), .11, .7, this.fx, Math.sin(i * 2.1) * .6);
  }
  tap(i: number, t = this.ctx.currentTime) {
    const at = this.grid(t), notes = this.chord(this.n).notes;
    notes.forEach((p, k) => this.glass(p + 12 + (i % 2) * 12, at + k * .045, .13, .9, this.fx, (k - 1.5) * .5)); this.marks.push({ t: at, kind: 'note' });
  }
  /** Flying into a portal: the mix narrows and a rush builds. */
  depart(seconds: number, t = this.ctx.currentTime) {
    this.riser(t, seconds, .2);
    this.sweep.frequency.cancelScheduledValues(t); this.sweep.frequency.setValueAtTime(19000, t); this.sweep.frequency.exponentialRampToValueAtTime(620, t + seconds * .95);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + seconds); g.gain.setTargetAtTime(.0001, t + seconds, .05); g.connect(this.fx);
    for (const p of [50, 57, 62]) { const o = this.voice('sawtooth', hz(p), t, t + seconds + .5, g); o.frequency.exponentialRampToValueAtTime(hz(p + 12), t + seconds); }
  }
  /** The crossing itself: everything opens out. */
  land(t = this.ctx.currentTime) {
    this.sweep.frequency.cancelScheduledValues(t); this.sweep.frequency.setValueAtTime(620, t); this.sweep.frequency.exponentialRampToValueAtTime(19000, t + 1.1);
    const g = this.env(t, .3, .004, .42, this.fx), o = this.voice('sine', 96, t, t + 3, g); o.frequency.setTargetAtTime(34, t, .13);
    const n = this.env(t, .16, .003, .34, this.fx), lp = this.filter('lowpass', 2600); lp.frequency.setTargetAtTime(260, t, .3); lp.connect(n); this.hiss(t, 2, lp);
    this.chord(this.n).notes.forEach((p, k) => this.glass(p + 24, t + .04 + k * .06, .075, 1.6, this.fx, (k - 1.5) * .6));
  }
  /** A tap on the brain. */
  shock(t = this.ctx.currentTime) {
    const g = this.env(t, .3, .002, .16, this.fx), o = this.voice('sine', 210, t, t + 1.4, g); o.frequency.setTargetAtTime(55, t, .07);
    const notes = this.chord(this.n).notes; for (let k = 0; k < 9; k++) this.glass(notes[k % 4] + 12 * (1 + Math.floor(k / 4)), t + .03 + k * .038, .09 * (1 - k * .07), .5, this.fx, Math.sin(k * 2) * .8);
  }
}
