import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { PROMPT_MS, SITE_URL } from './config';
import { getDaily } from './daily';
import { KNOWN_TERMS } from './data/knownTerms';
import { buildIndex, matchGuess, MAX_GUESS_LENGTH } from './game/match';
import { highestMilestone } from './game/milestones';
import { formatCountdown, localDateString, msUntilLocalMidnight } from './game/puzzle';
import { formatFeet, shareText } from './game/share';
import { liveStreak, recordGame } from './game/stats';
import { feetFor, tierFor } from './game/tiers';
import { Scene } from './scene/Scene';
import { chime, flutter } from './sound';
import {
  loadGame, loadSettings, loadStats, playerId, saveGame, saveSettings, saveStats,
  type GameProgress, type PromptResult, type Settings,
} from './storage';
import { usePrefersReducedMotion, useVisualViewport } from './useViewport';

type Screen = 'home' | 'play' | 'end';
type Phase = 'asking' | 'reveal';

function placeFocus(scene: Scene, s: DOMRect, r: DOMRect) {
  scene.birdTargetY = s.top - r.top + s.height / 2;
  scene.focusTop = s.top - r.top;
  scene.focusBottom = s.bottom - r.top;
}

const totalOf = (g: GameProgress) => g.results.reduce((a, r) => a + r.score, 0);

function timedOut(promptId: string, guesses: string[] = []): PromptResult {
  return { promptId, typed: guesses.at(-1) ?? null, answerId: null, answerName: null, corrected: false, score: 0, guesses };
}

