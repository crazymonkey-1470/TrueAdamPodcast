/** Date ↔ puzzle-number mapping. Uses the player's LOCAL calendar date. */

export function localDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayNumber(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) throw new Error(`Bad date: ${dateStr}`);
  // UTC arithmetic on calendar dates avoids DST off-by-one errors.
  return Math.round(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!) / 86_400_000);
}

/** Puzzle #1 = launch day. Returns null before launch. */
export function puzzleNumberFor(dateStr: string, launchDate: string): number | null {
  const n = dayNumber(dateStr) - dayNumber(launchDate) + 1;
  return n >= 1 ? n : null;
}

export function dateForPuzzle(n: number, launchDate: string): string {
  const ms = (dayNumber(launchDate) + n - 1) * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

/** Milliseconds until the next local midnight. */
export function msUntilLocalMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return next.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
