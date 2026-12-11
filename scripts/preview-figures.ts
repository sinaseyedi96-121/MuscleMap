/**
 * Renders figures to PNG contact sheets in .preview/ so they can be inspected by eye. Pose figures are drawn in
 * their default camera only; scripts/media/preview3d.ts shows every camera.
 *
 *   npm run figures:preview                      # everything
 *   npm run figures:preview -- --only=poses      # pose figures only (animations + mistake pairs)
 *   npm run figures:preview -- --only=anatomy    # anatomy SVGs only (surface + deep views)
 *   npm run figures:preview -- --filter=curl     # only exercises / files whose name contains "curl"
 *
 * Output: .preview/poses/<exercise-id>.png, .preview/poses/_unreferenced.png,
 *         .preview/anatomy/<file>-surface.png, .preview/anatomy/<file>-deep.png
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { defaultFocus, normalizePose, poseAtProgress, poseBounds, renderPoseSvg, sampleFrames, unionBounds, type NormalizedPose } from '../src/lib/pose';
import { ExerciseSchema, type Exercise } from '../src/schema/exercise';
import { MusclesFileSchema } from '../src/schema/muscle';
import { PoseSchema } from '../src/schema/pose';
import { anatomyFiles, exerciseFiles, PATHS, poseFiles, readJson, ROOT } from './lib/files';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const only = args.only ?? 'all';
const filter = args.filter ?? '';
const OUT = join(ROOT, '.preview');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function page(title: string, body: string, extraCss = ''): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;padding:16px;background:#0f1115;color:#e8ecf2;font:13px/1.35 system-ui,sans-serif}
    h1{font-size:18px;margin:0 0 12px} h2{font-size:14px;margin:18px 0 8px;color:#aab4c3}
    .row{display:flex;flex-wrap:wrap;gap:10px}
    .card{background:#171a21;border:1px solid #262b35;border-radius:10px;padding:8px;width:220px}
    .card.wide{width:auto}
    .card svg{display:block;width:100%;height:230px}
    .cap{font-size:11px;color:#aab4c3;margin-top:4px;word-break:break-all}
    .err{color:#ff6b5e;white-space:pre-wrap;font-family:ui-monospace,monospace;font-size:11px}
    ${extraCss}
  </style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
}

const card = (svg: string, caption: string, extra = '') => `<div class="card ${extra}">${svg}<div class="cap">${esc(caption)}</div></div>`;

async function main() {
  const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
  const pw = await browser.newPage({ viewport: { width: 1250, height: 800 }, deviceScaleFactor: 1 });
  const shoot = async (html: string, file: string) => {
    await pw.setContent(html, { waitUntil: 'load' });
    await pw.screenshot({ path: file, fullPage: true });
    console.log('wrote', file.replace(ROOT, '.'));
  };

  // ------------------------------------------------------------------ poses
  if (only === 'all' || only === 'poses') {
    mkdirSync(join(OUT, 'poses'), { recursive: true });
    const files = poseFiles();
    const poses = new Map<string, NormalizedPose>();
    const errors: string[] = [];
    for (const [ref, file] of files) {
      const j = readJson(file);
      const parsed = PoseSchema.safeParse(j.data);
      if (j.error) errors.push(`${ref}: ${j.error}`);
      else if (!parsed.success) errors.push(`${ref}: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
      else poses.set(ref, normalizePose(parsed.data));
    }
    const used = new Set<string>();
    const exercises: Exercise[] = [];
    for (const f of exerciseFiles()) {
      const r = ExerciseSchema.safeParse(readJson(f).data);
      if (r.success) exercises.push(r.data);
      else errors.push(`${basename(f)}: exercise does not parse (run npm run validate)`);
    }
    for (const ex of exercises) {
      if (filter && !ex.id.includes(filter)) continue;
      let body = '';
      const anim = ex.media.animation;
      if (anim) {
        const k = { start: poses.get(anim.start), end: poses.get(anim.end), mid: anim.mid ? poses.get(anim.mid) : undefined };
        [anim.start, anim.end, anim.mid].forEach((r) => r && used.add(r));
        if (k.start && k.end) {
          const kf = { start: k.start, end: k.end, mid: k.mid };
          const bounds = unionBounds(...sampleFrames(kf).map((f) => poseBounds(f, kf.start.camera)));
          body += `<h2>Animation (start → end)</h2><div class="row">`;
          for (const t of [0, 0.25, 0.5, 0.75, 1]) body += card(renderPoseSvg(poseAtProgress(kf, t), { bounds, camera: kf.start.camera }), `t = ${t}`);
          body += `</div>`;
        } else body += `<p class="err">animation pose missing: ${esc(JSON.stringify(anim))}</p>`;
      }
      body += `<h2>Mistakes (wrong | right)</h2>`;
      for (const m of ex.mistakes) {
        used.add(m.figureWrong);
        used.add(m.figureRight);
        const w = poses.get(m.figureWrong);
        const r = poses.get(m.figureRight);
        if (!w || !r) {
          body += `<p class="err">${esc(m.id)}: missing ${!w ? m.figureWrong : ''} ${!r ? m.figureRight : ''}</p>`;
          continue;
        }
        const bounds = unionBounds(poseBounds(w, w.camera), poseBounds(r, w.camera));
        const focusW = m.focus ?? defaultFocus(m.joint, w.view);
        const focusR = m.focus ?? defaultFocus(m.joint, r.view);
        body += `<div class="row">${card(renderPoseSvg(w, { bounds, rings: focusW.map((at) => ({ at, kind: 'wrong' as const })) }), `WRONG · ${m.title} (${m.joint})`)}${card(
          renderPoseSvg(r, { bounds, camera: w.camera, rings: focusR.map((at) => ({ at, kind: 'right' as const })) }),
          `RIGHT · ${m.figureRight}`,
        )}</div>`;
      }
      for (const v of ex.variations) {
        if (!v.pose) continue;
        used.add(v.pose);
        const p = poses.get(v.pose);
        body += p ? `<div class="row">${card(renderPoseSvg(p), `variation: ${v.label}`)}</div>` : `<p class="err">variation pose missing: ${v.pose}</p>`;
      }
      await shoot(page(`${ex.name} (${ex.id})`, body), join(OUT, 'poses', `${ex.id}.png`));
    }
    const unreferenced = [...poses.keys()].filter((r) => !used.has(r) && (!filter || r.includes(filter)));
    if (unreferenced.length || errors.length) {
      let body = errors.length ? `<h2>Errors</h2><div class="err">${esc(errors.join('\n'))}</div>` : '';
      if (unreferenced.length) {
        body += `<h2>Poses not referenced by any exercise</h2><div class="row">`;
        for (const r of unreferenced) body += card(renderPoseSvg(poses.get(r)!), r);
        body += `</div>`;
      }
      await shoot(page('Unreferenced poses / errors', body), join(OUT, 'poses', '_unreferenced.png'));
    }
  }

  // ------------------------------------------------------------------ anatomy
  if (only === 'all' || only === 'anatomy') {
    mkdirSync(join(OUT, 'anatomy'), { recursive: true });
    const musclesParsed = MusclesFileSchema.safeParse(readJson(PATHS.muscles).data);
    const muscles = musclesParsed.success ? musclesParsed.data : [];
    const names = Object.fromEntries(muscles.map((m) => [m.id, m.commonName]));
    // Spread hues so neighbouring muscles are easy to tell apart.
    const colorCss = muscles
      .map((m, i) => {
        const hue = (i * 137.508) % 360;
        return `[data-muscle="${m.id}"] :is(path,polygon,ellipse,circle,rect){fill:hsl(${hue.toFixed(0)} 60% 52%);fill-opacity:.85;stroke:#0b0d11;stroke-width:1}`;
      })
      .join('\n');
    // Detail figures carry a data-anchor per muscle. Body maps do not: there each muscle is labelled at the
    // centre of its largest shape on the viewer's left half (the figures are mirrored about x = 200).
    const labelScript = `<script>(() => {
      const names=${JSON.stringify(names)};
      const anchorOf=(g)=>{
        const a=g.getAttribute('data-anchor'); if (a) return a.split(',').map(Number);
        const boxes=[...g.querySelectorAll('path,polygon,ellipse,circle,rect')].map((s)=>s.getBBox()).filter((b)=>b.width*b.height>0);
        if (!boxes.length) return null;
        const left=boxes.filter((b)=>b.x+b.width/2<200);
        const b=(left.length?left:boxes).reduce((m,o)=>(o.width*o.height>m.width*m.height?o:m));
        return [b.x+b.width/2,b.y+b.height/2];
      };
      for (const g of document.querySelectorAll('[data-muscle]')) {
        const p=anchorOf(g); if (!p) continue;
        const svg=g.ownerSVGElement; const [x,y]=p;
        const t=document.createElementNS('http://www.w3.org/2000/svg','text');
        const deep=/deep/.test(g.closest('[data-layer]')?.getAttribute('data-layer')||'');
        t.setAttribute('x',x+4); t.setAttribute('y',y+3); t.setAttribute('class',deep?'lbl lbl-deep':'lbl');
        t.textContent=(names[g.dataset.muscle]||'?? '+g.dataset.muscle); svg.appendChild(t);
        const c=document.createElementNS('http://www.w3.org/2000/svg','circle');
        c.setAttribute('cx',x); c.setAttribute('cy',y); c.setAttribute('r',2.5); c.setAttribute('class',deep?'dot lbl-deep':'dot'); svg.appendChild(c);
      }
    })();</script>`;
    for (const file of anatomyFiles()) {
      const name = basename(file, '.svg');
      if (filter && !name.includes(filter)) continue;
      const svg = readFileSync(file, 'utf8');
      for (const mode of ['surface', 'deep'] as const) {
        const css = `
          .fig svg{width:100%;height:auto;max-height:1500px;background:#12151b}
          ${colorCss}
          [data-layer="silhouette"] :is(path,polygon,ellipse,circle,rect){fill:#2a2f38;stroke:#4a5260}
          [data-layer="deep"]{display:${mode === 'deep' ? 'inline' : 'none'}}
          [data-layer="deep-details"]{display:${mode === 'deep' ? 'inline' : 'none'}}
          ${mode === 'deep' ? '[data-layer="superficial"]{opacity:.22}' : ''}
          [data-layer="deep"] [data-muscle] :is(path,polygon,ellipse,circle,rect){stroke:#fff;stroke-dasharray:4 3;stroke-width:1.2}
          .lbl{font:600 9px system-ui;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:2.5px}
          .dot{fill:#fff}
          ${mode === 'surface' ? '.lbl-deep{display:none}' : ''}`;
        await shoot(page(`${name} — ${mode} layer`, `<div class="fig">${svg}</div>${labelScript}`, css), join(OUT, 'anatomy', `${name}-${mode}.png`));
      }
    }
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
