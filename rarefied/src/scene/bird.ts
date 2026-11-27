/**
 * The skylark-inspired songbird. Original design: round warm-brown body,
 * cream belly, pale eyebrow, streaked breast, tiny 3-feather crest.
 * Side view, facing right. Drawn with flat paper-cut shapes (offset shadow,
 * no blur filters).
 */

export type BirdPose = 'perched' | 'hover' | 'climb' | 'glide' | 'struggle';

export interface BirdState {
  pose: BirdPose;
  /** 0..1 position in the wing cycle. */
  wingPhase: number;
  /** Head bob offset (−1..1), used when perched. */
  headBob: number;
  /** Body tilt in radians (positive = nose up). */
  tilt: number;
  /** Horizontal flip (−1 = facing left). */
  facing: 1 | -1;
}

const C = {
  body: '#9b6a42',
  bodyDark: '#7a4f2e',
  back: '#8a5c37',
  belly: '#f6e7c8',
  streak: '#6b4426',
  brow: '#f3dfb8',
  beak: '#d2a26f',
  beakDark: '#a87548',
  eye: '#24170e',
  leg: '#c99a7a',
  wing: '#7f532f',
  wingEdge: '#b98a5f',
  wingFar: '#5f3c22',
  shadow: 'rgba(40,22,10,0.22)',
};

/**
 * Six wing keyframes (radians, + = up) blended with a cosine ease, giving a
 * smooth 6-frame cycle: downstroke is quicker than the upstroke.
 */
const WING_KEYS = [1.05, 0.55, -0.15, -0.6, -0.35, 0.45];
const WING_LEN = [1.0, 1.05, 1.0, 0.82, 0.78, 0.9];

function wingAt(phase: number): [number, number] {
  const n = WING_KEYS.length;
  const p = ((phase % 1) + 1) % 1;
  const f = p * n;
  const i = Math.floor(f);
  const t = (1 - Math.cos((f - i) * Math.PI)) / 2;
  const a0 = WING_KEYS[i]!;
  const a1 = WING_KEYS[(i + 1) % n]!;
  const l0 = WING_LEN[i]!;
  const l1 = WING_LEN[(i + 1) % n]!;
  return [a0 + (a1 - a0) * t, l0 + (l1 - l0) * t];
}

function wingPath(ctx: CanvasRenderingContext2D, len: number) {
  // Root at origin, wing extends along −x (backwards) and the stroke angle
  // is applied by the caller. Scalloped trailing edge = primaries.
  ctx.beginPath();
  ctx.moveTo(4, -3);
  ctx.quadraticCurveTo(-14 * len, -16 * len, -34 * len, -10 * len);
  ctx.lineTo(-30 * len, -4 * len);
  ctx.lineTo(-36 * len, 0);
  ctx.lineTo(-29 * len, 3 * len);
  ctx.lineTo(-32 * len, 7 * len);
  ctx.lineTo(-23 * len, 8 * len);
  ctx.quadraticCurveTo(-8 * len, 9 * len, 6, 5);
  ctx.closePath();
}

