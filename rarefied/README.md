# Rarefied

*Rare answers. Thin air.* A free daily bird game. Seven prompts, 20 seconds
each. Obscure-but-correct answers score up to 100. Every point lifts a small
skylark-inspired bird 60 ft. A perfect day reaches 42,000 ft.

**Status:** Phase 1, the playable slice: 7 hardcoded prompts, local scoring,
the full animation and share text. See [DECISIONS.md](DECISIONS.md).

```bash
cd rarefied
npm install
npm run dev            # http://localhost:5173
npm run check          # typecheck + lint + unit tests
npm run e2e            # Playwright smoke test at iPhone size
npm run build          # static site → dist/
npm run build:single   # one self-contained HTML → dist-single/index.html
```

Config (`.env`, see `.env.example`): `VITE_SITE_URL`, `VITE_LAUNCH_DATE`.

```
src/game/    pure logic: normalize, match (typo guard), scoring, tiers,
             puzzle dates, share text, stats, milestones (unit-tested)
src/scene/   Canvas 2D sky world: bird, props, parallax, flourishes
src/data/    Phase 1 slice prompts (replaced by the pipeline in Phase 2)
src/App.tsx  screens + game flow
e2e/         Playwright phone smoke test
```

Setup, content scripts, adding new days, deploy and metrics docs land in
Phases 2–5.