export default function App() {
  useVisualViewport();
  const osReduced = usePrefersReducedMotion();
  const today = useMemo(() => localDateString(new Date()), []);
  const puzzle = useMemo(() => getDaily(today), [today]);
  const indexes = useMemo(() => puzzle?.prompts.map(buildIndex) ?? [], [puzzle]);

  const [settings, setSettings] = useState<Settings>(loadSettings);
  const reduced = settings.reducedMotion ?? osReduced;
  const [stats, setStats] = useState(loadStats);
  const [game, setGame] = useState<GameProgress>(() => {
    if (!puzzle) return { puzzle: 0, results: [], activeDeadline: null, done: false };
    const g = loadGame(puzzle.number);
    // A prompt left mid-way after its deadline counts as timed out.
    if (!g.done && g.activeDeadline && Date.now() > g.activeDeadline) {
      const p = puzzle.prompts[g.results.length];
      if (p) g.results = [...g.results, timedOut(p.id)];
      g.activeDeadline = null;
      g.done = g.results.length >= puzzle.prompts.length;
      saveGame(g);
    }
    return g;
  });

  const [screen, setScreen] = useState<Screen>('home');
  const [phase, setPhase] = useState<Phase>('reveal');
  const [idx, setIdx] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState<{ msg: string; key: number } | null>(null);
  const [banner, setBanner] = useState<{ text: string; key: number } | null>(null);
  const [left, setLeft] = useState(PROMPT_MS);
  const [sheet, setSheet] = useState<'none' | 'howto' | 'settings'>('none');
  const [toast, setToast] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const guessesRef = useRef<string[]>([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    playerId();
  }, []);

  // ---- Scene lifecycle
  useEffect(() => {
    const canvas = canvasRef.current!;
    const scene = new Scene(canvas, {
      onMilestone: (m) => setBanner({ text: m.banner, key: Date.now() + m.ft }),
    });
    sceneRef.current = scene;
    scene.setAltitude(feetFor(totalOf(game)));
    const ro = new ResizeObserver(() => {
      const r = rootRef.current!.getBoundingClientRect();
      scene.resize(r.width, r.height);
      const s = spacerRef.current?.getBoundingClientRect();
      if (s && s.height > 0) placeFocus(scene, s, r);
    });
    ro.observe(rootRef.current!);
    if (spacerRef.current) ro.observe(spacerRef.current);
    scene.start();
    return () => {
      ro.disconnect();
      scene.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.reducedMotion = reduced;
  }, [reduced]);

  useEffect(() => {
    sceneRef.current?.setCounterElement(counterRef.current);
  }, [screen]);

  // Keep the bird anchored in the spacer as panels change size.
  useEffect(() => {
    const scene = sceneRef.current;
    const s = spacerRef.current?.getBoundingClientRect();
    const r = rootRef.current?.getBoundingClientRect();
    if (scene && s && r && s.height > 0) placeFocus(scene, s, r);
  });

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 2400);
    return () => clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [toast]);

  // ---- Prompt flow
  const prompt = puzzle?.prompts[idx];

  /** Called synchronously inside a tap handler so iOS opens the keyboard. */
  const startPrompt = useCallback(
    (i: number, existingDeadline?: number) => {
      if (!puzzle) return;
      const input = inputRef.current!;
      input.readOnly = false;
      input.focus();
      const dl = existingDeadline ?? Date.now() + PROMPT_MS;
      guessesRef.current = [];
      setGuess('');
      setFeedback(null);
      setIdx(i);
      setDeadline(dl);
      setLeft(dl - Date.now());
      setPhase('asking');
      setScreen('play');
      const scene = sceneRef.current!;
      scene.setMode('play');
      scene.setTimer(dl, PROMPT_MS);
      setGame((g) => {
        const next = { ...g, activeDeadline: dl };
        saveGame(next);
        return next;
      });
      if (settingsRef.current.sound) flutter();
    },
    [puzzle],
  );

  const lockIn = useCallback(
    (result: PromptResult) => {
      if (!puzzle) return;
      const input = inputRef.current;
      if (input) {
        input.blur();
        input.readOnly = true;
      }
      setPhase('reveal');
      const tier = tierFor(result.score);
      sceneRef.current?.climbBy(feetFor(result.score), tier.id);
      if (settingsRef.current.sound) chime(tier.id);
      setGame((g) => {
        const results = [...g.results, result];
        const next: GameProgress = { ...g, results, activeDeadline: null, done: results.length >= puzzle.prompts.length };
        saveGame(next);
        return next;
      });
    },
    [puzzle],
  );

  // Timer: tick display + time-out.
  useEffect(() => {
    if (screen !== 'play' || phase !== 'asking' || !prompt) return;
    const tick = setInterval(() => setLeft(Math.max(0, deadline - Date.now())), 250);
    const t = setTimeout(() => lockIn(timedOut(prompt.id, guessesRef.current)), Math.max(0, deadline - Date.now()));
    return () => {
      clearInterval(tick);
      clearTimeout(t);
    };
  }, [screen, phase, deadline, prompt, lockIn]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (phase !== 'asking' || !prompt) return;
    const raw = guess.trim();
    if (!raw) return;
    guessesRef.current.push(raw);
    const r = matchGuess(raw, indexes[idx]!, KNOWN_TERMS);
    if (r.kind === 'exact' || r.kind === 'typo') {
      lockIn({
        promptId: prompt.id,
        typed: raw,
        answerId: r.answer.id,
        answerName: r.answer.name,
        corrected: r.kind === 'typo',
        score: r.answer.score,
        guesses: [...guessesRef.current],
      });
    } else {
      const msg = r.kind === 'too_general' ? 'Too general. Be more specific.' : r.reason === 'too_long' ? 'Too long' : 'Not on the list';
      setFeedback({ msg, key: Date.now() });
      // Shake without remounting the input (remounting would drop focus and
      // close the iOS keyboard).
      if (!reduced) {
        rowRef.current?.animate(
          [{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(0)' }],
          { duration: 320 },
        );
      }
    }
  };

  const finish = () => {
    if (!puzzle) return;
    setScreen('end');
    const scene = sceneRef.current!;
    scene.setPath(game.results.map((r) => feetFor(r.score)));
    scene.setMode('end');
    const feet = feetFor(totalOf(game));
    const next = recordGame(stats, puzzle.number, feet, game.results.map((r) => tierFor(r.score).id));
    if (next !== stats) {
      setStats(next);
      saveStats(next);
    }
  };

  const onNext = () => {
    if (!puzzle) return;
    if (idx + 1 < puzzle.prompts.length) startPrompt(idx + 1);
    else finish();
  };

  const onPlay = () => {
    if (!puzzle) return;
    if (game.done) return finish();
    const i = game.results.length;
    startPrompt(i, game.activeDeadline && game.activeDeadline > Date.now() ? game.activeDeadline : undefined);
  };

  const goHome = () => {
    setScreen('home');
    sceneRef.current?.setMode('home');
  };

  const share = async () => {
    if (!puzzle) return;
    const text = shareText({ puzzleNumber: puzzle.number, scores: game.results.map((r) => r.score), siteUrl: SITE_URL });
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setToast('Copied to clipboard');
    } catch {
      setToast('Could not copy');
    }
  };

  const updateSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
  };

  // ---- Render
  const total = totalOf(game);
  const result = phase === 'reveal' && screen === 'play' ? game.results[idx] : undefined;
  const asking = screen === 'play' && phase === 'asking';
  const streak = liveStreak(stats, puzzle?.number ?? null);

  return (
    <div className="root" ref={rootRef}>
      <canvas ref={canvasRef} className="sky" aria-hidden="true" />
      <div className="ui">
        {screen === 'home' && (
          <Home
            puzzleNumber={puzzle?.number ?? null}
            started={game.results.length > 0}
            done={game.done}
            streak={streak}
            onPlay={onPlay}
            onHowTo={() => setSheet('howto')}
            onSettings={() => setSheet('settings')}
          />
        )}

        {screen === 'play' && prompt && (
          <header className="topbar">
            <span className="pill">#{puzzle!.number} · {idx + 1}/7</span>
            <span className="pill altitude" aria-live="off">
              <span ref={counterRef}>{formatFeet(feetFor(total))}</span>
            </span>
          </header>
        )}
        {screen === 'play' && prompt && (
          <div className={`prompt-card ${asking ? '' : 'dim'}`}>
            <div className="prompt-diff">{prompt.difficulty}</div>
            <h1 className="prompt-text">{prompt.text}</h1>
            {asking && <div className={`seconds ${left <= 5000 ? 'urgent' : ''}`}>{Math.ceil(left / 1000)}s</div>}
          </div>
        )}

        <div className="spacer" ref={spacerRef}>
          {banner && (
            <div className="banner" key={banner.key} role="status">
              {banner.text}
            </div>
          )}
        </div>

        {screen === 'play' && result && prompt && (
          <Reveal result={result} prompt={prompt} last={idx + 1 >= (puzzle?.prompts.length ?? 7)} onNext={onNext} />
        )}

        {screen === 'end' && puzzle && (
          <End
            game={game}
            prompts={puzzle.prompts}
            puzzleNumber={puzzle.number}
            onShare={share}
            onHome={goHome}
          />
        )}

        {/* Persistent input: stays mounted so a Next/Play tap can focus it synchronously (iOS keyboard). */}
        <form className={`dock ${asking ? '' : 'dock-hidden'}`} onSubmit={onSubmit} aria-hidden={!asking}>
          {feedback && (
            <div className="feedback" key={feedback.key} role="alert">
              {feedback.msg}
            </div>
          )}
          <div className="input-row" ref={rowRef}>
            <input
              ref={inputRef}
              className="guess"
              type="text"
              inputMode="text"
              enterKeyHint="go"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={MAX_GUESS_LENGTH}
              placeholder="Type a bird…"
              aria-label="Your answer"
              value={guess}
              readOnly={!asking}
              tabIndex={asking ? 0 : -1}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button type="submit" className="btn go" tabIndex={asking ? 0 : -1}>
              Go
            </button>
          </div>
        </form>
      </div>

      {sheet === 'howto' && <HowTo onClose={() => setSheet('none')} />}
      {sheet === 'settings' && (
        <SettingsSheet settings={settings} osReduced={osReduced} onChange={updateSettings} onClose={() => setSheet('none')} />
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ screens

function Home(props: {
  puzzleNumber: number | null;
  started: boolean;
  done: boolean;
  streak: number;
  onPlay: () => void;
  onHowTo: () => void;
  onSettings: () => void;
}) {
  return (
    <section className="home">
      <button className="icon-btn settings-btn" aria-label="Settings" onClick={props.onSettings}>
        ⚙︎
      </button>
      <h1 className="title">Rarefied</h1>
      <p className="tagline">Rare answers. Thin air.</p>
      {props.puzzleNumber === null ? (
        <p className="card">The first puzzle lands soon. Check back tomorrow!</p>
      ) : (
        <>
          <p className="puzzle-no">Puzzle #{props.puzzleNumber}</p>
          <button className="btn primary big" onClick={props.onPlay}>
            {props.done ? "See today's flight" : props.started ? 'Continue' : 'Play'}
          </button>
          <p className="streak">{props.streak > 0 ? `Streak: ${props.streak} day${props.streak === 1 ? '' : 's'}` : 'Seven birds. Twenty seconds each.'}</p>
          <button className="btn link" onClick={props.onHowTo}>
            How to play
          </button>
        </>
      )}
    </section>
  );
}

function Reveal(props: {
  result: PromptResult;
  prompt: import('./game/types').Prompt;
  last: boolean;
  onNext: () => void;
}) {
  const { result, prompt } = props;
  const tier = tierFor(result.score);
  const rare = prompt.answers.find((a) => a.id === prompt.rareAvisId);
  const common = prompt.answers.find((a) => a.id === prompt.mostFamiliarId);
  return (
    <section className="reveal card" aria-live="polite">
      <div className="reveal-main">
        {result.answerName ? (
          <>
            <div className="answer">
              {result.answerName}
              {result.corrected && <span className="typed"> (you typed “{result.typed}”)</span>}
            </div>
            <div className="score-line">
              <span className="tier">
                {tier.emoji} {tier.name}
              </span>
              <span>
                <b>{result.score}</b> pts · +{formatFeet(feetFor(result.score))}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="answer">Out of time</div>
            <div className="score-line">
              <span className="tier">🪨 Grounded</span>
              <span>0 pts</span>
            </div>
          </>
        )}
      </div>
      <div className="facts">
        {rare && (
          <div>
            <span className="label">Rara Avis</span> {rare.name} <span className="muted">· {rare.score} pts</span>
          </div>
        )}
        {common && (
          <div>
            <span className="label">Most familiar</span> {common.name} <span className="muted">· {common.score} pts</span>
          </div>
        )}
      </div>
      <button className="btn primary" onClick={props.onNext}>
        {props.last ? 'See your flight' : 'Next'}
      </button>
    </section>
  );
}

function End(props: {
  game: GameProgress;
  prompts: import('./game/types').Prompt[];
  puzzleNumber: number;
  onShare: () => void;
  onHome: () => void;
}) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const total = totalOf(props.game);
  const ft = feetFor(total);
  const ms = highestMilestone(ft);
  return (
    <section className="end card">
      <div className="end-head">
        <div className="muted">Rarefied #{props.puzzleNumber}</div>
        <div className="end-alt">{formatFeet(ft)}</div>
        <div className="muted">{ms ? `Highest milestone: ${ms.label}` : 'Still below the treetops'}</div>
      </div>
      <ol className="recap">
        {props.game.results.map((r, i) => (
          <li key={r.promptId}>
            <span className="emoji">{tierFor(r.score).emoji}</span>
            <span className="recap-q">{props.prompts[i]?.text}</span>
            <span className="recap-a">{r.answerName ?? '—'}</span>
            <span className="recap-s">{r.score}</span>
          </li>
        ))}
      </ol>
      <button className="btn primary" onClick={props.onShare}>
        Share
      </button>
      <div className="countdown">Next puzzle in {formatCountdown(msUntilLocalMidnight(now))}</div>
      <button className="btn link" onClick={props.onHome}>
        Home
      </button>
    </section>
  );
}

function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <div className="sheet" role="dialog" aria-label="How to play" onClick={onClose}>
      <div className="sheet-body card" onClick={(e) => e.stopPropagation()}>
        <h2>How to play</h2>
        <ul>
          <li>Seven bird prompts a day, 20 seconds each.</li>
          <li>Guess as often as you like. Your first valid answer locks in.</li>
          <li>Obvious answers barely lift you. Rare ones soar: up to 100 points.</li>
          <li>Every point lifts your bird 60 ft. A perfect day reaches 42,000 ft.</li>
        </ul>
        <p className="tiers">🪨 Grounded · 🌳 Treetop · ☁️ Cloud Deck · 🌬️ Jet Stream · 🌌 Stratosphere · 🪶 Rarefied Air</p>
        <button className="btn primary" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}

function SettingsSheet(props: { settings: Settings; osReduced: boolean; onChange: (s: Settings) => void; onClose: () => void }) {
  const reduced = props.settings.reducedMotion ?? props.osReduced;
  return (
    <div className="sheet" role="dialog" aria-label="Settings" onClick={props.onClose}>
      <div className="sheet-body card" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <label className="toggle">
          <input type="checkbox" checked={reduced} onChange={(e) => props.onChange({ ...props.settings, reducedMotion: e.target.checked })} />
          Reduce motion
        </label>
        <label className="toggle">
          <input type="checkbox" checked={props.settings.sound} onChange={(e) => props.onChange({ ...props.settings, sound: e.target.checked })} />
          Sound
        </label>
        <button className="btn primary" onClick={props.onClose}>
          Done
        </button>
      </div>
    </div>
  );
}
