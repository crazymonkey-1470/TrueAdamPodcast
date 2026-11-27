import { emptyStats, type Stats } from './game/stats';

const KEY = {
  player: 'rarefied.player',
  stats: 'rarefied.stats',
  settings: 'rarefied.settings',
  game: (n: number) => `rarefied.game.${n}`,
};

function read<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? ({ ...fallback, ...JSON.parse(v) } as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage full / private mode: play still works */
  }
}

export function playerId(): string {
  try {
    let id = localStorage.getItem(KEY.player);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY.player, id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}

export interface Settings {
  reducedMotion: boolean | null; // null = follow the OS setting
  sound: boolean;
}
export const loadSettings = () => read<Settings>(KEY.settings, { reducedMotion: null, sound: false });
export const saveSettings = (s: Settings) => write(KEY.settings, s);

export const loadStats = (): Stats => {
  const s = read<Stats>(KEY.stats, emptyStats());
  return { ...s, tierCounts: { ...emptyStats().tierCounts, ...s.tierCounts } };
};
export const saveStats = (s: Stats) => write(KEY.stats, s);

export interface PromptResult {
  promptId: string;
  /** What the player typed for the locked-in answer (or last attempt). */
  typed: string | null;
  answerId: string | null;
  answerName: string | null;
  corrected: boolean;
  score: number;
  /** Every guess, valid or not, in order. */
  guesses: string[];
}

export interface GameProgress {
  puzzle: number;
  results: PromptResult[];
  /** Deadline of the prompt in progress (epoch ms), if any. */
  activeDeadline: number | null;
  done: boolean;
}

export const loadGame = (n: number): GameProgress =>
  read<GameProgress>(KEY.game(n), { puzzle: n, results: [], activeDeadline: null, done: false });
export const saveGame = (g: GameProgress) => write(KEY.game(g.puzzle), g);
