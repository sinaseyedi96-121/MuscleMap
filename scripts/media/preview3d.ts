/**
 * Multi-camera preview: renders pose figures from all five cameras (front, side, back, top, three-quarter) into
 * one PNG sheet per exercise, so every angle can be checked by eye.
 *
 *   npx tsx scripts/media/preview3d.ts barbell-back-squat [more ids]   # .preview/3d/<id>.png
 *   npx tsx scripts/media/preview3d.ts --all                            # every folder in data/poses
 *   npx tsx scripts/media/preview3d.ts squat --frames=5                 # also in-between animation frames
 *   npx tsx scripts/media/preview3d.ts squat --yaw=30 --pitch=10        # add a sixth, custom camera
 *   npx tsx scripts/media/preview3d.ts squat --big                      # larger cells
 *   npx tsx scripts/media/preview3d.ts squat --hands-only               # only the hands close-ups (quick grip check)
 *
 * Rows: animation keyframes (start, [mid], end, or --frames in-between poses), each mistake pair (with the rings
 * of the exercise file, if it exists), then variation figures (var-*), then any other file in the folder.
 * The author's default camera is outlined. Errors from checkPose() are printed under the row.
 * Figures with palms get two more cards: the hands close up (as the app's Hands button shows them) in the default
 * camera and in the three-quarter view. Figures without palms are listed in yellow under their row.
 */
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkPose,
  defaultFocus,
  fitAspect,
  handBounds,
  hasPalms,
  normalizePose,
  poseAtProgress,
  poseBounds,
  renderPoseSvg,
  sameCamera,
  unionBounds,
  VIEW_CAMERAS,
  type Camera,
  type NormalizedPose,
  type Ring,
} from '../../src/lib/pose';
import { ExerciseSchema, type Exercise } from '../../src/schema/exercise';
import { PoseSchema } from '../../src/schema/pose';
import { PATHS, readJson, ROOT } from '../lib/files';

