/** Synthesised sound (no audio assets). Off by default. */
import type { TierId } from './game/tiers';

let ac: AudioContext | null = null;
function ctx(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ac ??= new AudioContext();
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

/** Soft wing flutter: a few filtered noise bursts. */
export function flutter() {
  const a = ctx();
  if (!a) return;
  const buf = a.createBuffer(1, a.sampleRate * 0.4, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const t = i / a.sampleRate;
    d[i] = (Math.random() * 2 - 1) * Math.max(0, Math.sin(t * Math.PI * 2 * 14)) * (1 - t / 0.4) * 0.35;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  src.connect(f).connect(a.destination);
  src.start();
}

const STEPS: Record<TierId, number> = { grounded: 0, treetop: 1, cloud: 2, jet: 3, strato: 4, rarefied: 5 };

/** Rising chime: more notes for higher tiers. */
export function chime(tier: TierId) {
  const a = ctx();
  if (!a) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
  const n = STEPS[tier];
  if (n === 0) {
    playTone(a, 196, 0, 0.25, 0.08);
    return;
  }
  for (let i = 0; i < n; i++) playTone(a, notes[i]!, i * 0.09, 0.5, 0.07);
}

function playTone(a: AudioContext, freq: number, delay: number, dur: number, vol: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  const t0 = a.currentTime + delay;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}
