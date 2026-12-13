// Renders figures with muscles from several cameras into one HTML page, then screenshots it.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
const [ids, out] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
await p.goto('http://localhost:5199/MuscleMap/#/about');
await p.waitForTimeout(800);
const html = await p.evaluate(async (ids) => {
  const R = await import('/MuscleMap/src/lib/pose/index.ts');
  const ex = await import('/MuscleMap/src/data/exercises.ts');
  const P = await import('/MuscleMap/src/data/poses.ts');
  let h = '';
  for (const id of ids.split(',')) {
    const e = ex.getExercise(id);
    const roles = ex.roleMap(e);
    const [s, en] = await Promise.all([P.poses.load(e.media.animation.start), P.poses.load(e.media.animation.end)]);
    h += `<h3 style="color:#fff;margin:4px">${id}</h3><div style="display:flex">`;
    for (const pose of [s, en]) for (const cam of ['front', 'side', 'back', 'three-quarter']) {
      h += `<div style="width:170px">${R.renderPoseSvg(pose, { camera: R.VIEW_CAMERAS[cam], muscles: roles, marks: false })}</div>`;
    }
    h += '</div>';
  }
  return h;
}, ids);
await p.setContent(`<body style="background:#0f1115;margin:0">${html}</body>`);
await p.screenshot({ path: out, fullPage: true });
await b.close();
