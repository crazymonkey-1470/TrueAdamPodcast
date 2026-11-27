// Regenerate PWA icons from the in-game bird. Run `npx vite --port 5174` first, then: node scripts/make-icons.cjs public
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:5174/');
  const out = process.argv[2];
  for (const [name, size, pad] of [['icon-192.png', 192, 0.18], ['icon-512.png', 512, 0.18], ['apple-touch-icon.png', 180, 0.14], ['icon-maskable-512.png', 512, 0.3]]) {
    const data = await p.evaluate(async ({ size, pad }) => {
      const { drawBird } = await import('/src/scene/bird.ts');
      const c = document.createElement('canvas'); c.width = c.height = size; const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, '#2c5cb8'); g.addColorStop(0.6, '#8fbbe8'); g.addColorStop(1, '#ffc9a3');
      ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
      const r = size * (0.5 - pad) * 0.62;
      drawBird(ctx, size * 0.47, size * 0.52, r, { pose: 'hover', wingPhase: 0.05, headBob: 0, tilt: 0.25, facing: 1 });
      return c.toDataURL('image/png');
    }, { size, pad });
    require('fs').writeFileSync(out + '/' + name, Buffer.from(data.split(',')[1], 'base64'));
  }
  await b.close();
})();
