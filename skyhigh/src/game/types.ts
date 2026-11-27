export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Answer {
  id: string;
  /** Display name, e.g. "Snowy Owl". */
  name: string;
  aliases: string[];
  /** Avg monthly English Wikipedia pageviews (or fallback proxy). */
  familiarity: number;
  /** Generic group name ("eagle" for birds of prey): always scores low. */
  generic?: boolean;
  score: number;
}

export interface CurveConfig {
  /** Lowest score for a valid answer. */
  floor: number;
  /** Highest score for a valid answer. */
  ceil: number;
  /** >1 pushes mid answers lower, <1 pushes them higher. */
  gamma: number;
  /** 0 = pure log-pageview position, 1 = pure rank percentile. */
  rankWeight: number;
  /** Fixed score for generic group names. */
  genericScore: number;
}

export interface Prompt {
  id: string;
  text: string;
  difficulty: Difficulty;
  /** Guesses equal to these never count ("owl" for "Name an owl"). */
  categoryWords: string[];
  answers: Answer[];
  rareAvisId: string | null;
  mostFamiliarId: string | null;
}

export interface Puzzle {
  number: number;
  date: string; // YYYY-MM-DD
  prompts: Prompt[];
}
