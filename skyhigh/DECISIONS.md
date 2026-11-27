# Decisions log

Newest first within each phase. "Spec" = the original build brief.

## Naming (2026-11-27)

- **The game is called SkyHigh** (renamed from the working title "Rarefied").
  The folder is `skyhigh/` and localStorage keys use the `skyhigh.` prefix.
  "Rarefied Air" stays as the name of the top tier and the 42,000 ft
  milestone, and the tagline "Rare answers. Thin air." is unchanged.

## Phase 1: playable slice (2026-11-27)

- **Location.** The game lives in `skyhigh/` inside this repo (the repo it was
  requested in). It is fully self-contained (own package.json, CI job) so it
  can move to its own repo with `git subtree split` if wanted. *(Open question 4.)*
- **Stack.** Vite 8, React 18, TypeScript 6 (strict + `noUncheckedIndexedAccess`),
  Vitest, ESLint 10 flat config, Playwright 1.63 (matches the preinstalled
  browser). Canvas 2D only; no game engine.
- **Slice data is hand-estimated.** `src/data/slice.ts` holds 7 prompts with
  hand-curated answers and *estimated* monthly pageviews. This environment
  cannot reach Wikimedia yet, so real familiarity comes in Phase 2 and these
  scores will change. Treat Phase 1 scores as feel-testing only.
- **Typo matching: no typos under 4 letters** (spec said 1 edit for ≤6 letters).
  With 1 edit, "keo"/"kew"/"ke" would all become "kea". Configurable in
  `DEFAULT_MATCH_CONFIG.minTypoLength`.
- **Typo budget uses the whole compact key length**, not per word: ≤6 chars → 1
  edit, longer → 2. Simpler, predictable, and stricter for multi-word names.
- **Transpositions count as one edit** (optimal string alignment distance).
  "olw" → "owl" is the most common phone typo.
- **Spaces and hyphens are ignored for matching** ("wood pecker" = "woodpecker",
  "black-capped" = "blackcapped"). Apostrophes are deleted, other punctuation
  becomes a space, then spaces are removed for the comparison key.
- **`grey`→`gray` is a substring rule**, so "Greylag" = "Graylag" too. It is
  applied identically to answers and guesses, so it can't create false matches.
- **Plurals:** the guess is tried as typed, then with the last word singular,
  the first word singular ("birds of paradise"), then all words singular.
  Answers are stored singular. Irregulars: geese→goose; `-ies`→`-y`;
  `-ses/-xes/-ches/-shes`→drop `es`; else drop `s` (not after `ss`, not
  for a short list of singular-s words like ibis, grouse).
- **Category word → "Too general"**, not "Not on the list". Same zero cost,
  clearer message. Near-misses of the category word ("owel") also say this.
- **Typo guard** treats these as known terms: every name/alias in the dataset,
  extra common bird names, and a small common-English list. Phase 2 swaps in
  the full master list plus a licensed word list.
- **Scoring curve.** `score = floor + (ceil−floor) · pos^gamma` where `pos`
  blends log-pageview position (65%) and rank percentile (35%) within the
  prompt. Defaults: floor 5, ceil 100, gamma 1.15, generic names fixed at 8.
  Every knob is per-prompt (`curve` in the prompt definition). A unit test
  enforces the targets: top 5 ≤ 20, at least one 90+, Rara Avis in 85–95.
- **Generic group names** ("eagle", "screech owl") are flagged `generic` and
  get a fixed low score, regardless of pageviews.
- **Rara Avis** = most-viewed answer scoring 85–95. If none, it falls back to
  the most-viewed answer ≥75. A manual override is supported.
- **"Most common answer" before 50 plays** = the most familiar *non-generic*
  answer, labelled "Most familiar" so it doesn't claim to be crowd data.
- **Crowd blend** is implemented (`blendedScore`) behind `CROWD_BLEND.enabled
  = false`. When on: it needs at least 50 plays, the crowd score is
  `5 + 95·(1 − √share)`, and its weight ramps to 50% by 500 plays.
- **Timer is wall-clock.** It keeps running if the tab is hidden, so you can't
  pause to look things up. If you reload mid-prompt after the deadline, that
  prompt counts as timed out. If you reload before the deadline, "Continue"
  resumes with the original deadline.
- **Every guess is stored** per prompt in localStorage now (`guesses[]`).
  Phase 3 sends them to `submit_guess`.
- **iOS keyboard.** The app root is pinned to `visualViewport`
  (`--vv-top`/`--vv-h`). The input is always mounted, and Play/Next tap
  handlers call `focus()` synchronously so iOS opens the keyboard. The invalid
  shake uses the Web Animations API instead of a React `key`, because
  remounting the input dropped focus (the e2e test caught this).
  The input sets autocorrect, autocapitalize, autocomplete and spellcheck off,
  with font-size 18px so iOS doesn't zoom on focus.
- **World scale** is stable while the keyboard is open. The scene keeps the
  largest recent height as its unit, so opening the keyboard crops the sky
  instead of shrinking it. The bird always centres in the free band between
  the prompt card and the input.
- **Altitude mapping** is mixed log + linear (`worldY`), so the meadow and
  treetops get room near the ground and a 100-point answer still visibly flies
  high up.
- **Milestones** were verified on 2026-11-27, with sources in
  `src/game/milestones.ts`. Two notes: 100 ft treetops is a game
  approximation, and some experts doubt the 1973 vulture was flying at 37,000
  ft under its own power. The altitude is the pilot's recorded figure.
- **Reduced motion.** It defaults to the OS setting and can be overridden in
  Settings. The climb becomes a crossfade plus the ticking counter.
- **Sound** is synthesised with WebAudio, so there are no audio assets to
  license. It is off by default.
- **Fonts.** Nunito (SIL OFL 1.1) via `@fontsource-variable/nunito`, self-hosted.
- **Icons** are rendered from the in-game bird by `scripts/make-icons.cjs`,
  so every visual asset is original.
- **Phone preview.** Cloudflare isn't reachable from this environment and needs
  your account (open question 1). Until then, `npm run build:single` produces
  one self-contained HTML file for a private preview link.
