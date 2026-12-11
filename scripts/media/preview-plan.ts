/**
 * Renders the pose figures of the mistake plan to PNG contact sheets, so they can be checked
 * before the exercise files exist (scripts/preview-figures.ts needs data/exercises/<id>.json).
 *
 *   npx tsx scripts/media/preview-plan.ts --filter=bench          # exercises whose id contains "bench"
 *   npx tsx scripts/media/preview-plan.ts --filter=push-up --big  # larger cards for detail checks
 *   npx tsx scripts/media/preview-plan.ts --filter=squat --frames=9
 *
 * Output: .preview/media/<exercise-id>.png (animation frames, then each mistake pair with its ring).
 */
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  animationBounds,
  defaultFocus,
  normalizePose,
  poseAtProgress,
  poseBounds,
  renderPoseSvg,
  unionBounds,
  type NormalizedPose,
} from '../../src/lib/pose';
import type { JointAtRisk, PoseJoint } from '../../src/schema/constants';
import { PoseSchema } from '../../src/schema/pose';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const filter = args.filter ?? '';
const big = args.big === 'true';
const frames = Math.max(2, Number(args.frames ?? 5));

interface Planned {
  id: string;
  title: string;
  joint: JointAtRisk;
  view: 'side' | 'front';
  focus?: PoseJoint[];
  wrong: string;
  right: string;
}
const plan = JSON.parse(readFileSync(join(ROOT, 'docs', 'build', 'mistake-plan.json'), 'utf8')) as Record<string, Planned[]>;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const W = big ? 420 : 220;
const H = big ? 440 : 230;

const page = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><style>
  body{margin:0;padding:16px;background:#0f1115;color:#e8ecf2;font:13px/1.35 system-ui,sans-serif}
  h1{font-size:18px;margin:0 0 12px} h2{font-size:14px;margin:18px 0 8px;color:#aab4c3}
  .row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}
  .card{background:#171a21;border:1px solid #262b35;border-radius:10px;padding:8px;width:${W}px}
  .card svg{display:block;width:100%;height:${H}px}
  .cap{font-size:11px;color:#aab4c3;margin-top:4px}
  .desc{font-size:11px;color:#7d8796;max-width:${2 * W + 30}px;margin:2px 0 6px}
  .err{color:#ff6b5e;white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:11px}
</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
const card = (svg: string, caption: string) => `<div class="card">${svg}<div class="cap">${esc(caption)}</div></div>`;

function load(id: string): { poses: Map<string, NormalizedPose>; errors: string[] } {
  const dir = join(ROOT, 'data', 'poses', id);
  const poses = new Map<string, NormalizedPose>();
  const errors: string[] = [];
  if (!existsSync(dir)) return { poses, errors: [`no folder data/poses/${id}`] };
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    try {
      const r = PoseSchema.safeParse(JSON.parse(readFileSync(join(dir, f), 'utf8')));
      if (r.success) poses.set(f.replace(/\.json$/, ''), normalizePose(r.data));
      else errors.push(`${f}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    } catch (e) {
      errors.push(`${f}: ${(e as Error).message}`);
    }
  }
  return { poses, errors };
}

const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
const pw = await browser.newPage({ viewport: { width: big ? 1320 : 1250, height: 800 }, deviceScaleFactor: 1 });
mkdirSync(join(ROOT, '.preview', 'media'), { recursive: true });

for (const [id, mistakes] of Object.entries(plan)) {
  if (filter && !id.includes(filter)) continue;
  const { poses, errors } = load(id);
  let body = errors.length ? `<div class="err">${esc(errors.join('\n'))}</div>` : '';
  const start = poses.get('start');
  const end = poses.get('end');
  if (start && end) {
    const k = { start, end, mid: poses.get('mid') };
    const bounds = animationBounds(k);
    body += `<h2>Animation (start → ${k.mid ? 'mid → ' : ''}end)</h2><div class="row">`;
    for (let i = 0; i < frames; i++) {
      const t = i / (frames - 1);
      body += card(renderPoseSvg(poseAtProgress(k, t), { bounds }), `t = ${Math.round(t * 100) / 100}`);
    }
    body += `</div>`;
  } else body += `<p class="err">animation keyframes missing</p>`;

  body += `<h2>Mistakes (wrong | right)</h2>`;
  for (const m of mistakes) {
    const w = poses.get(`${m.id}-wrong`);
    const r = poses.get(`${m.id}-right`);
    if (!w || !r) {
      body += `<p class="err">${esc(m.id)}: missing ${!w ? 'wrong' : ''} ${!r ? 'right' : ''}</p>`;
      continue;
    }
    const bounds = unionBounds(poseBounds(w), poseBounds(r));
    const fw = m.focus ?? defaultFocus(m.joint, w.view);
    const fr = m.focus ?? defaultFocus(m.joint, r.view);
    body += `<div class="desc"><b>${esc(m.title)}</b> (${m.joint}, ${m.view}). ✕ ${esc(m.wrong)} ✓ ${esc(m.right)}</div>`;
    body += `<div class="row">${card(renderPoseSvg(w, { bounds, rings: fw.map((at) => ({ at, kind: 'wrong' as const })) }), `WRONG · ${m.id}`)}${card(
      renderPoseSvg(r, { bounds, rings: fr.map((at) => ({ at, kind: 'right' as const })) }),
      `RIGHT · ${m.id}`,
    )}</div>`;
  }
  const known = new Set(['start', 'end', 'mid', ...mistakes.flatMap((m) => [`${m.id}-wrong`, `${m.id}-right`])]);
  const extra = [...poses.keys()].filter((k) => !known.has(k));
  if (extra.length) body += `<p class="err">not in the plan: ${esc(extra.join(', '))}</p>`;

  await pw.setContent(page(id, body), { waitUntil: 'load' });
  const file = join(ROOT, '.preview', 'media', `${id}.png`);
  await pw.screenshot({ path: file, fullPage: true });
  console.log('wrote', `.preview/media/${id}.png`);
}
await browser.close();
