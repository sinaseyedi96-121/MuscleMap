/**
 * All data checks, shared by `npm run validate` (scripts/validate.ts) and the unit tests.
 *
 * Full mode (default) is what the build and CI run: anything missing is an error.
 * Partial mode (`--partial`) is for work in progress: missing files and missing coverage
 * become warnings, but everything that exists must still be valid.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { JSDOM } from 'jsdom';
import { z } from 'zod';
import { en } from '../../src/i18n/en';
import { DETAIL_REGIONS } from '../../src/schema/constants';
import { ExerciseSchema, PhotoSchema, type Exercise } from '../../src/schema/exercise';
import { MusclesFileSchema, SlugSchema, type Muscle } from '../../src/schema/muscle';
import { PainsFileSchema } from '../../src/schema/pain';
import { TendonsFileSchema } from '../../src/schema/tendon';
import { TENDON_PATCHES } from '../../src/lib/pose/muscles';
import { PoseSchema } from '../../src/schema/pose';
import { checkPose, normalizePose, renderPoseSvg, VIEW_CAMERAS } from '../../src/lib/pose';
import { anatomyFiles, exerciseFiles, PATHS, photoFiles, poseFiles, readJson, rel, ROOT } from './files';

export const AREAS = ['muscles', 'exercises', 'anatomy', 'poses', 'photos', 'tendons', 'pains'] as const;
export type Area = (typeof AREAS)[number];

export interface Issue {
  level: 'error' | 'warning';
  area: Area;
  /** Path relative to the repo root. */
  file: string;
  message: string;
}

export interface CheckOptions {
  /** Work-in-progress mode: missing files / coverage are warnings instead of errors. */
  partial?: boolean;
  /** Report only these areas (all checks still run, so cross-references stay correct). */
  only?: Area[];
}

export interface CheckResult {
  issues: Issue[];
  counts: { muscles: number; exercises: number; poses: number; anatomy: number; photos: number };
}

export const MISTAKE_PLAN = join(ROOT, 'docs', 'build', 'mistake-plan.json');
export const PHOTO_MANIFEST = join(PATHS.photos, 'manifest.json');

const BODY_MAPS = { 'body-front.svg': 'front', 'body-back.svg': 'back' } as const;
const LAYER_VALUES = new Set(['silhouette', 'superficial', 'deep', 'details', 'deep-details', 'tendons']);
const SHAPES = 'path,polygon,polyline,ellipse,circle,rect,line';
const FORBIDDEN_TAGS = new Set(['script', 'style', 'foreignObject', 'image', 'iframe', 'a', 'use', 'link', 'text', 'tspan']);
const ANCHOR = /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/;
const MAX_PHOTO_BYTES = 350_000;

const PlannedMistake = z.object({
  id: SlugSchema,
  joint: z.string(),
  view: z.enum(['side', 'front']),
});
const MistakePlanSchema = z.record(SlugSchema, z.array(PlannedMistake));
const PhotoManifestSchema = z.record(SlugSchema, z.array(PhotoSchema));

export function formatIssue(i: Issue): string {
  return `[${i.area}] ${i.file}: ${i.message}`;
}