function drawWing(ctx: CanvasRenderingContext2D, angle: number, len: number, far: boolean) {
  ctx.save();
  ctx.translate(far ? 2 : -2, -6);
  ctx.rotate(angle * (far ? 0.85 : 1));
  wingPath(ctx, len);
  ctx.fillStyle = far ? C.wingFar : C.wing;
  ctx.fill();
  if (!far) {
    // pale feather edging
    ctx.strokeStyle = C.wingEdge;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-8 * len, -2);
    ctx.lineTo(-26 * len, -6 * len);
    ctx.moveTo(-8 * len, 3);
    ctx.lineTo(-24 * len, 3 * len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw the bird centred at (x, y). `size` = body radius in CSS px.
 */
export function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, s: BirdState) {
  const k = size / 16; // design units: body radius 16
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k * s.facing, k);
  ctx.rotate(-s.tilt);

  const flying = s.pose !== 'perched';
  let wingA = 0.35;
  let wingL = 0.75;
  if (s.pose === 'glide') {
    wingA = 0.2 + Math.sin(s.wingPhase * Math.PI * 2) * 0.05;
    wingL = 1.05;
  } else if (flying) {
    [wingA, wingL] = wingAt(s.wingPhase);
  }

  // Paper-cut drop shadow (offset copy, no blur)
  ctx.save();
  ctx.translate(2.5, 3);
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (flying) drawWing(ctx, wingA, wingL, true);

  // Tail: slightly forked fan
  ctx.fillStyle = C.bodyDark;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-27, -7 + (flying ? 2 : 0));
  ctx.lineTo(-24, -1);
  ctx.lineTo(-28, 4 + (flying ? -1 : 2));
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.belly;
  ctx.fillRect(-27, -6.2 + (flying ? 2 : 0), 3, 1.3); // white outer tail edge (lark trait)

  // Legs when perched
  if (!flying) {
    ctx.strokeStyle = C.leg;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, 12);
    ctx.lineTo(-3, 19);
    ctx.lineTo(-7, 20);
    ctx.moveTo(4, 12);
    ctx.lineTo(4, 19);
    ctx.lineTo(0, 20);
    ctx.stroke();
  } else {
    ctx.strokeStyle = C.leg;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, 12);
    ctx.lineTo(-8, 15);
    ctx.stroke();
  }

  // Body
  ctx.fillStyle = C.body;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 14.5, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Back (slightly darker cap over the top)
  ctx.fillStyle = C.back;
  ctx.beginPath();
  ctx.ellipse(-3, -6, 13, 7.5, -0.15, Math.PI, Math.PI * 2);
  ctx.fill();
  // Belly
  ctx.fillStyle = C.belly;
  ctx.beginPath();
  ctx.ellipse(4, 5, 11.5, 8.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // Breast streaks
  ctx.fillStyle = C.streak;
  for (const [sx, sy] of [[8, -1], [11, 2], [6, 2.5], [9, 5], [12.5, -2]] as const) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, 1.3, 0.7, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Back streaks
  ctx.strokeStyle = C.bodyDark;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(-5, -9);
  ctx.moveTo(-11, -4);
  ctx.lineTo(-7, -5);
  ctx.moveTo(-3, -11);
  ctx.lineTo(1, -11.5);
  ctx.stroke();

  // Head group (bobs when perched)
  const hb = s.pose === 'perched' ? s.headBob * 1.6 : 0;
  ctx.save();
  ctx.translate(hb * 0.6, -hb);

  // Crest: three small pointed feathers
  ctx.fillStyle = C.bodyDark;
  ctx.beginPath();
  ctx.moveTo(3, -12);
  ctx.lineTo(-1.5, -20.5);
  ctx.lineTo(4.5, -14.5);
  ctx.lineTo(2.5, -22);
  ctx.lineTo(7, -14.5);
  ctx.lineTo(7, -20.5);
  ctx.lineTo(9.5, -13);
  ctx.closePath();
  ctx.fill();

  // Head (merged into body front)
  ctx.fillStyle = C.body;
  ctx.beginPath();
  ctx.arc(9, -6, 8.5, 0, Math.PI * 2);
  ctx.fill();
  // Pale eyebrow
  ctx.strokeStyle = C.brow;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(7, -10.2);
  ctx.quadraticCurveTo(11, -11.5, 15, -9.3);
  ctx.stroke();
  // Cheek
  ctx.fillStyle = C.brow;
  ctx.beginPath();
  ctx.ellipse(11.5, -3.6, 3.2, 2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Eye
  ctx.fillStyle = C.eye;
  ctx.beginPath();
  ctx.arc(12.4, -7.4, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(13, -8, 0.6, 0, Math.PI * 2);
  ctx.fill();
  // Beak: short stout cone
  ctx.fillStyle = C.beak;
  ctx.beginPath();
  ctx.moveTo(16.2, -7.6);
  ctx.lineTo(22.5, -5.3);
  ctx.lineTo(16.4, -3.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.beakDark;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(16.4, -5.5);
  ctx.lineTo(22, -5.3);
  ctx.stroke();
  ctx.restore();

  if (flying) drawWing(ctx, wingA, wingL, false);
  else {
    // folded wing on the side
    ctx.save();
    ctx.translate(3, -1);
    ctx.rotate(0.12);
    wingPath(ctx, 0.5);
    ctx.fillStyle = C.wing;
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
