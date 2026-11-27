import { feetFor, tierFor } from './tiers';

export const VULTURE_FT = 37_000;

export function formatFeet(ft: number): string {
  return `${ft.toLocaleString('en-US')} ft`;
}

export function shareText(opts: { puzzleNumber: number; scores: number[]; siteUrl: string }): string {
  const total = opts.scores.reduce((a, b) => a + b, 0);
  const ft = feetFor(total);
  const lines = [`Rarefied #${opts.puzzleNumber} 🐦 ${formatFeet(ft)}`];
  if (ft > VULTURE_FT) lines.push('Beat the vulture!');
  lines.push(opts.scores.map((s) => tierFor(s).emoji).join(''));
  lines.push(`${opts.siteUrl.replace(/\/$/, '')}/?ref=share`);
  return lines.join('\n');
}
