import { describe, expect, it } from 'vitest';
import { blendedScore, CROWD_BLEND, pickMostFamiliar, pickRareAvis, scoreAnswers } from '../src/game/scoring';
import { feetFor, tierFor } from '../src/game/tiers';
import { SLICE_PROMPTS } from '../src/data/slice';

describe('tiers', () => {
  it.each([
    [0, 'grounded'], [5, 'treetop'], [24, 'treetop'], [25, 'cloud'], [49, 'cloud'], [50, 'jet'],
    [74, 'jet'], [75, 'strato'], [94, 'strato'], [95, 'rarefied'], [100, 'rarefied'],
  ])('%i → %s', (score, id) => expect(tierFor(score).id).toBe(id));
  it('60 ft per point; perfect day = 42,000 ft', () => {
    expect(feetFor(700)).toBe(42_000);
    expect(feetFor(412)).toBe(24_720);
  });
});

describe('scoreAnswers', () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    id: `a${i}`, name: `A${i}`, aliases: [], familiarity: Math.round(100000 / Math.pow(1.25, i)),
  }));
  const scored = scoreAnswers(rows);
  it('is deterministic and within 5..100', () => {
    expect(scoreAnswers(rows)).toEqual(scored);
    for (const a of scored) {
      expect(a.score).toBeGreaterThanOrEqual(5);
      expect(a.score).toBeLessThanOrEqual(100);
    }
  });
  it('most familiar = floor, rarest = ceil, monotonic', () => {
    expect(scored[0]!.score).toBe(5);
    expect(scored.at(-1)!.score).toBe(100);
    for (let i = 1; i < scored.length; i++) expect(scored[i]!.score).toBeGreaterThanOrEqual(scored[i - 1]!.score);
  });
  it('generic names get the fixed generic score', () => {
    const s = scoreAnswers([...rows, { id: 'g', name: 'G', aliases: [], familiarity: 9e9, generic: true }], { genericScore: 7 });
    expect(s.at(-1)!.score).toBe(7);
  });
  it('curve is configurable', () => {
    const steep = scoreAnswers(rows, { gamma: 2 });
    expect(steep[20]!.score).toBeLessThan(scored[20]!.score);
  });
});

describe('slice calibration targets', () => {
  for (const p of SLICE_PROMPTS) {
    it(`${p.id}: top 5 specific answers ≤ 20, has 90+ deep cuts`, () => {
      const specific = p.answers.filter((a) => !a.generic).sort((x, y) => y.familiarity - x.familiarity);
      for (const a of specific.slice(0, 5)) expect(a.score, a.name).toBeLessThanOrEqual(20);
      expect(specific.some((a) => a.score >= 90)).toBe(true);
      expect(p.rareAvisId).not.toBeNull();
      const ra = p.answers.find((a) => a.id === p.rareAvisId)!;
      expect(ra.score).toBeGreaterThanOrEqual(85);
      expect(ra.score).toBeLessThanOrEqual(95);
    });
  }
});

describe('rara avis & most familiar', () => {
  const mk = (id: string, familiarity: number, score: number, generic = false) => ({ id, name: id, aliases: [], familiarity, score, generic });
  it('picks most-viewed among 85–95', () => {
    expect(pickRareAvis([mk('a', 10, 80), mk('b', 50, 88), mk('c', 90, 93), mk('d', 999, 97)])).toBe('c');
  });
  it('respects override', () => expect(pickRareAvis([mk('a', 1, 90)], 'zzz')).toBe('zzz'));
  it('most familiar skips generics', () => {
    expect(pickMostFamiliar([mk('g', 999, 8, true), mk('a', 50, 5)])).toBe('a');
  });
});

describe('crowd blend (flagged off)', () => {
  it('is off by default', () => expect(blendedScore(80, 0.9, 10_000)).toBe(80));
  it('needs 50 plays and pulls popular answers down when on', () => {
    const on = { ...CROWD_BLEND, enabled: true };
    expect(blendedScore(80, 0.9, 49, on)).toBe(80);
    expect(blendedScore(80, 0.9, 500, on)).toBeLessThan(80);
    expect(blendedScore(20, 0.001, 500, on)).toBeGreaterThan(20);
  });
});
