import { MILESTONES, type Milestone } from '../game/milestones';
import { formatFeet } from '../game/share';
import type { TierId } from '../game/tiers';
import { drawBird, type BirdPose } from './bird';
import { drawBalloon, drawCloud, drawPlane, drawTree, drawVulture, grainTile } from './props';
import { easeInOutSine, easeOutCubic, feetAt, lerp, rgb, rng, skyRGB, smoothstep, worldY } from './world';

export type SceneMode = 'home' | 'play' | 'end';

interface Particle {
  kind: 'leaf' | 'feather' | 'dust' | 'puff' | 'sparkle';
  x: number; // world units
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  life: number;
  max: number;
  color: string;
}

interface Climb {
  from: number;
  to: number;
  start: number;
  dur: number;
  tier: TierId;
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
}

const TAU = Math.PI * 2;
const REF_H = 800;
const HOME_Y = 0.7;

export interface SceneOptions {
  onMilestone?: (m: Milestone) => void;
  onClimbDone?: () => void;
}

export class Scene {
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private stableH = 1;
  private dpr = 1;
  private raf = 0;
  private running = false;
  private last = 0;
  private time = 0;
  private grain: CanvasPattern | null = null;

  mode: SceneMode = 'home';
  reducedMotion = false;
  /** Screen Y (CSS px) where the bird should sit while playing. */
  birdTargetY = 0;
  /** Visible band (CSS px) not covered by UI panels. */
  focusTop = 0;
  focusBottom = 0;

  private alt = 0; // ft — drives bird + camera
  private counterAlt = 0; // ft — drives the counter text
  private counterFrom = 0;
  private counterTo = 0;
  private counterStart = 0;
  private counterDur = 0;
  private counterEl: HTMLElement | null = null;
  private counterText = '';
  private climb: Climb | null = null;
  private lift = 0; // hover offset above score altitude (world units)
  private pose: BirdPose = 'perched';
  private poseUntil = 0;
  private wingPhase = 0;
  private birdX = 0;
  private birdScale = 1;
  private shakeUntil = 0;
  private hopUntil = 0;
  private glow = 0;
  private darken = 0;
  private speedLines = 0;
  private fade = 0;
  private deckBurst = -1;

  private timerDeadline: number | null = null;
  private timerTotal = 20_000;

  private camY = 0;
  private camZ = 1;
  private endBlend = 0;
  private path: number[] = [];

  private particles: Particle[] = [];
  private stars: Star[] = [];
  private clouds: Array<{ ft: number; fx: number; w: number; seed: number; p: number; drift: number }> = [];
  private opts: SceneOptions;

