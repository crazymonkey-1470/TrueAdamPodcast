import type { Answer, CurveConfig } from './types';

export const DEFAULT_CURVE: CurveConfig = {
  floor: 5,
  ceil: 100,
  gamma: 1.15,
  rankWeight: 0.35,
  genericScore: 8,
};

type Scorable = Omit<Answer, 'score'>;

/**
 * Score every answer of a prompt from familiarity. Deterministic: the same
 * answer always gets the same score. Most familiar → floor, rarest → ceil.
 * Position = blend of log-pageview position and rank percentile, then ^gamma.
 */
export function scoreAnswers(answers: Scorable[], curve: Partial<CurveConfig> = {}): Answer[] {
  const c = { ...DEFAULT_CURVE, ...curve };
  const specific = answers.filter((a) => !a.generic);
  const logs = specific.map((a) => Math.log10(Math.max(1, a.familiarity)));
  const hi = Math.max(...logs);
  const lo = Math.min(...logs);
  const sorted = [...specific].sort((a, b) => b.familiarity - a.familiarity);
  const rankOf = new Map(sorted.map((a, i) => [a.id, i]));
  const n = sorted.length;

  return answers.map((a) => {
    if (a.generic) return { ...a, score: c.genericScore };
    const logPos = hi === lo ? 0.5 : (hi - Math.log10(Math.max(1, a.familiarity))) / (hi - lo);
    const rankPos = n <= 1 ? 0.5 : rankOf.get(a.id)! / (n - 1);
    const pos = (1 - c.rankWeight) * logPos + c.rankWeight * rankPos;
    const score = Math.round(c.floor + (c.ceil - c.floor) * Math.pow(pos, c.gamma));
    return { ...a, score: clampScore(score) };
  });
}

export function clampScore(s: number): number {
  return Math.max(5, Math.min(100, Math.round(s)));
}

/** Rara Avis: most-viewed answer scoring 85–95; falls back to nearest band. */
export function pickRareAvis(answers: Answer[], override?: string | null): string | null {
  if (override) return override;
  const specific = answers.filter((a) => !a.generic);
  const inBand = specific.filter((a) => a.score >= 85 && a.score <= 95);
  const pool = inBand.length ? inBand : specific.filter((a) => a.score >= 75);
  if (!pool.length) return null;
  return pool.reduce((b, a) => (a.familiarity > b.familiarity ? a : b)).id;
}

export function pickMostFamiliar(answers: Answer[]): string | null {
  const specific = answers.filter((a) => !a.generic);
  if (!specific.length) return null;
  return specific.reduce((b, a) => (a.familiarity > b.familiarity ? a : b)).id;
}

export interface CrowdBlendConfig {
  enabled: boolean;
  minPlays: number;
  /** Max weight given to the crowd score once plays are plentiful. */
  maxWeight: number;
  /** Plays at which the crowd weight reaches maxWeight. */
  fullWeightPlays: number;
}

/** OFF in v1. Flip `enabled` once crowd data is trustworthy. */
export const CROWD_BLEND: CrowdBlendConfig = {
  enabled: false,
  minPlays: 50,
  maxWeight: 0.5,
  fullWeightPlays: 500,
};

/**
 * Blend the precomputed score with crowd rarity. `share` = fraction of the
 * prompt's players who gave this answer (0..1). Popular → low crowd score.
 */
export function blendedScore(
  base: number,
  share: number,
  plays: number,
  cfg: CrowdBlendConfig = CROWD_BLEND,
): number {
  if (!cfg.enabled || plays < cfg.minPlays) return base;
  const crowd = 5 + 95 * (1 - Math.sqrt(Math.min(1, Math.max(0, share))));
  const w = cfg.maxWeight * Math.min(1, plays / cfg.fullWeightPlays);
  return clampScore((1 - w) * base + w * crowd);
}
