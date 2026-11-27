import { SLICE_PROMPTS } from './data/slice';
import { LAUNCH_DATE } from './config';
import { puzzleNumberFor } from './game/puzzle';
import type { Puzzle } from './game/types';

/**
 * Phase 1: every date from launch onward serves the same 7-prompt slice.
 * Phase 3 replaces this with the get_daily RPC.
 */
export function getDaily(date: string): Puzzle | null {
  const n = puzzleNumberFor(date, LAUNCH_DATE);
  if (n === null) return null;
  return { number: n, date, prompts: SLICE_PROMPTS };
}
