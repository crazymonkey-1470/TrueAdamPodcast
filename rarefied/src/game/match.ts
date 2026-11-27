import { editDistance } from './distance';
import { compactKey, guessKeys, normalize } from './normalize';
import type { Answer, Prompt } from './types';

export const MAX_GUESS_LENGTH = 60;

export interface MatchConfig {
  /** Compact keys shorter than this never typo-match (emu, kea, tui). */
  minTypoLength: number;
  /** Max edits for keys up to `shortLength` chars; `longEdits` beyond. */
  shortLength: number;
  shortEdits: number;
  longEdits: number;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  minTypoLength: 4,
  shortLength: 6,
  shortEdits: 1,
  longEdits: 2,
};

export type MatchResult =
  | { kind: 'exact'; answer: Answer }
  | { kind: 'typo'; answer: Answer; distance: number }
  | { kind: 'too_general' }
  | { kind: 'invalid'; reason: 'empty' | 'too_long' | 'not_on_list' };

export interface PromptIndex {
  prompt: Prompt;
  /** compact key → answer id */
  keys: Map<string, string>;
  categoryKeys: Set<string>;
  byId: Map<string, Answer>;
}

const CATEGORY = '__category__';

export function buildIndex(prompt: Prompt): PromptIndex {
  const keys = new Map<string, string>();
  const byId = new Map<string, Answer>();
  for (const a of prompt.answers) {
    byId.set(a.id, a);
    for (const term of [a.name, ...a.aliases]) {
      const k = compactKey(normalize(term));
      if (k && !keys.has(k)) keys.set(k, a.id);
    }
  }
  const categoryKeys = new Set(prompt.categoryWords.map((w) => compactKey(normalize(w))));
  for (const k of categoryKeys) keys.delete(k);
  return { prompt, keys, categoryKeys, byId };
}

/**
 * Match a guess against one prompt.
 * @param knownTerms compact keys of every bird name/alias in the dataset plus
 *   common English words. A guess that exactly equals one of these is never
 *   typo-corrected into a different answer (the "sea monkey" guard).
 */
export function matchGuess(
  raw: string,
  index: PromptIndex,
  knownTerms: ReadonlySet<string>,
  cfg: MatchConfig = DEFAULT_MATCH_CONFIG,
): MatchResult {
  if (raw.length > MAX_GUESS_LENGTH) return { kind: 'invalid', reason: 'too_long' };
  const candidates = guessKeys(raw);
  if (candidates.length === 0) return { kind: 'invalid', reason: 'empty' };

  for (const k of candidates) {
    if (index.categoryKeys.has(k)) return { kind: 'too_general' };
  }
  for (const k of candidates) {
    const id = index.keys.get(k);
    if (id) return { kind: 'exact', answer: index.byId.get(id)! };
  }
  // Guard: the guess is a real word or a different bird. Don't "fix" it.
  for (const k of candidates) {
    if (knownTerms.has(k)) return { kind: 'invalid', reason: 'not_on_list' };
  }

  const typed = candidates[0]!;
  if (typed.length < cfg.minTypoLength) return { kind: 'invalid', reason: 'not_on_list' };
  const maxEdits = typed.length <= cfg.shortLength ? cfg.shortEdits : cfg.longEdits;

  // Best distance per target (answer id, or the category pseudo-target).
  const best = new Map<string, number>();
  const consider = (target: string, key: string) => {
    for (const c of candidates) {
      const d = editDistance(c, key, maxEdits);
      if (d <= maxEdits && d < (best.get(target) ?? Infinity)) best.set(target, d);
    }
  };
  for (const [key, id] of index.keys) consider(id, key);
  for (const key of index.categoryKeys) consider(CATEGORY, key);
  if (best.size === 0) return { kind: 'invalid', reason: 'not_on_list' };

  const min = Math.min(...best.values());
  const winners = [...best].filter(([, d]) => d === min).map(([t]) => t);
  if (winners.length !== 1) return { kind: 'invalid', reason: 'not_on_list' };
  if (winners[0] === CATEGORY) return { kind: 'too_general' };
  return { kind: 'typo', answer: index.byId.get(winners[0]!)!, distance: min };
}
