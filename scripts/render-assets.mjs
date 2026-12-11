// Renders the still images in public/renders from the same 3D models the homepage uses.
//   node scripts/render-assets.mjs
// Needs the Playwright Chromium (npx playwright install chromium). No network and no third-party images.
import { mkdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const MODELS = ['bed', 'sofa', 'dining', 'wardrobe', 'coffee-table', 'stool'];
const ANGLE = { bed: 0.72, sofa: 0.5, dining: 0.55, wardrobe: 0.5, 'coffee-table': 0.62, stool: 0.5 };

const bundle = await build({
  stdin: {
    contents: `
      import { createStage } from './src/lib/three/stage.ts';
      import { buildFurniture, disposeObject } from './src/lib/three/furniture.ts';
      window.render = (kind, angle, w, h) => {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const stage = createStage(canvas, { pixelRatio: 1, preserve: true });
        const model = buildFurniture(kind);
        stage.resize(w, h);
        stage.setModel(model);
        stage.turntable.rotation.y = angle;
        stage.render();
        const url = canvas.toDataURL('image/png');
        disposeObject(model); stage.dispose(); stage.renderer.forceContextLoss();
        return url;
      };`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2022',
});

await mkdir('public/renders', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('page error:', e.message));
await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
await page.addScriptTag({ content: bundle.outputFiles[0].text });

for (const kind of MODELS) {
  // rendered at 2x then downscaled: smooth edges
  const url = await page.evaluate(([k, a]) => window.render(k, a, 2400, 1800), [kind, ANGLE[kind]]);
  const png = Buffer.from(url.split(',')[1], 'base64');
  const out = `public/renders/${kind}.webp`;
  const info = await sharp(png).resize(1200, 900).webp({ quality: 88, alphaQuality: 90 }).toFile(out);
  console.log(out, `${Math.round(info.size / 1024)} KB`);
}
await browser.close();
