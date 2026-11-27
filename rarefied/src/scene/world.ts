/**
 * World mapping. Altitude (ft) → world units. Mixed log + linear so the
 * meadow/treetops get room near the ground AND each 100-point answer
 * (6,000 ft) still moves the bird visibly high up.
 * 1 world unit ≈ 1 CSS px on an 800-px-tall viewport.
 */
const LIN = 0.12;
const LOG_A = 400;
const LOG_B = 150;

export function worldY(ft: number): number {
  const f = Math.max(0, ft);
  return LIN * f + LOG_A * Math.log(1 + f / LOG_B);
}

/** Inverse of worldY (monotonic) by bisection. */
export function feetAt(wy: number): number {
  if (wy <= 0) return 0;
  let lo = 0;
  let hi = 60_000;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (worldY(mid) < wy) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export type RGB = [number, number, number];

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** Sky colour by altitude: dawn → blue → cobalt → indigo → violet-black. */
const SKY_STOPS: Array<[number, RGB]> = [
  [0, hex('#ffc9a3')], // peach horizon
  [250, hex('#ffb59a')], // coral glow
  [1_200, hex('#bfd6ef')], // pale morning blue
  [4_000, hex('#8fbbe8')],
  [10_000, hex('#4f8fd6')], // blue
  [20_000, hex('#2c5cb8')], // cobalt
  [29_000, hex('#2a3a96')],
  [34_000, hex('#2b2670')], // indigo
  [38_000, hex('#1f1848')],
  [43_000, hex('#120c26')], // near-black violet
];

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function skyRGB(ft: number): RGB {
  if (ft <= SKY_STOPS[0]![0]) return SKY_STOPS[0]![1];
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const [f1, c1] = SKY_STOPS[i]!;
    if (ft <= f1) {
      const [f0, c0] = SKY_STOPS[i - 1]!;
      const t = (ft - f0) / (f1 - f0);
      return [lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t)];
    }
  }
  return SKY_STOPS[SKY_STOPS.length - 1]![1];
}

export const rgb = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

/** Deterministic PRNG (mulberry32) so the world looks the same every day. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