export function runChecks(opts: CheckOptions = {}): CheckResult {
  const partial = !!opts.partial;
  const issues: Issue[] = [];
  const add = (level: Issue['level'], area: Area, file: string, message: string) => {
    if (!opts.only || opts.only.includes(area)) issues.push({ level, area, file: rel(ROOT, file), message });
  };
  const err = (area: Area, file: string, msg: string) => add('error', area, file, msg);
  const warn = (area: Area, file: string, msg: string) => add('warning', area, file, msg);
  /** Something that is not there yet: an error in full mode, a to-do warning in partial mode. */
  const missing = (area: Area, file: string, msg: string) => add(partial ? 'warning' : 'error', area, file, msg);
  const zodIssues = (area: Area, file: string, e: z.ZodError) => {
    for (const i of e.issues) err(area, file, `${i.path.length ? i.path.join('.') + ': ' : ''}${i.message}`);
  };

  // ------------------------------------------------------------------ muscles
  let muscles: Muscle[] = [];
  const mj = readJson(PATHS.muscles);
  if (mj.error) err('muscles', PATHS.muscles, `not valid JSON: ${mj.error}`);
  else {
    const r = MusclesFileSchema.safeParse(mj.data);
    if (r.success) muscles = r.data;
    else zodIssues('muscles', PATHS.muscles, r.error);
  }
  const muscleById = new Map(muscles.map((m) => [m.id, m]));

  // ------------------------------------------------------------------ exercises
  const exercises: Exercise[] = [];
  const exFile = new Map<string, string>();
  for (const file of exerciseFiles()) {
    const j = readJson(file);
    if (j.error) {
      err('exercises', file, `not valid JSON: ${j.error}`);
      continue;
    }
    const r = ExerciseSchema.safeParse(j.data);
    if (!r.success) {
      zodIssues('exercises', file, r.error);
      continue;
    }
    const ex = r.data;
    if (basename(file) !== `${ex.id}.json`) err('exercises', file, `file name must be "${ex.id}.json"`);
    if (exFile.has(ex.id)) {
      err('exercises', file, `duplicate exercise id "${ex.id}"`);
      continue;
    }
    exercises.push(ex);
    exFile.set(ex.id, file);

    const all = new Set([...ex.muscles.primary, ...ex.muscles.secondary, ...ex.muscles.stabilizers]);
    for (const role of ['primary', 'secondary', 'stabilizers'] as const) {
      for (const id of ex.muscles[role]) {
        if (muscles.length && !muscleById.has(id)) err('exercises', file, `muscles.${role}: unknown muscle "${id}"`);
      }
    }
    ex.variations.forEach((v, i) => {
      for (const id of [...v.emphasis.primary, ...v.emphasis.secondary]) {
        if (muscles.length && !muscleById.has(id)) err('exercises', file, `variations.${i} (${v.id}): unknown muscle "${id}"`);
        else if (!all.has(id)) warn('exercises', file, `variations.${i} (${v.id}): "${id}" is not in the exercise's muscle lists; add it there if it really works`);
      }
    });
  }

  // Mistake plan (build-time contract between content and figures).
  let plan: z.infer<typeof MistakePlanSchema> | undefined;
  if (existsSync(MISTAKE_PLAN)) {
    const j = readJson(MISTAKE_PLAN);
    const r = MistakePlanSchema.safeParse(j.data);
    if (j.error || !r.success) err('exercises', MISTAKE_PLAN, `invalid mistake plan: ${j.error ?? r.error?.issues[0]?.message}`);
    else plan = r.data;
  }
  if (plan) {
    for (const ex of exercises) {
      const planned = plan[ex.id];
      if (!planned) continue;
      const got = ex.mistakes.map((m) => `${m.id}:${m.joint}`).join(', ');
      const want = planned.map((m) => `${m.id}:${m.joint}`).join(', ');
      if (got !== want) err('exercises', exFile.get(ex.id)!, `mistakes must match docs/build/mistake-plan.json (id:joint): expected [${want}], got [${got}]`);
    }
  }

  // ------------------------------------------------------------------ poses
  const poses = poseFiles();
  const poseView = new Map<string, { view: string }>();
  for (const [ref, file] of poses) {
    const j = readJson(file);
    if (j.error) {
      err('poses', file, `not valid JSON: ${j.error}`);
      continue;
    }
    const r = PoseSchema.safeParse(j.data);
    if (!r.success) {
      zodIssues('poses', file, r.error);
      continue;
    }
    const n = normalizePose(r.data);
    poseView.set(ref, { view: n.view });
    // Bone lengths are always exact. Auto-converted v1 figures (placeholders until a hand-checked fk3d generator
    // replaces them) only get warnings for wrong-way elbows / knees and the floor.
    const auto = (r.data.note ?? '').startsWith('auto-converted');
    for (const problem of checkPose(r.data, { wrongFigure: ref.endsWith('-wrong') })) {
      if (auto && !problem.startsWith('bone ')) warn('poses', file, `${problem} (auto-converted figure)`);
      else err('poses', file, problem);
    }
    const svg = renderPoseSvg(n);
    if (/NaN|Infinity/.test(svg)) err('poses', file, 'renders with NaN/Infinity coordinates (check props and marks)');
    for (const cam of ['front', 'side', 'top', 'three-quarter'] as const) {
      if (/NaN|Infinity/.test(renderPoseSvg(n, { camera: VIEW_CAMERAS[cam] }))) err('poses', file, `renders with NaN/Infinity coordinates in the ${cam} view`);
    }
  }

  const referenced = new Set<string>();
  const needPose = (ref: string, file: string, where: string) => {
    referenced.add(ref);
    if (!poses.has(ref)) missing('poses', file, `${where}: pose "${ref}" not found (data/poses/${ref}.json)`);
  };
  for (const ex of exercises) {
    const file = exFile.get(ex.id)!;
    const anim = ex.media.animation;
    if (anim) {
      needPose(anim.start, file, 'media.animation.start');
      needPose(anim.end, file, 'media.animation.end');
      if (anim.mid) needPose(anim.mid, file, 'media.animation.mid');
      const keys = [anim.start, anim.mid, anim.end].filter((k): k is string => !!k).map((k) => poseView.get(k));
      if (keys.every(Boolean) && new Set(keys.map((k) => k!.view)).size > 1) {
        warn('poses', file, 'animation keyframes use different default views; the animation starts in the view of "start"');
      }
    }
    ex.mistakes.forEach((m, i) => {
      needPose(m.figureWrong, file, `mistakes.${i}.figureWrong`);
      needPose(m.figureRight, file, `mistakes.${i}.figureRight`);
      const a = poseView.get(m.figureWrong);
      const b = poseView.get(m.figureRight);
      if (a && b && a.view !== b.view) warn('poses', file, `mistakes.${i} (${m.id}): wrong and right figures use different default views (the pair starts in the wrong figure's view)`);
    });
    ex.variations.forEach((v, i) => {
      if (v.pose) needPose(v.pose, file, `variations.${i}.pose`);
      if (v.animation) for (const k of ['start', 'end', 'mid'] as const) if (v.animation[k]) needPose(v.animation[k], file, `variations.${i}.animation.${k}`);
    });
  }
  if (plan) {
    // Gives the figure author a to-do list before the exercise files exist.
    for (const [id, planned] of Object.entries(plan)) {
      if (exFile.has(id)) continue;
      for (const ref of [`${id}/start`, `${id}/end`]) needPose(ref, MISTAKE_PLAN, `${id} animation`);
      for (const m of planned) {
        for (const ref of [`${id}/${m.id}-wrong`, `${id}/${m.id}-right`]) {
          needPose(ref, MISTAKE_PLAN, `${id} mistake "${m.id}"`);
          const pv = poseView.get(ref);
          if (pv && pv.view !== m.view && pv.view !== 'top') warn('poses', poses.get(ref)!, `planned view is "${m.view}" but the pose uses "${pv.view}"`);
        }
      }
    }
  }
  for (const [ref, file] of poses) if (!referenced.has(ref)) warn('poses', file, 'not used by any exercise');

  // ------------------------------------------------------------------ anatomy
  const svgFiles = anatomyFiles();
  const expected = [...Object.keys(BODY_MAPS), ...DETAIL_REGIONS.map((r) => `detail-${r}.svg`)];
  for (const name of expected) {
    if (!svgFiles.some((f) => basename(f) === name)) missing('anatomy', join(PATHS.anatomy, name), 'file missing');
  }
  const bodyMap: Record<'front' | 'back', Set<string> | undefined> = { front: undefined, back: undefined };
  const detailMuscles = new Map<string, Set<string>>();
  const parser = new new JSDOM('').window.DOMParser();
  for (const file of svgFiles) {
    const name = basename(file);
    if (!expected.includes(name)) warn('anatomy', file, 'unexpected file (expected body-front.svg, body-back.svg or detail-<region>.svg)');
    const doc = parser.parseFromString(readFileSync(file, 'utf8'), 'image/svg+xml');
    const perr = doc.getElementsByTagName('parsererror')[0];
    const root = doc.documentElement;
    if (perr || !root || root.localName !== 'svg') {
      err('anatomy', file, `not a valid SVG document${perr ? `: ${perr.textContent?.trim().slice(0, 200)}` : ''}`);
      continue;
    }
    if (!/^\s*-?[\d.]+\s+-?[\d.]+\s+[\d.]+\s+[\d.]+\s*$/.test(root.getAttribute('viewBox') ?? '')) err('anatomy', file, 'root <svg> needs a numeric viewBox');
    const view = BODY_MAPS[name as keyof typeof BODY_MAPS];
    const isDetail = name.startsWith('detail-');

    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (FORBIDDEN_TAGS.has(el.localName)) err('anatomy', file, `<${el.localName}> is not allowed`);
      for (const attr of el.attributes) {
        if (/^on/i.test(attr.name)) err('anatomy', file, `event attribute ${attr.name} is not allowed`);
        if (attr.name === 'style') err('anatomy', file, `style attribute on <${el.localName}> is not allowed (the app sets colors with CSS)`);
        if (attr.localName === 'href' && !attr.value.startsWith('#')) err('anatomy', file, `external reference ${attr.value} is not allowed`);
        if (attr.name === 'id' && !(view && el.hasAttribute('data-muscle'))) {
          err('anatomy', file, `id="${attr.value}": ids are only allowed on muscle groups in body maps`);
        }
      }
      const layer = el.getAttribute('data-layer');
      if (layer !== null && !LAYER_VALUES.has(layer)) err('anatomy', file, `unknown data-layer="${layer}"`);
    }

    const found = new Map<string, number>();
    for (const g of root.querySelectorAll('[data-muscle]')) {
      const id = g.getAttribute('data-muscle') ?? '';
      const m = muscleById.get(id);
      if (!m) {
        err('anatomy', file, `data-muscle="${id}" is not in data/muscles.json`);
        continue;
      }
      found.set(id, (found.get(id) ?? 0) + 1);
      if (g.parentElement?.closest('[data-muscle]')) err('anatomy', file, `"${id}": muscle groups must not be nested`);
      if (!g.matches(SHAPES) && !g.querySelector(SHAPES)) err('anatomy', file, `"${id}": group has no shapes`);
      const layer = g.closest('[data-layer]')?.getAttribute('data-layer') ?? 'none';
      if (layer !== m.layer) err('anatomy', file, `"${id}" is a ${m.layer} muscle but sits in data-layer="${layer}"`);
      if (view && g.getAttribute('id') !== id) err('anatomy', file, `"${id}": body-map muscle groups need id="${id}"`);
      if (isDetail && !ANCHOR.test(g.getAttribute('data-anchor') ?? '')) err('anatomy', file, `"${id}": needs data-anchor="x,y" for its label`);
    }
    for (const p of root.querySelectorAll('[data-panel]')) {
      const panel = p.getAttribute('data-panel') ?? '';
      if (!(panel in en.panels)) err('anatomy', file, `data-panel="${panel}" must be one of: ${Object.keys(en.panels).join(', ')}`);
    }
    for (const p of root.querySelectorAll('[data-part]')) {
      const part = p.getAttribute('data-part') ?? '';
      if (!(part in en.muscleParts)) err('anatomy', file, `data-part="${part}" has no label in src/i18n/en.ts (muscleParts)`);
      if (!p.closest('[data-muscle]')) err('anatomy', file, `data-part="${part}" must be inside a muscle group`);
      if (!ANCHOR.test(p.getAttribute('data-part-anchor') ?? '')) err('anatomy', file, `data-part="${part}" needs data-part-anchor="x,y"`);
    }
    if (view) {
      for (const [id, n] of found) if (n > 1) err('anatomy', file, `"${id}" appears ${n} times; use one group per muscle (both sides inside it)`);
      bodyMap[view] = new Set(found.keys());
    }
    if (isDetail) detailMuscles.set(name.replace(/^detail-|\.svg$/g, ''), new Set(found.keys()));
  }

  for (const m of muscles) {
    for (const side of ['front', 'back'] as const) {
      const drawn = bodyMap[side];
      if (!drawn) continue;
      const shouldBe = m.view === side || m.view === 'both';
      const mapFile = join(PATHS.anatomy, `body-${side}.svg`);
      if (shouldBe && !drawn.has(m.id)) missing('anatomy', mapFile, `"${m.id}" (view: ${m.view}) has no group`);
      if (!shouldBe && drawn.has(m.id)) warn('anatomy', mapFile, `"${m.id}" is drawn here but muscles.json says view "${m.view}"`);
    }
    if (detailMuscles.size && ![...detailMuscles.values()].some((s) => s.has(m.id))) {
      missing('anatomy', PATHS.anatomy, `"${m.id}" is not in any detail-*.svg`);
    }
  }
  for (const ex of exercises) {
    const shown = detailMuscles.get(ex.detailRegion);
    if (shown && !ex.muscles.primary.some((id) => shown.has(id))) {
      missing('exercises', exFile.get(ex.id)!, `detailRegion "${ex.detailRegion}": detail-${ex.detailRegion}.svg shows none of the primary muscles`);
    }
  }

  // ------------------------------------------------------------------ tendons
  const tj = readJson(PATHS.tendons);
  const tr = TendonsFileSchema.safeParse(tj.data);
  if (tj.error) err('tendons', PATHS.tendons, `not valid JSON: ${tj.error}`);
  else if (!tr.success) zodIssues('tendons', PATHS.tendons, tr.error);
  else {
    for (const t of tr.data) {
      for (const m of t.muscles) if (!muscleById.has(m)) err('tendons', PATHS.tendons, `${t.id}: unknown muscle "${m}"`);
      for (const e of t.exercises) if (!exFile.has(e.id)) missing('tendons', PATHS.tendons, `${t.id}: unknown exercise "${e.id}"`);
      if (!TENDON_PATCHES[t.id]) err('tendons', PATHS.tendons, `${t.id}: no shape for the 3D figure (TENDON_PATCHES)`);
    }
    for (const side of ['front', 'back'] as const) {
      const mapFile = join(PATHS.anatomy, `body-${side}.svg`);
      if (!existsSync(mapFile)) continue;
      const drawn = [...readFileSync(mapFile, 'utf8').matchAll(/data-tendon="([^"]+)"/g)].map((m) => m[1]).sort();
      const want = tr.data.filter((t) => t.view === 'both' || t.view === side).map((t) => t.id).sort();
      if (drawn.join() !== want.join()) err('tendons', mapFile, `tendons drawn [${drawn.join(', ')}] do not match data/tendons.json [${want.join(', ')}]`);
    }
  }

  // ------------------------------------------------------------------ pains
  const pj = readJson(PATHS.pains);
  const pr = PainsFileSchema.safeParse(pj.data);
  if (pj.error) err('pains', PATHS.pains, `not valid JSON: ${pj.error}`);
  else if (!pr.success) zodIssues('pains', PATHS.pains, pr.error);
  else {
    const tendonIds = new Set(tr.success ? tr.data.map((t) => t.id) : []);
    for (const p of pr.data) {
      for (const id of [...p.exercises.map((e) => e.id), ...p.swaps.flatMap((s) => [s.from, s.to])]) if (!exFile.has(id)) missing('pains', PATHS.pains, `${p.id}: unknown exercise "${id}"`);
      for (const id of p.tendons ?? []) if (!tendonIds.has(id)) err('pains', PATHS.pains, `${p.id}: unknown tendon "${id}"`);
    }
  }

  // ------------------------------------------------------------------ photos
  const fromExercises = new Map<string, string>();
  for (const ex of exercises) {
    const file = exFile.get(ex.id)!;
    for (const p of ex.media.photos) {
      fromExercises.set(p.src, file);
      if (!existsSync(join(PATHS.photos, p.src))) missing('photos', file, `photo "${p.src}" not found in data/photos/`);
      if (!p.src.startsWith(`${ex.id}/`)) warn('photos', file, `photo "${p.src}" should live in data/photos/${ex.id}/`);
    }
  }
  const fromManifest = new Set<string>();
  if (existsSync(PHOTO_MANIFEST)) {
    const j = readJson(PHOTO_MANIFEST);
    const r = PhotoManifestSchema.safeParse(j.data);
    if (j.error) err('photos', PHOTO_MANIFEST, `not valid JSON: ${j.error}`);
    else if (!r.success) zodIssues('photos', PHOTO_MANIFEST, r.error);
    else {
      for (const [id, list] of Object.entries(r.data)) {
        for (const p of list) {
          fromManifest.add(p.src);
          if (!existsSync(join(PATHS.photos, p.src))) err('photos', PHOTO_MANIFEST, `photo "${p.src}" not found`);
          if (!p.src.startsWith(`${id}/`)) err('photos', PHOTO_MANIFEST, `photo "${p.src}" listed under "${id}" must live in data/photos/${id}/`);
        }
      }
    }
    if (!partial) warn('photos', PHOTO_MANIFEST, 'merge these entries into the exercise files, then delete the manifest');
  }
  const credits = existsSync(PATHS.credits) ? readFileSync(PATHS.credits, 'utf8') : '';
  const photos = photoFiles();
  for (const src of photos) {
    const file = join(PATHS.photos, src);
    if (!src.endsWith('.webp')) err('photos', file, 'only .webp images belong in data/photos (plus manifest.json)');
    if (!fromExercises.has(src) && !(partial && fromManifest.has(src))) missing('photos', file, 'not used by any exercise');
    if (!credits.includes(src)) err('photos', file, `not listed in CREDITS.md (add an entry containing "${src}")`);
    const size = statSync(file).size;
    if (size > MAX_PHOTO_BYTES) warn('photos', file, `${Math.round(size / 1024)} KB; keep photos under ${MAX_PHOTO_BYTES / 1000} KB`);
  }

  return {
    issues,
    counts: { muscles: muscles.length, exercises: exercises.length, poses: poses.size, anatomy: svgFiles.length, photos: photos.length },
  };
}