  constructor(private canvas: HTMLCanvasElement, opts: SceneOptions = {}) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.opts = opts;
    const r = rng(42);
    for (let i = 0; i < 140; i++) this.stars.push({ x: r(), y: r(), r: 0.4 + r() * 1.3, tw: r() * TAU });
    // Ambient clouds, denser low, sparse high (deterministic layout).
    for (let ft = 600; ft < 26_000; ft += 450 + r() * 900) {
      if (ft > 4_300 && ft < 5_900) continue; // cloud deck drawn separately
      this.clouds.push({ ft, fx: r(), w: 70 + r() * 110, seed: (r() * 1000) | 0, p: 0.75 + r() * 0.25, drift: 2 + r() * 6 });
    }
    try {
      this.grain = this.ctx.createPattern(grainTile(), 'repeat');
    } catch {
      this.grain = null;
    }
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  destroy() {
    this.stop();
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = () => {
    if (document.hidden) this.stop();
    else this.start();
  };

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt, now);
      this.draw(now);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  resize(cssW: number, cssH: number) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, cssW);
    this.h = Math.max(1, cssH);
    // Keep world scale stable when the iOS keyboard shrinks the viewport.
    if (this.h > this.stableH * 0.85 || Math.abs(this.w - this.lastW) > 40) this.stableH = this.h;
    this.lastW = this.w;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    if (!this.birdTargetY) this.birdTargetY = this.h * 0.45;
  }
  private lastW = 0;

  setCounterElement(el: HTMLElement | null) {
    this.counterEl = el;
    this.counterText = '';
  }

  setMode(mode: SceneMode) {
    this.mode = mode;
    if (mode === 'home') {
      this.pose = 'perched';
      this.lift = 0;
    } else if (mode === 'play' && this.pose === 'perched') {
      this.pose = 'hover';
    } else if (mode === 'end') {
      this.timerDeadline = null;
      this.pose = 'glide';
    }
  }

  setTimer(deadline: number | null, totalMs = 20_000) {
    this.timerDeadline = deadline;
    this.timerTotal = totalMs;
  }

  /** Jump without animation (e.g. on reload). */
  setAltitude(ft: number) {
    this.alt = this.counterAlt = this.counterTo = ft;
    this.climb = null;
  }

  setPath(altitudes: number[]) {
    this.path = altitudes;
  }

  get altitude() {
    return this.alt;
  }

  /** Lock-in climb (or Grounded struggle when gained = 0). */
  climbBy(gainedFt: number, tier: TierId) {
    const now = performance.now();
    const from = this.climb ? this.climb.to : this.alt;
    if (this.climb) this.alt = this.climb.to;
    const to = from + gainedFt;
    const score = gainedFt / 60;
    this.timerDeadline = null;
    if (this.reducedMotion) {
      // Crossfade + counter instead of the climb.
      this.alt = to;
      this.fade = 1;
      this.fireMilestones(from, to);
      this.startCounter(from, to, 900, now);
      this.opts.onClimbDone?.();
      return;
    }
    if (tier === 'grounded') {
      this.pose = 'struggle';
      this.poseUntil = now + 1400;
      this.shakeUntil = now + 1200;
      this.burst('dust', 14);
      setTimeout(() => this.opts.onClimbDone?.(), 1400);
      return;
    }
    const dur = 1200 + 1300 * Math.min(1, score / 100);
    this.climb = { from, to, start: now, dur, tier };
    this.startCounter(from, to, dur, now);
    this.pose = 'climb';
    switch (tier) {
      case 'treetop':
        this.hopUntil = now + 700;
        this.burst('leaf', 10);
        break;
      case 'cloud':
        this.deckBurst = now + dur * 0.45;
        break;
      case 'jet':
        this.speedLines = 1;
        break;
      case 'strato':
        this.darken = 1;
        break;
      case 'rarefied':
        this.glow = 1;
        break;
    }
  }

  private startCounter(from: number, to: number, dur: number, now: number) {
    this.counterFrom = from;
    this.counterTo = to;
    this.counterStart = now;
    this.counterDur = dur;
  }

  private fireMilestones(from: number, to: number) {
    for (const m of MILESTONES) if (from < m.ft && to >= m.ft) this.opts.onMilestone?.(m);
  }

  private burst(kind: Particle['kind'], n: number) {
    const bx = this.birdX;
    const by = worldY(this.alt) + this.lift;
    const r = Math.random;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU;
      const sp = kind === 'feather' ? 40 + r() * 70 : kind === 'dust' ? 20 + r() * 30 : 30 + r() * 50;
      const colors: Record<Particle['kind'], string[]> = {
        leaf: ['#5f9e55', '#7bb661', '#a6c867', '#4c8a4a'],
        feather: ['#f6e7c8', '#f2c14e', '#ffe7a8', '#c99a6a'],
        dust: ['rgba(170,140,110,0.7)', 'rgba(200,180,150,0.6)'],
        puff: ['rgba(255,255,255,0.9)'],
        sparkle: ['#fff6d5', '#ffffff', '#cfd8ff'],
      };
      const list = colors[kind];
      this.particles.push({
        kind,
        x: bx + (r() - 0.5) * 16,
        y: by + (r() - 0.5) * 16,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp + (kind === 'leaf' ? 20 : 0),
        rot: r() * TAU,
        vr: (r() - 0.5) * 6,
        size: kind === 'puff' ? 14 + r() * 18 : kind === 'dust' ? 5 + r() * 6 : 3 + r() * 3,
        life: 0,
        max: kind === 'puff' ? 0.9 : kind === 'sparkle' ? 1.2 : 1.6 + r() * 0.8,
        color: list[(r() * list.length) | 0]!,
      });
    }
  }

  // ---------------------------------------------------------------- update

  private update(dt: number, now: number) {
    this.time += dt;
    const u = this.unit();

    // Climb
    let spiral = 0;
    if (this.climb) {
      const c = this.climb;
      const t = Math.min(1, (now - c.start) / c.dur);
      const prev = this.alt;
      this.alt = lerp(c.from, c.to, easeOutCubic(t));
      this.fireMilestones(prev, this.alt);
      if (c.tier === 'rarefied') spiral = t;
      if (c.tier === 'cloud' && this.deckBurst > 0 && now >= this.deckBurst) {
        this.deckBurst = -1;
        this.burst('puff', 9);
      }
      if (t >= 1) {
        this.climb = null;
        if (c.tier === 'rarefied') this.burst('feather', 16);
        if (c.tier === 'strato') this.burst('sparkle', 12);
        this.pose = 'glide';
        this.poseUntil = now + 1300;
        this.opts.onClimbDone?.();
      }
    }
    // Rarefied: ride a thermal in a rising spiral.
    const halfW = this.w / (2 * u);
    if (spiral > 0) {
      const r = Math.min(halfW * 0.45, 70) * Math.sin(spiral * Math.PI);
      this.birdX = Math.sin(spiral * TAU * 2.25) * r;
      this.birdScale = 1 + Math.cos(spiral * TAU * 2.25) * 0.12 * Math.sin(spiral * Math.PI);
    } else {
      this.birdX = lerp(this.birdX, 0, Math.min(1, dt * 3));
      this.birdScale = lerp(this.birdScale, 1, Math.min(1, dt * 3));
    }

    // Counter
    if (this.counterDur > 0) {
      const t = Math.min(1, (now - this.counterStart) / this.counterDur);
      this.counterAlt = lerp(this.counterFrom, this.counterTo, easeOutCubic(t));
      if (t >= 1) this.counterDur = 0;
    } else this.counterAlt = this.counterTo;
    if (this.counterEl) {
      const v = this.counterDur > 0 ? Math.round(this.counterAlt / 10) * 10 : Math.round(this.counterAlt);
      const txt = formatFeet(v);
      if (txt !== this.counterText) {
        this.counterText = txt;
        this.counterEl.textContent = txt;
      }
    }

    // Pose timing
    if ((this.pose === 'glide' || this.pose === 'struggle') && now > this.poseUntil) {
      this.pose = this.mode === 'home' ? 'perched' : this.mode === 'end' ? 'glide' : 'hover';
    }
    const flapRate = this.pose === 'struggle' ? 9 : this.pose === 'climb' ? 6 : this.pose === 'hover' ? 4.2 : 0.4;
    this.wingPhase = (this.wingPhase + dt * flapRate) % 1;

    // Lift-off hover offset
    const liftTarget = this.mode === 'home' ? 0 : 46;
    this.lift = lerp(this.lift, liftTarget, Math.min(1, dt * 2.2));

    // Effects decay
    this.glow = Math.max(0, this.glow - dt * (this.climb ? 0.05 : 0.6));
    this.darken = Math.max(0, this.darken - dt * (this.climb ? 0.08 : 0.5));
    this.speedLines = Math.max(0, this.speedLines - dt * (this.climb ? 0.1 : 1.5));
    this.fade = Math.max(0, this.fade - dt * 2.2);

    // Camera
    const birdWY = worldY(this.alt) + this.lift;
    const endTarget = this.mode === 'end' ? 1 : 0;
    this.endBlend = lerp(this.endBlend, endTarget, Math.min(1, dt * (this.reducedMotion ? 20 : 1.6)));
    let targetZ = 1;
    let targetCam: number;
    if (this.mode === 'end') {
      // Fit the whole climb (ground → final altitude) into the visible band.
      const fTop = this.focusTop || this.h * 0.1;
      const fBot = this.focusBottom || this.h * 0.9;
      const top = Math.max(worldY(this.alt) + 150, 500);
      targetZ = Math.min(1, ((fBot - fTop) * 0.84) / (top * u));
      targetCam = (fBot - 8 - this.h / 2) / (u * targetZ);
    } else {
      const desiredY = this.mode === 'home' ? this.h * HOME_Y : this.birdTargetY;
      targetCam = birdWY + (desiredY - this.h / 2) / u;
    }
    const k = this.reducedMotion ? 1 : Math.min(1, dt * (this.climb ? 9 : 3));
    this.camY = lerp(this.camY, targetCam, k);
    this.camZ = lerp(this.camZ, targetZ, this.reducedMotion ? 1 : Math.min(1, dt * 1.6));

    // Particles
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.kind === 'leaf' || p.kind === 'feather') {
        p.vy -= 30 * dt; // world y is up → gravity is negative
        p.vx *= 1 - dt * 1.2;
        p.x += Math.sin(this.time * 4 + p.rot) * 8 * dt;
      } else {
        p.vx *= 1 - dt * 2;
        p.vy *= 1 - dt * 2;
      }
    }
    this.particles = this.particles.filter((p) => p.life < p.max);
  }

  // ------------------------------------------------------------------ draw

  private unit() {
    return this.stableH / REF_H;
  }

  /** World Y → screen Y with parallax factor p (1 = moves with the world). */
  private sy(wy: number, p = 1) {
    const u = this.unit();
    const pp = lerp(p, 1, this.endBlend);
    const homeCam = (this.h * HOME_Y - this.h / 2) / u; // camera when perched
    const cam = homeCam + (this.camY - homeCam) * pp;
    return this.h / 2 - (wy - cam) * u * this.camZ;
  }

  private sx(wx: number) {
    return this.w / 2 + wx * this.unit() * this.camZ;
  }

  private draw(now: number) {
    const { ctx, w, h } = this;
    const u = this.unit();
    const z = this.camZ;
    const L = (n: number) => n * u * z;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // --- Sky gradient sampled by altitude at each screen row
    const ftAtScreen = (y: number) => {
      const wy = this.camY + (h / 2 - y) / (u * z);
      return feetAt(wy);
    };
    const g = ctx.createLinearGradient(0, 0, 0, h);
    for (let i = 0; i <= 6; i++) {
      const y = (i / 6) * h;
      g.addColorStop(i / 6, rgb(skyRGB(ftAtScreen(y))));
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const topFt = ftAtScreen(0);

    // --- Dawn sun + glow near the horizon
    const groundY = this.sy(0);
    const sunY = this.sy(70, 0.35);
    if (sunY < h + 200) {
      const sg = ctx.createRadialGradient(w * 0.7, sunY, 0, w * 0.7, sunY, L(260));
      sg.addColorStop(0, 'rgba(255,214,170,0.9)');
      sg.addColorStop(0.25, 'rgba(255,190,150,0.45)');
      sg.addColorStop(1, 'rgba(255,170,140,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, sunY - L(260), w, L(520));
      ctx.fillStyle = '#ffe2bd';
      ctx.beginPath();
      ctx.arc(w * 0.7, sunY, L(34), 0, TAU);
      ctx.fill();
    }

    // --- Stars (fade in with altitude)
    if (topFt > 14_000 || this.darken > 0) {
      for (const s of this.stars) {
        const y = s.y * h;
        const a = smoothstep(16_000, 33_000, ftAtScreen(y)) + this.darken * 0.5 * smoothstep(9_000, 20_000, ftAtScreen(y));
        if (a <= 0.01) continue;
        const tw = 0.65 + 0.35 * Math.sin(this.time * 2 + s.tw);
        ctx.globalAlpha = Math.min(1, a) * tw;
        ctx.fillStyle = '#fff';
        ctx.fillRect(s.x * w, y, s.r, s.r);
      }
      ctx.globalAlpha = 1;
    }

    // --- Top shimmer (Rarefied Air band)
    const shimmerY = this.sy(worldY(42_000));
    if (shimmerY > -L(300) && shimmerY < h + L(300)) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 12) {
          const yy = shimmerY - L(40 + i * 45) + Math.sin(x * 0.012 + this.time * (0.6 + i * 0.2) + i) * L(14);
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = i === 1 ? 'rgba(255,214,120,0.22)' : 'rgba(190,160,255,0.16)';
        ctx.lineWidth = L(10 + i * 4);
        ctx.stroke();
      }
    }

    // --- Milestone markers (dashed line + label)
    this.drawMilestoneMarkers(L);

    // --- Everest summit (distant, paper-cut peak)
    this.drawEverest(L);

    // --- Far hills (parallax)
    this.drawHills(groundY, L);

    // --- Ambient clouds
    const halfW = w / (2 * u);
    for (const c of this.clouds) {
      const y = this.sy(worldY(c.ft), c.p);
      if (y < -L(80) || y > h + L(80)) continue;
      const span = w + L(c.w) * 2;
      const x = ((((c.fx * span + this.time * c.drift * u) % span) + span) % span) - L(c.w);
      const hiAlpha = 1 - smoothstep(14_000, 24_000, c.ft) * 0.6;
      drawCloud(ctx, x, y, L(c.w), c.seed, 'rgba(255,250,246,0.95)', 'rgba(150,160,200,0.35)', hiAlpha);
    }

    // --- Balloons ~1,000 ft
    const bal: Array<[number, number, [string, string], number]> = [
      [-0.62, 820, ['#ff8a6b', '#ffd27a'], 1],
      [0.58, 1_000, ['#7fb7e6', '#f6efe4'], 1.25],
      [-0.2, 1_250, ['#c58bd8', '#ffe3a1'], 0.8],
    ];
    for (const [fx, ft, cols, s] of bal) {
      const y = this.sy(worldY(ft)) + Math.sin(this.time * 0.8 + fx * 5) * L(4);
      if (y < -L(60) || y > h + L(60)) continue;
      drawBalloon(ctx, this.sx(fx * halfW), y, L(s), cols);
    }

    // --- Cloud deck ~5,000 ft (back half)
    this.drawDeck(L, halfW, false);

    // --- Airliner ~35,000 ft
    const planeY = this.sy(worldY(35_000));
    if (planeY > -L(40) && planeY < h + L(40)) {
      const span = w + L(240);
      const x = ((this.time * 26 * u) % span) - L(60);
      drawPlane(ctx, x, planeY, L(1.1), 1, L(160));
    }
    // --- Rüppell's vulture ~37,000 ft
    const vY = this.sy(worldY(37_000));
    if (vY > -L(40) && vY < h + L(40)) {
      const span = w + L(160);
      const x = span - ((this.time * 14 * u) % span) - L(40);
      drawVulture(ctx, x, vY + Math.sin(this.time) * L(5), L(1), this.time * 1.3);
    }

    // --- Ground: meadow, trees, perch
    this.drawGround(groundY, L, halfW);

    // --- End-screen path
    if (this.endBlend > 0.02 && this.path.length) this.drawPath(L, halfW);

    // --- Particles behind bird (dust/leaves)
    this.drawParticles(L, false);

    // --- Bird
    const base = Math.min(26, Math.max(15, Math.min(w, this.stableH) * 0.045));
    const bsize = base * (0.45 + 0.55 * this.camZ) * this.birdScale * (this.mode === 'home' ? 1.35 : 1);
    const bwy = worldY(this.alt) + this.lift;
    let bx = this.sx(this.birdX);
    let by = this.sy(bwy);
    if (this.mode === 'home') by = this.sy(0) - L(16) - bsize * 1.25; // on the post
    if (now < this.hopUntil) by -= Math.sin(((this.hopUntil - now) / 700) * Math.PI) * L(16);
    if (now < this.shakeUntil) bx += Math.sin(now * 0.09) * L(3);
    const hover = this.pose === 'hover' ? Math.sin(this.time * 3.1) * L(4) : this.pose === 'glide' ? Math.sin(this.time * 1.5) * L(6) : 0;
    by += hover;

    if (this.glow > 0) {
      const gg = ctx.createRadialGradient(bx, by, 0, bx, by, bsize * 6);
      gg.addColorStop(0, `rgba(255,214,120,${0.55 * this.glow})`);
      gg.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(bx - bsize * 6, by - bsize * 6, bsize * 12, bsize * 12);
    }

    // Timer ring around the bird
    if (this.timerDeadline !== null && this.mode === 'play') {
      const left = Math.max(0, this.timerDeadline - Date.now());
      const frac = left / this.timerTotal;
      const urgent = left <= 5_000;
      const pulse = urgent ? 1 + 0.08 * Math.sin(now / 80) : 1;
      const R = bsize * 2.4 * pulse;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(bx, by, R, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = urgent ? '#ff6b5a' : '#fff6dc';
      ctx.lineWidth = urgent ? 6 : 5;
      ctx.beginPath();
      ctx.arc(bx, by, R, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.stroke();
    }

    const tilt = this.pose === 'climb' ? 0.55 : this.pose === 'struggle' ? 0.25 : this.pose === 'hover' ? 0.18 : this.pose === 'glide' ? 0.05 : 0;
    const facing: 1 | -1 = this.birdX < -2 && this.climb?.tier === 'rarefied' ? -1 : 1;
    drawBird(ctx, bx, by, bsize, {
      pose: this.pose,
      wingPhase: this.wingPhase,
      headBob: this.pose === 'perched' ? Math.max(0, Math.sin(this.time * 2.4)) ** 8 * (Math.sin(this.time * 0.7) > 0 ? 1 : -0.6) : 0,
      tilt,
      facing,
    });

    // --- Foreground: deck front, particles, speed lines
    this.drawDeck(L, halfW, true);
    this.drawParticles(L, true);
    if (this.speedLines > 0.01) {
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * this.speedLines})`;
      ctx.lineWidth = 1.5;
      const r = rng(9);
      ctx.beginPath();
      for (let i = 0; i < 22; i++) {
        const x = r() * w;
        const len = L(40 + r() * 80);
        const y = ((r() * h + this.time * 1400) % (h + len)) - len;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + len);
      }
      ctx.stroke();
      // wind streak curves
      ctx.strokeStyle = `rgba(220,240,255,${0.35 * this.speedLines})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const y = ((this.time * 600 + i * 200) % (h + 100)) - 50;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(w * 0.3, y + 30, w * 0.6, y - 30, w, y + 10);
        ctx.stroke();
      }
    }
    if (this.darken > 0) {
      ctx.fillStyle = `rgba(16,10,40,${0.35 * easeInOutSine(Math.min(1, this.darken))})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.fade > 0) {
      ctx.fillStyle = `rgba(255,248,236,${this.fade * 0.8})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.grain) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = this.grain;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }

  private drawMilestoneMarkers(L: (n: number) => number) {
    const { ctx, w, h } = this;
    if (this.mode === 'home') return;
    ctx.font = `600 ${Math.max(10, Math.min(13, L(12)))}px "Nunito Variable", system-ui, sans-serif`;
    for (const m of MILESTONES) {
      const y = this.sy(worldY(m.ft));
      if (y < -20 || y > h + 20) continue;
      const passed = this.alt >= m.ft;
      ctx.strokeStyle = passed ? 'rgba(255,230,160,0.55)' : 'rgba(255,255,255,0.35)';
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
      ctx.setLineDash([]);
      const label = `${m.label} · ${formatFeet(m.ft)}`;
      ctx.fillStyle = passed ? 'rgba(255,236,180,0.95)' : 'rgba(255,255,255,0.85)';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, 8, y - 3);
    }
  }

  private drawEverest(L: (n: number) => number) {
    const { ctx, w, h } = this;
    // A distant peak that rises into view only while flying near its summit.
    const camFt = feetAt(this.camY);
    const vis = smoothstep(20_000, 25_000, camFt) * (1 - smoothstep(33_000, 37_000, camFt)) * (1 - this.endBlend);
    if (vis <= 0.01) return;
    const peakY = this.sy(worldY(29_032));
    if (peakY > h + L(20)) return;
    const px = w * 0.78;
    const dy = h + 40 - peakY;
    ctx.globalAlpha = vis;
    ctx.fillStyle = '#3d4a9e';
    ctx.beginPath();
    ctx.moveTo(px - dy * 0.95, h + 40);
    ctx.lineTo(px - dy * 0.3, peakY + dy * 0.42);
    ctx.lineTo(px - dy * 0.12, peakY + dy * 0.2);
    ctx.lineTo(px, peakY);
    ctx.lineTo(px + dy * 0.22, peakY + dy * 0.25);
    ctx.lineTo(px + dy * 1.1, h + 40);
    ctx.closePath();
    ctx.fill();
    // paper-cut lit face
    ctx.fillStyle = '#5363b8';
    ctx.beginPath();
    ctx.moveTo(px, peakY);
    ctx.lineTo(px + dy * 0.22, peakY + dy * 0.25);
    ctx.lineTo(px + dy * 1.1, h + 40);
    ctx.lineTo(px + dy * 0.15, h + 40);
    ctx.closePath();
    ctx.fill();
    // snow cap
    ctx.fillStyle = '#eef1ff';
    ctx.beginPath();
    ctx.moveTo(px - L(26), peakY + L(34));
    ctx.lineTo(px, peakY);
    ctx.lineTo(px + L(24), peakY + L(28));
    ctx.lineTo(px + L(8), peakY + L(22));
    ctx.lineTo(px - L(6), peakY + L(36));
    ctx.closePath();
    ctx.fill();
    // summit flag
    ctx.strokeStyle = '#eee';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, peakY);
    ctx.lineTo(px, peakY - L(14));
    ctx.stroke();
    ctx.fillStyle = '#ff8a6b';
    ctx.fillRect(px, peakY - L(14), L(9), L(5));
    ctx.globalAlpha = 1;
  }

  private drawHills(groundY: number, L: (n: number) => number) {
    const { ctx, w, h } = this;
    // Far coral/mauve hills (slow parallax), then sage, then meadow.
    const layers: Array<[number, string, string, number, number]> = [
      [0.5, '#e9a08f', '#d88a7c', 120, 0.9],
      [0.75, '#9bbf8f', '#86ad7d', 70, 1.7],
    ];
    for (const [p, fill, shade, amp, freq] of layers) {
      const base = this.sy(0, p);
      if (base - L(amp + 60) > h) continue;
      for (const [col, off] of [[shade, L(3)], [fill, 0]] as const) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, h + 10);
        for (let x = 0; x <= w + 10; x += 10) {
          const t = x / w;
          const yy = base - L(amp) * (0.55 + 0.45 * Math.sin(t * Math.PI * freq + p * 7)) + off;
          ctx.lineTo(x, yy);
        }
        ctx.lineTo(w, Math.max(h + 10, base + 10));
        ctx.lineTo(0, Math.max(h + 10, base + 10));
        ctx.closePath();
        ctx.fill();
      }
    }
    void groundY;
  }

  private drawGround(groundY: number, L: (n: number) => number, halfW: number) {
    const { ctx, w, h } = this;
    if (groundY - L(260) > h) return;
    // Trees at the edges, tops at ~100 ft
    const treeTop = this.sy(worldY(100));
    const trees: Array<[number, number, number]> = [
      [-0.95, 1, 0.92], [-0.78, 0, 1], [-0.6, 1, 0.7], [0.62, 0, 0.75], [0.8, 1, 1], [0.97, 0, 0.88],
    ];
    for (const [fx, kind, s] of trees) {
      const top = groundY - (groundY - treeTop) * s;
      drawTree(ctx, this.sx(fx * halfW), groundY + L(4), top, kind, kind ? '#3f7d57' : '#5b9a5a', kind ? '#2f6446' : '#477e48');
    }
    // Meadow
    ctx.fillStyle = '#5e9a4f';
    ctx.beginPath();
    ctx.moveTo(0, groundY + L(6));
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, groundY + Math.sin(x * 0.03) * L(3));
    ctx.lineTo(w, h + 10 + Math.max(0, groundY - h));
    ctx.lineTo(0, h + 10 + Math.max(0, groundY - h));
    ctx.closePath();
    ctx.fill();
    // Paper-cut meadow bands receding toward the viewer
    const bands: Array<[number, string]> = [[26, '#558f48'], [70, '#4c8441'], [140, '#447a3b']];
    for (const [off, col] of bands) {
      const y0 = groundY + L(off);
      if (y0 > h) break;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w + 16; x += 16) ctx.lineTo(x, y0 + Math.sin(x * 0.02 + off) * L(4));
      ctx.lineTo(w, h + 10);
      ctx.lineTo(0, h + 10);
      ctx.closePath();
      ctx.fill();
    }
    // Grass blades + flowers (deterministic)
    const r = rng(3);
    ctx.strokeStyle = '#4b8740';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 70; i++) {
      const x = r() * w;
      const hh = L(6 + r() * 10);
      const sway = Math.sin(this.time * 1.6 + x * 0.05) * L(2);
      ctx.moveTo(x, groundY + L(4));
      ctx.quadraticCurveTo(x + sway, groundY - hh * 0.5, x + sway * 1.5, groundY - hh);
    }
    ctx.stroke();
    const flowerCols = ['#ffd27a', '#ff9f87', '#fff1e0', '#c9a2e6'];
    for (let i = 0; i < 18; i++) {
      const x = r() * w;
      const y = groundY + L(4 + r() * 16);
      ctx.fillStyle = flowerCols[i % 4]!;
      ctx.beginPath();
      ctx.arc(x, y, L(2.2), 0, TAU);
      ctx.fill();
    }
    // Fence post perch
    const px = this.sx(0) - L(2);
    ctx.fillStyle = '#5a3d2b';
    ctx.fillRect(px - L(6) + L(2), groundY - L(16) + L(2), L(12), L(30));
    ctx.fillStyle = '#7b5639';
    ctx.fillRect(px - L(6), groundY - L(16), L(12), L(30));
    ctx.fillStyle = '#8f6845';
    ctx.fillRect(px - L(7), groundY - L(18), L(14), L(4));
  }

  private drawDeck(L: (n: number) => number, halfW: number, front: boolean) {
    const { ctx, h } = this;
    const baseY = this.sy(worldY(4_700));
    const topY = this.sy(worldY(5_400));
    if (topY > h + L(80) || baseY < -L(80)) return;
    const r = rng(front ? 77 : 55);
    const n = front ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const fx = (i / (n - 1)) * 2.4 - 1.2 + (r() - 0.5) * 0.2;
      const yy = lerp(baseY, topY, r());
      const width = L(150 + r() * 120);
      const drift = Math.sin(this.time * 0.15 + i) * L(10);
      drawCloud(ctx, this.sx(fx * halfW) + drift, yy, width, (r() * 1000) | 0, front ? 'rgba(255,255,255,0.9)' : '#f7f3fb', 'rgba(140,150,200,0.35)', front ? 0.75 : 1);
    }
  }

  private drawPath(L: (n: number) => number, halfW: number) {
    const { ctx } = this;
    ctx.globalAlpha = this.endBlend;
    ctx.strokeStyle = 'rgba(255,214,120,0.95)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(this.sx(0), this.sy(0));
    let ft = 0;
    const pts: Array<[number, number]> = [];
    this.path.forEach((gain, i) => {
      ft += gain;
      const x = this.w / 2 + Math.sin((i + 1) * 1.7) * this.w * 0.16;
      void halfW;
      const y = this.sy(worldY(ft));
      ctx.lineTo(x, y);
      pts.push([x, y]);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffe7a8';
    for (const [x, y] of pts) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2.5, L(4)), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawParticles(L: (n: number) => number, front: boolean) {
    const { ctx } = this;
    for (const p of this.particles) {
      const isFront = p.kind === 'puff' || p.kind === 'feather' || p.kind === 'sparkle';
      if (isFront !== front) continue;
      const x = this.sx(p.x);
      const y = this.sy(p.y);
      const t = p.life / p.max;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      switch (p.kind) {
        case 'leaf':
          ctx.beginPath();
          ctx.ellipse(0, 0, L(p.size), L(p.size * 0.5), 0, 0, TAU);
          ctx.fill();
          break;
        case 'feather':
          ctx.beginPath();
          ctx.ellipse(0, 0, L(p.size * 1.8), L(p.size * 0.6), 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(150,110,70,0.6)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(-L(p.size * 2.2), 0);
          ctx.lineTo(L(p.size * 1.6), 0);
          ctx.stroke();
          break;
        case 'dust':
        case 'puff':
          ctx.beginPath();
          ctx.arc(0, 0, L(p.size * (0.6 + t * 0.9)), 0, TAU);
          ctx.fill();
          break;
        case 'sparkle': {
          const s = L(p.size * 1.4);
          ctx.fillRect(-s, -0.6, s * 2, 1.2);
          ctx.fillRect(-0.6, -s, 1.2, s * 2);
          break;
        }
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
