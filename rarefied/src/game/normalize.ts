/**
 * Guess normalization. The same function is applied to answers and aliases
 * when building the index, so any quirk is symmetric.
 *
 * Steps: lowercase → strip accents → punctuation (incl. ' and -) to space →
 * collapse spaces → drop leading a/an/the → grey→gray.
 * `normalize` keeps word boundaries (for display/plurals); `compactKey` drops
 * spaces so "wood pecker" == "woodpecker" and "black-capped" == "blackcapped".
 */

const IRREGULAR_PLURALS: Record<string, string> = {
  geese: 'goose',
};

// Words that end in "s" but are singular. Don't strip.
const SINGULAR_S = new Set([
  'ibis', 'albatross', 'grouse', 'species', 'bus', 'gas', 'is', 'his', 'this', 'its',
  'pus', 'iris', 'chaos', 'canvas', 'cutlass', 'christmas', 'lapis',
]);

export function normalize(raw: string): string {
  let s = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o');
  // Apostrophes vanish (Ruppell's → ruppells); other punctuation becomes a space.
  s = s.replace(/['’‘`´]/g, '');
  s = s.replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  s = s.replace(/^(a|an|the) /, '');
  s = s.replace(/grey/g, 'gray');
  return s;
}

export function compactKey(normalized: string): string {
  return normalized.replace(/ /g, '');
}

/** Possible singular forms of one word (including the word itself first). */
export function singularForms(word: string): string[] {
  const out = [word];
  const irregular = IRREGULAR_PLURALS[word];
  if (irregular) out.push(irregular);
  if (SINGULAR_S.has(word) || word.length <= 3) return out;
  if (word.endsWith('ies')) out.push(word.slice(0, -3) + 'y');
  if (/(ses|xes|ches|shes|zes)$/.test(word)) out.push(word.slice(0, -2));
  if (word.endsWith('s') && !word.endsWith('ss')) out.push(word.slice(0, -1));
  // Compound endings: "blackbirds", "woodmice"
  for (const [pl, sg] of Object.entries(IRREGULAR_PLURALS)) {
    if (word.length > pl.length && word.endsWith(pl)) out.push(word.slice(0, -pl.length) + sg);
  }
  return [...new Set(out)];
}

/**
 * All candidate compact keys for a guess: as typed, then with the last word,
 * first word ("birds of paradise"), or every word singularized.
 */
export function guessKeys(raw: string): string[] {
  const n = normalize(raw);
  if (!n) return [];
  const words = n.split(' ');
  const keys = new Set<string>([compactKey(n)]);
  const last = words.length - 1;
  for (const f of singularForms(words[last]!)) {
    keys.add([...words.slice(0, last), f].join(''));
  }
  if (words.length > 1) {
    for (const f of singularForms(words[0]!)) keys.add([f, ...words.slice(1)].join(''));
    keys.add(words.map((w) => singularForms(w).at(-1)!).join(''));
  }
  return [...keys];
}
