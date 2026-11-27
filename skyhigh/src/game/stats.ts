import type { TierId } from './tiers';

export interface Stats {
  gamesPlayed: number;
  currentStreak: number;
  bestStreak: number;
  totalFeet: number;
  bestFeet: number;
  lastPuzzle: number | null;
  tierCounts: Record<TierId, number>;
}

export const emptyStats = (): Stats => ({
  gamesPlayed: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalFeet: 0,
  bestFeet: 0,
  lastPuzzle: null,
  tierCounts: { grounded: 0, treetop: 0, cloud: 0, jet: 0, strato: 0, rarefied: 0 },
});

/** Record a completed daily. Archive plays must not call this. */
export function recordGame(s: Stats, puzzle: number, feet: number, tiers: TierId[]): Stats {
  if (s.lastPuzzle !== null && puzzle <= s.lastPuzzle) return s; // already counted
  const streak = s.lastPuzzle === puzzle - 1 ? s.currentStreak + 1 : 1;
  const tierCounts = { ...s.tierCounts };
  for (const t of tiers) tierCounts[t] += 1;
  return {
    gamesPlayed: s.gamesPlayed + 1,
    currentStreak: streak,
    bestStreak: Math.max(s.bestStreak, streak),
    totalFeet: s.totalFeet + feet,
    bestFeet: Math.max(s.bestFeet, feet),
    lastPuzzle: puzzle,
    tierCounts,
  };
}

/** Streak shown on Home: broken if yesterday's puzzle was skipped. */
export function liveStreak(s: Stats, todayPuzzle: number | null): number {
  if (s.lastPuzzle === null || todayPuzzle === null) return 0;
  return todayPuzzle - s.lastPuzzle <= 1 ? s.currentStreak : 0;
}

export const averageFeet = (s: Stats) => (s.gamesPlayed ? Math.round(s.totalFeet / s.gamesPlayed) : 0);