const argv = process.argv.slice(2);
const opt = (k: string) => argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const ids = argv.includes('--all') ? readdirSync(PATHS.poses).sort() : argv.filter((a) => !a.startsWith('--'));
const frames = Number(opt('frames') ?? 0);
const big = argv.includes('--big');
const handsOnly = argv.includes('--hands-only');
const CAMS: [string, Camera][] = Object.entries(VIEW_CAMERAS).map(([k, v]) => [k, v]);
if (opt('yaw') || opt('pitch')) CAMS.push(['custom', { yaw: Number(opt('yaw') ?? 0), pitch: Number(opt('pitch') ?? 0) }]);
if (!ids.length) {
  console.error('usage: preview3d.ts <exercise-id> [...] [--all] [--frames=N] [--yaw=Y --pitch=P] [--big]');
  process.exit(2);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const W = big ? 300 : 190;
const H = big ? 300 : 200;

interface Row {
  label: string;
  figures: { pose: NormalizedPose; rings?: Ring[]; caption: string }[];
  errors: string[];
}

function loadFolder(id: string): Map<string, { pose: NormalizedPose; errors: string[] }> {
  const out = new Map<string, { pose: NormalizedPose; errors: string[] }>();
  const dir = join(PATHS.poses, id);
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const name = f.replace(/\.json$/, '');
    const r = PoseSchema.safeParse(readJson(join(dir, f)).data);
    if (!r.success) {
      console.log(`  ${id}/${name}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
      continue;
    }
    const limit = name.endsWith('-wrong') ? 'wrong' : 'normal';
    out.set(name, { pose: normalizePose(r.data), errors: checkPose(r.data, { wrongFigure: limit === 'wrong' }) });
  }
  return out;
}

function rowsFor(id: string): Row[] {
  const poses = loadFolder(id);
  const exFile = join(PATHS.exercises, `${id}.json`);
  const ex: Exercise | undefined = existsSync(exFile) ? ExerciseSchema.safeParse(readJson(exFile).data).data : undefined;
  const rows: Row[] = [];
  const used = new Set<string>();
  const get = (n: string) => {
    used.add(n);
    return poses.get(n);
  };
  const start = get('start');
  const end = get('end');
  const mid = get('mid');
  if (start && end) {
    if (frames > 1) {
      const k = { start: start.pose, end: end.pose, mid: mid?.pose };
      rows.push({
        label: 'animation',
        figures: Array.from({ length: frames }, (_, i) => ({ pose: poseAtProgress(k, i / (frames - 1)), caption: `t = ${(i / (frames - 1)).toFixed(2)}` })),
        errors: [...start.errors, ...(mid?.errors ?? []), ...end.errors],
      });
    }
    for (const [n, p] of [
      ['start', start],
      ['mid', mid],
      ['end', end],
    ] as const) {
      if (p) rows.push({ label: n, figures: [{ pose: p.pose, caption: n }], errors: p.errors });
    }
  }
  const mistakes = ex?.mistakes ?? [...poses.keys()].filter((n) => n.endsWith('-wrong')).map((n) => ({ id: n.replace(/-wrong$/, ''), joint: undefined, focus: undefined }));
  for (const m of mistakes) {
    const w = get(`${m.id}-wrong`);
    const r = get(`${m.id}-right`);
    const figs: Row['figures'] = [];
    const ring = (p: NormalizedPose, kind: Ring['kind']): Ring[] =>
      (m.focus ?? (m.joint ? defaultFocus(m.joint, p.view) : [])).map((at) => ({ at, kind }));
    if (w) figs.push({ pose: w.pose, rings: ring(w.pose, 'wrong'), caption: 'wrong' });
    if (r) figs.push({ pose: r.pose, rings: ring(r.pose, 'right'), caption: 'right' });
    if (figs.length) rows.push({ label: m.id, figures: figs, errors: [...(w?.errors ?? []), ...(r?.errors ?? [])] });
  }
  for (const [n, p] of poses) {
    if (used.has(n)) continue;
    rows.push({ label: n, figures: [{ pose: p.pose, caption: n }], errors: p.errors });
  }
  return rows;
}

function sheet(id: string, rows: Row[]): string {
  let body = '';
  for (const row of rows) {
    body += `<h2>${esc(row.label)}</h2><div class="row">`;
    // A custom default camera (pose.camera not one of the presets) gets its own outlined card first.
    const own = row.figures[0].pose.camera;
    const cams: [string, Camera][] = CAMS.some(([, c]) => sameCamera(c, own)) ? CAMS : [[`default (yaw ${Math.round(own.yaw)}, pitch ${Math.round(own.pitch)})`, own], ...CAMS];
    for (const [camName, cam] of handsOnly ? [] : cams) {
      // Figures of one row share the framing per camera (as the app does for mistake pairs).
      const bounds = unionBounds(...row.figures.map((f) => poseBounds(f.pose, cam)));
      for (const f of row.figures) {
        const isDefault = sameCamera(cam, f.pose.camera);
        const svg = renderPoseSvg(f.pose, { camera: cam, bounds: row.figures.length > 1 ? bounds : undefined, rings: f.rings });
        body += `<div class="card${isDefault ? ' def' : ''}">${svg}<div class="cap">${esc(camName)}${row.figures.length > 1 ? ` · ${esc(f.caption)}` : ''}${isDefault ? ' (default)' : ''}</div></div>`;
      }
    }
    // Hands close-ups: default camera and three-quarter, the pair sharing one frame.
    if (row.figures.some((f) => hasPalms(f.pose))) {
      for (const [camName, camOf] of [
        ['hands', (p: NormalizedPose) => p.camera],
        ['hands · 3/4', () => VIEW_CAMERAS['three-quarter']],
      ] as const) {
        const cam = camOf(row.figures[0].pose);
        const bounds = fitAspect(unionBounds(...row.figures.map((f) => handBounds(f.pose, cam))), W / H);
        for (const f of row.figures) {
          const svg = renderPoseSvg(f.pose, { camera: cam, bounds, rings: f.rings });
          body += `<div class="card hands">${svg}<div class="cap">${esc(camName)}${row.figures.length > 1 ? ` · ${esc(f.caption)}` : ''}</div></div>`;
        }
      }
    }
    body += `</div>`;
    const noPalms = row.figures.filter((f) => !hasPalms(f.pose)).map((f) => f.caption);
    if (noPalms.length) body += `<div class="warn">no palms: ${esc(noPalms.join(', '))}</div>`;
    if (row.errors.length) body += `<div class="err">${esc([...new Set(row.errors)].join('\n'))}</div>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:14px;background:#0f1115;color:#e8ecf2;font:12px/1.3 system-ui,sans-serif}
    h1{font-size:17px;margin:0 0 8px} h2{font-size:13px;margin:12px 0 6px;color:#aab4c3}
    .row{display:flex;flex-wrap:wrap;gap:6px}
    .card{background:#171a21;border:1px solid #262b35;border-radius:8px;padding:5px;width:${W}px}
    .card.def{border-color:#46d39a}
    .card.hands{border-color:#e8b984}
    .warn{color:#f5c451;font-size:11px;margin-top:4px}
    .card svg{display:block;width:100%;height:${H}px}
    .cap{font-size:10.5px;color:#aab4c3;margin-top:3px}
    .err{color:#ff6b5e;white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:11px;margin-top:4px}
  </style></head><body><h1>${esc(id)}</h1>${body}</body></html>`;
}

const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: (W + 20) * 8 + 50, height: 800 }, deviceScaleFactor: 1 });
mkdirSync(join(ROOT, '.preview', '3d'), { recursive: true });
for (const id of ids) {
  const rows = rowsFor(id);
  if (!rows.length) {
    console.log(`${id}: no poses`);
    continue;
  }
  await page.setContent(sheet(id, rows), { waitUntil: 'load' });
  const file = join(ROOT, '.preview', '3d', `${id}.png`);
  await page.screenshot({ path: file, fullPage: true });
  const nErr = rows.reduce((s, r) => s + r.errors.length, 0);
  console.log(`wrote .preview/3d/${id}.png${nErr ? ` (${nErr} problem(s))` : ''}`);
}
await browser.close();
