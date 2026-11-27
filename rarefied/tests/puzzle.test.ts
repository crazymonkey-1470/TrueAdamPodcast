import { describe, expect, it } from 'vitest';
import { dateForPuzzle, formatCountdown, localDateString, msUntilLocalMidnight, puzzleNumberFor } from '../src/game/puzzle';
import { crossed, highestMilestone } from '../src/game/milestones';
import { shareText } from '../src/game/share';
import { emptyStats, liveStreak, recordGame } from '../src/game/stats';

describe('date → puzzle', () => {
  const L = '2026-11-27';
  it('launch day is #1; before launch is null', () => {
    expect(puzzleNumberFor('2026-11-27', L)).toBe(1);
    expect(puzzleNumberFor('2026-11-28', L)).toBe(2);
    expect(puzzleNumberFor('2026-11-26', L)).toBeNull();
  });
  it('spans months, years and DST changes', () => {
    expect(puzzleNumberFor('2027-01-01', L)).toBe(36);
    expect(puzzleNumberFor('2027-03-15', '2027-03-13')).toBe(3); // US DST 2027-03-14
  });
  it('round-trips', () => {
    for (const n of [1, 14, 99, 400]) expect(puzzleNumberFor(dateForPuzzle(n, L), L)).toBe(n);
  });
  it('uses local calendar date', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
  it('countdown to local midnight', () => {
    expect(msUntilLocalMidnight(new Date(2026, 0, 5, 23, 59, 0))).toBe(60_000);
    expect(formatCountdown(3_723_000)).toBe('1:02:03');
  });
});

describe('share text', () => {
  it('matches the spec example', () => {
    const t = shareText({ puzzleNumber: 12, scores: [10, 30, 60, 80, 100, 40, 92], siteUrl: 'https://x.test/' });
    expect(t).toBe('Rarefied #12 🐦 24,720 ft\n🌳☁️🌬️🌌🪶☁️🌌\nhttps://x.test/?ref=share');
  });
  it('adds "Beat the vulture!" above 37,000 ft and shows grounded', () => {
    const t = shareText({ puzzleNumber: 3, scores: [100, 100, 100, 100, 100, 100, 17], siteUrl: 'https://x.test' });
    expect(t.split('\n')[1]).toBe('Beat the vulture!');
    const low = shareText({ puzzleNumber: 3, scores: [0, 0, 0, 0, 0, 0, 0], siteUrl: 'https://x.test' });
    expect(low).toContain('🪨🪨🪨🪨🪨🪨🪨');
    expect(low).not.toContain('vulture');
  });
  it('is spoiler-free', () => {
    const t = shareText({ puzzleNumber: 1, scores: [50, 50, 50, 50, 50, 50, 50], siteUrl: 'https://x.test' });
    expect(t).not.toMatch(/owl|parrot|name/i);
  });
});

describe('milestones', () => {
  it('finds highest and crossed', () => {
    expect(highestMilestone(50)).toBeNull();
    expect(highestMilestone(30_000)!.id).toBe('everest');
    expect(crossed(900, 5_000).map((m) => m.id)).toEqual(['balloons', 'clouds']);
  });
});

describe('stats', () => {
  it('tracks streaks, ignores repeats, breaks on gaps', () => {
    let s = recordGame(emptyStats(), 1, 10_000, ['treetop']);
    s = recordGame(s, 2, 20_000, ['jet']);
    expect(s.currentStreak).toBe(2);
    expect(recordGame(s, 2, 99_999, ['jet'])).toBe(s);
    expect(liveStreak(s, 3)).toBe(2);
    expect(liveStreak(s, 4)).toBe(0);
    s = recordGame(s, 5, 30_000, ['rarefied']);
    expect(s.currentStreak).toBe(1);
    expect(s.bestStreak).toBe(2);
    expect(s.bestFeet).toBe(30_000);
    expect(s.tierCounts.jet).toBe(1);
  });
});
