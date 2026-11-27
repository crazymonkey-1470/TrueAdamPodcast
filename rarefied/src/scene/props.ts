/** Flat paper-cut scenery props. All original shapes. */

export function cloudPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number) {
  // Flat-bottomed cumulus: row of overlapping arcs.
  const h = w * 0.32;
  const bumps = 4 + (seed % 3);
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  for (let i = 0; i < bumps; i++) {
    const t = (i + 0.5) / bumps;
    const bx = x - w / 2 + t * w;
    const mid = 1 - Math.abs(t - 0.5) * 1.6;
    const r = (w / bumps) * (0.62 + 0.25 * mid + ((seed * (i + 3)) % 7) * 0.02);
    ctx.arc(bx, y - h * 0.15 * mid, r, Math.PI, 0);
  }
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
}

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, tint: string, shade: string, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = shade;
  cloudPath(ctx, x + w * 0.02, y + w * 0.03, w, seed);
  ctx.fill();
  ctx.fillStyle = tint;
  cloudPath(ctx, x, y, w, seed);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawBalloon(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, colors: [string, string]) {
  // Envelope
  const r = 18 * s;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,20,40,0.18)';
  ctx.beginPath();
  ctx.ellipse(2 * s, 2 * s, r, r * 1.15, 0, 0, Math.PI * 2);
  ctx.fill();
  // Vertical gores: nested ellipses in alternating colours
  const widths = [1, 0.72, 0.42, 0.14];
  widths.forEach((f, i) => {
    ctx.fillStyle = colors[i % 2]!;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * f, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  // Skirt + ropes + basket
  ctx.fillStyle = colors[1];
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, r * 0.95);
  ctx.lineTo(r * 0.45, r * 0.95);
  ctx.lineTo(r * 0.25, r * 1.3);
  ctx.lineTo(-r * 0.25, r * 1.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,30,0.7)';
  ctx.lineWidth = Math.max(0.6, s * 0.8);
  ctx.beginPath();
  ctx.moveTo(-r * 0.25, r * 1.3);
  ctx.lineTo(-r * 0.2, r * 1.62);
  ctx.moveTo(r * 0.25, r * 1.3);
  ctx.lineTo(r * 0.2, r * 1.62);
  ctx.stroke();
  ctx.fillStyle = '#8a5a35';
  ctx.fillRect(-r * 0.22, r * 1.6, r * 0.44, r * 0.3);
  ctx.restore();
}

export function drawPlane(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, dir: 1 | -1, contrail: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  // Contrail
  const g = ctx.createLinearGradient(-20, 0, -20 - contrail, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-20 - contrail, -3, contrail, 2.2);
  ctx.fillRect(-20 - contrail, 2, contrail, 2.2);
  // Fuselage
  ctx.fillStyle = '#e9e6f2';
  ctx.beginPath();
  ctx.moveTo(-26, -2.5);
  ctx.lineTo(20, -3);
  ctx.quadraticCurveTo(28, 0, 20, 3);
  ctx.lineTo(-24, 3);
  ctx.closePath();
  ctx.fill();
  // Wing + tail
  ctx.fillStyle = '#c9c4da';
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.lineTo(-10, 12);
  ctx.lineTo(-5, 12);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.lineTo(-27, -11);
  ctx.lineTo(-23, -11);
  ctx.lineTo(-15, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Original vulture silhouette: broad fingered wings, small bald head. */
export function drawVulture(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const lift = Math.sin(flap) * 3;
  ctx.fillStyle = '#3b2a35';
  // wings
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.quadraticCurveTo(-20, -6 - lift, -38, -4 - lift);
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(-38 + i * 3, 2 - lift + (i % 2) * 2);
  }
  ctx.quadraticCurveTo(-16, 6, -4, 4);
  ctx.lineTo(4, 4);
  ctx.quadraticCurveTo(16, 6, 26, 4 - lift);
  for (let i = 0; i < 5; i++) {
    ctx.lineTo(26 + i * 3, 2 - lift - (i % 2) * 2);
  }
  ctx.lineTo(38, -4 - lift);
  ctx.quadraticCurveTo(20, -6 - lift, 4, 0);
  ctx.closePath();
  ctx.fill();
  // body + neck ruff + head
  ctx.beginPath();
  ctx.ellipse(0, 2, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8ddd0';
  ctx.beginPath();
  ctx.arc(0, -3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8b0a2';
  ctx.beginPath();
  ctx.arc(0, -6, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Simple deciduous/conifer trees for the meadow edge. */
export function drawTree(ctx: CanvasRenderingContext2D, x: number, groundY: number, topY: number, kind: number, fill: string, shade: string) {
  const h = groundY - topY;
  const w = h * (kind === 0 ? 0.55 : 0.4);
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(x - h * 0.03, groundY - h * 0.35, h * 0.06, h * 0.35);
  if (kind === 0) {
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.06, topY + h * 0.38 + w * 0.04, w / 2, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, topY + h * 0.38, w / 2, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 0; i < 3; i++) {
      const ty = topY + i * h * 0.2;
      const tw = w * (0.45 + i * 0.28);
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(x + 3, ty + 2);
      ctx.lineTo(x + tw / 2 + 3, ty + h * 0.32 + 2);
      ctx.lineTo(x - tw / 2 + 3, ty + h * 0.32 + 2);
      ctx.fill();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, ty);
      ctx.lineTo(x + tw / 2, ty + h * 0.32);
      ctx.lineTo(x - tw / 2, ty + h * 0.32);
      ctx.fill();
    }
  }
}

export function grainTile(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const img = g.createImageData(128, 128);
  let seed = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = seed % 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 18;
  }
  g.putImageData(img, 0, 0);
  return c;
}
