/**
 * Sound for the TV, made on the spot (no files to download): dice, a turn chime, a flourish for a natural 20,
 * a thud for a natural 1, and a quiet wind that changes with the act. Off until the DM switches it on, and
 * a browser only lets a page make sound after someone has tapped it once.
 */
export interface TvSound {
  /** Follow the DM's switch and the act (which sets the ambience). */
  set(on: boolean, act: number): void;
  /** Call from a tap or key press on the TV: browsers need one before any sound plays. */
  unlock(): void;
  /** The DM wants sound but nobody has tapped the TV yet. */
  needsTap(): boolean;
  dice(): void; turn(): void; nat20(): void; nat1(): void; scene(): void;
  stop(): void;
}

/** Low-pass cut-off for the wind in each act: a warm evening, the forest, the fen, the tower, dawn. */
const WIND = [0, 520, 380, 300, 180, 700];

export function tvSound(): TvSound {
  let ctx: AudioContext | null = null, on = false, act = 0;
  let amb: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode; lfo: OscillatorNode; drone?: OscillatorNode } | null = null;
  const running = () => !!ctx && ctx.state === 'running';
  const noiseBuf = (secs: number) => {
    const b = ctx!.createBuffer(1, Math.floor(ctx!.sampleRate * secs), ctx!.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }   // brown-ish: soft, no hiss
    return b;
  };
  const tone = (f: number, at: number, dur: number, vol = 0.18, type: OscillatorType = 'sine') => {
    if (!running()) return;
    const t = ctx!.currentTime + at, o = ctx!.createOscillator(), g = ctx!.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + dur + 0.05);
  };
  const click = (at: number, vol: number) => {
    if (!running()) return;
    const t = ctx!.currentTime + at, s = ctx!.createBufferSource(), g = ctx!.createGain(), f = ctx!.createBiquadFilter();
    const b = ctx!.createBuffer(1, Math.floor(ctx!.sampleRate * 0.05), ctx!.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1800 + Math.random() * 1400; f.Q.value = 2;
    g.gain.value = vol;
    s.connect(f).connect(g).connect(ctx!.destination); s.start(t);
  };
  const stopAmb = () => {
    if (!amb || !ctx) return;
    const a = amb; amb = null;
    a.gain.gain.cancelScheduledValues(ctx.currentTime); a.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
    setTimeout(() => { try { a.src.stop(); a.lfo.stop(); a.drone?.stop(); } catch { /* already stopped */ } }, 1500);
  };
  const startAmb = () => {
    if (!running() || !on || !WIND[act]) return;
    stopAmb();
    const src = ctx!.createBufferSource(), filter = ctx!.createBiquadFilter(), gain = ctx!.createGain(), lfo = ctx!.createOscillator(), depth = ctx!.createGain();
    src.buffer = noiseBuf(4); src.loop = true;
    filter.type = 'lowpass'; filter.frequency.value = WIND[act];
    gain.gain.value = 0.0001; gain.gain.setTargetAtTime(0.05, ctx!.currentTime, 1.5);
    lfo.frequency.value = 0.07; depth.gain.value = 0.02; lfo.connect(depth).connect(gain.gain);   // the wind rises and falls
    src.connect(filter).connect(gain).connect(ctx!.destination);
    src.start(); lfo.start();
    let drone: OscillatorNode | undefined;
    if (act === 4) {                                                   // the tower: a low hum under the wind
      drone = ctx!.createOscillator(); const dg = ctx!.createGain();
      drone.type = 'sine'; drone.frequency.value = 55; dg.gain.value = 0.03;
      drone.connect(dg).connect(gain); drone.start();
    }
    amb = { src, gain, filter, lfo, drone };
  };
  return {
    set(o, a) {
      const changed = o !== on || a !== act;
      on = o; act = a;
      if (!on) { stopAmb(); return; }
      if (changed || !amb) startAmb();
    },
    unlock() {
      if (!on) return;
      try { ctx = ctx || new AudioContext(); void ctx.resume().then(() => { if (!amb) startAmb(); }); } catch { /* no sound on this device */ }
    },
    needsTap: () => on && !running(),
    dice() { if (on) for (let i = 0; i < 7; i++) click(i * 0.055 + Math.random() * 0.02, 0.5 - i * 0.05); },
    turn() { if (on) { tone(523, 0, 0.35, 0.12); tone(784, 0.14, 0.5, 0.12); } },
    nat20() { if (on) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5 + i * 0.13, 0.7, 0.16, 'triangle')); },
    nat1() { if (on) { tone(110, 0.5, 0.9, 0.22, 'sawtooth'); tone(82, 0.7, 1.1, 0.2, 'sawtooth'); } },
    scene() { if (on) tone(196, 0, 1.6, 0.06); },
    stop() { stopAmb(); void ctx?.close(); ctx = null; }
  };
}
