export type TierId = 'grounded' | 'treetop' | 'cloud' | 'jet' | 'strato' | 'rarefied';

export interface Tier {
  id: TierId;
  name: string;
  emoji: string;
  min: number;
}

/** Ordered high → low. */
export const TIERS: readonly Tier[] = [
  { id: 'rarefied', name: 'Rarefied Air', emoji: '🪶', min: 95 },
  { id: 'strato', name: 'Stratosphere', emoji: '🌌', min: 75 },
  { id: 'jet', name: 'Jet Stream', emoji: '🌬️', min: 50 },
  { id: 'cloud', name: 'Cloud Deck', emoji: '☁️', min: 25 },
  { id: 'treetop', name: 'Treetop', emoji: '🌳', min: 5 },
  { id: 'grounded', name: 'Grounded', emoji: '🪨', min: 0 },
];

export function tierFor(score: number): Tier {
  if (score <= 0) return TIERS[TIERS.length - 1]!;
  return TIERS.find((t) => score >= t.min) ?? TIERS[TIERS.length - 2]!;
}

export const FEET_PER_POINT = 60;
export const feetFor = (score: number) => score * FEET_PER_POINT;
