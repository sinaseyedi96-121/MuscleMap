import { useLayoutEffect, useMemo, useState } from 'react';
import { en } from '../i18n/en';
import type { Role } from '../schema/constants';
import type { Exercise, Variation } from '../schema/exercise';
import { anatomy, bodyFile, type BodyView } from '../data/anatomy';
import { getMuscle } from '../data/muscles';
import { poses } from '../data/poses';
import { useMode } from '../lib/mode';
import { VIEW_CAMERAS, type Camera, type Keyframes, type NormalizedPose } from '../lib/pose';
import { frameBox, measureSvg, prepareSvg, svgViewBox, unionBoxes, type Box } from '../lib/svg';
import { AnatomyFigure } from './AnatomyFigure';
import { useVariationCamera, VariationAnimation, VariationPose, VariationTurntable } from './Poses';
import { EvidenceBadge, joinNames, RoleSwatch } from './ui';

interface Frame {
  view: BodyView;
  raw: string;
  viewBox: Box;
}

function groupVariations(list: Variation[]): { name: string; items: Variation[] }[] {
  const groups: { name: string; items: Variation[] }[] = [];
  const anyGroup = list.some((v) => v.group);
  for (const v of list) {
    const name = v.group ?? (anyGroup ? en.variations.groupDefault : '');
    let g = groups.find((x) => x.name === name);
    if (!g) groups.push((g = { name, items: [] }));
    g.items.push(v);
  }
  return groups;
}

/**
 * One framing per body view, shared by every card so the figures line up and compare easily.
 * Body maps are symmetric, so the crop shows one side of the body (the viewer's left): the muscles
 * come out about twice as large as in a crop of both sides.
 */
function useFrames(exercise: Exercise): Frame[] | null {
  const raws = anatomy.use([bodyFile('front'), bodyFile('back')]);
  const ids = useMemo(
    () => [...new Set(exercise.variations.flatMap((v) => [...v.emphasis.primary, ...v.emphasis.secondary]))],
    [exercise],
  );
  const [frames, setFrames] = useState<Frame[] | null>(null);
  useLayoutEffect(() => {
    if (raws[0] === undefined || raws[1] === undefined) return;
    const found: { view: BodyView; raw: string; vb: Box; ids: Set<string>; boxes: Box[] }[] = [];
    (['front', 'back'] as const).forEach((view, i) => {
      const raw = raws[i];
      const vb = raw ? svgViewBox(raw) : null;
      if (!raw || !vb) return;
      const { muscles, shapes } = measureSvg(raw);
      const here = ids.filter((id) => muscles.has(id));
      if (!here.length) return;
      // Shapes that reach into the viewer's left half (a shape across the midline counts whole).
      const mid = vb.x + vb.w / 2;
      const oneSide = here.flatMap((id) => (shapes.get(id) ?? []).filter((b) => b.x < mid));
      found.push({ view, raw, vb, ids: new Set(here), boxes: oneSide.length ? oneSide : here.map((id) => muscles.get(id)!) });
    });
    // Drop a view whose muscles are all visible in the other view as well.
    const keep = found.filter((f) => !found.some((o) => o !== f && [...f.ids].every((id) => o.ids.has(id)) && (o.ids.size > f.ids.size || o.view === 'front')));
    const frame = { pad: 0.14, minW: 100, minH: 140, minAspect: 0.5, maxAspect: 1.25 };
    const first = keep.map((f) => frameBox(unionBoxes(f.boxes)!, f.vb, frame));
    // Front and back crops side by side get the same shape, so they line up in the card.
    const aspect = Math.min(...first.map((b) => b.w / b.h));
    setFrames(
      keep.map((f, i) => ({
        view: f.view,
        raw: f.raw,
        viewBox: keep.length > 1 ? frameBox(first[i], f.vb, { ...frame, pad: 0, minAspect: aspect, maxAspect: aspect }) : first[i],
      })),
    );
  }, [raws[0], raws[1], ids]); // eslint-disable-line react-hooks/exhaustive-deps
  return frames;
}

function VariationCard({
  v,
  frames,
  advanced,
  pose,
  keyframes,
  camera,
  hands,
}: {
  v: Variation;
  frames: Frame[] | null;
  advanced: boolean;
  pose?: NormalizedPose | null;
  keyframes?: Keyframes | null;
  camera: Camera;
  hands: boolean;
}) {
  const roles = useMemo(() => {
    const r: Record<string, Role> = {};
    for (const id of v.emphasis.secondary) r[id] = 'secondary';
    for (const id of v.emphasis.primary) r[id] = 'primary';
    return r;
  }, [v]);
  const figs = useMemo(
    () =>
      (frames ?? []).map((f) => ({
        view: f.view,
        aspect: `${f.viewBox.w} / ${f.viewBox.h}`,
        html: prepareSvg(f.raw, {
          roles,
          deep: 'used',
          viewBox: f.viewBox,
          className: 'fig-var pat-s', // AnatomyFigure adjusts the pattern size to the shown scale
          title: `${en.variations.figureLabel(v.label)} (${f.view === 'front' ? en.exercise.frontView : en.exercise.backView})`,
        }),
      })),
    [frames, roles, v.label],
  );
  const emphasized = v.emphasis.primary.map((id) => getMuscle(id)?.commonName).filter((n): n is string => Boolean(n));

  return (
    <li className="var-card">
      <div className={`var-figs n${figs.length || 1}`}>
        {frames === null ? (
          <div className="var-fig var-fig-loading" />
        ) : (
          figs.map((f) => (
            <div className="var-fig" key={f.view} style={{ aspectRatio: f.aspect }}>
              <AnatomyFigure html={f.html} />
            </div>
          ))
        )}
        {keyframes ? (
          <VariationAnimation keyframes={keyframes} camera={camera} hands={hands} title={en.variations.animationLabel(v.label)} />
        ) : (
          pose && <VariationPose pose={pose} camera={camera} hands={hands} title={en.variations.poseLabel(v.label)} />
        )}
      </div>
      <h4 className="var-label">{v.label}</h4>
      {emphasized.length > 0 && (
        <p className="var-emph">
          <RoleSwatch kind="primary" />
          <span>{joinNames(emphasized)}</span>
        </p>
      )}
      <p className="var-expl">{v.explanation}</p>
      <EvidenceBadge level={v.evidence} />
      {advanced && (
        <div className="var-adv">
          {v.evidenceNote && (
            <p>
              <strong>{en.variations.whyThisLevel}:</strong> {v.evidenceNote}
            </p>
          )}
          {v.sources && v.sources.length > 0 && (
            <>
              <p className="var-sources-title">
                <strong>{en.variations.sources}</strong>
              </p>
              <ul className="sources">
                {v.sources.map((s, i) => (
                  <li key={i}>
                    {s.citation}
                    {s.url && (
                      <>
                        {' '}
                        <a href={s.url} target="_blank" rel="noopener noreferrer">
                          {s.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                        </a>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </li>
  );
}

/** A row of variations. Their pose figures share one camera, so they can be compared from any side. */
function VariationGroup({
  name,
  items,
  frames,
  advanced,
  handsFirst,
}: {
  name: string;
  items: Variation[];
  frames: Frame[] | null;
  advanced: boolean;
  handsFirst?: boolean;
}) {
  // Per card: still figure (or the end keyframe), then start, end and mid of its animation.
  const refs = items.flatMap((v) => [v.pose ?? v.animation?.end, v.animation?.start, v.animation?.end, v.animation?.mid]);
  const all = poses.use(refs);
  // A card's own camera (variation.camera / view) wins over its figure's default camera.
  const loaded = useMemo(
    () =>
      items.map((v, i): NormalizedPose | null | undefined => {
        const p = all[4 * i];
        const own = v.camera ?? (v.view ? VIEW_CAMERAS[v.view] : undefined);
        return p && own ? { ...p, camera: own } : p;
      }),
    [items, ...all], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const keyframes = useMemo(
    () =>
      items.map((_, i): Keyframes | null => {
        const [start, end, mid] = [all[4 * i + 1], all[4 * i + 2], all[4 * i + 3]];
        return start && end ? { start, end, mid: mid ?? undefined } : null;
      }),
    all, // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cam = useVariationCamera(loaded, all, handsFirst);
  const title = name || en.exercise.variationsTitle;
  return (
    <div className="var-group">
      {name && <h3 className="var-group-title">{name}</h3>}
      <VariationTurntable state={cam} label={title}>
        <ul className="var-row" aria-label={title}>
          {items.map((v, i) => (
            <VariationCard
              key={v.id}
              v={v}
              frames={frames}
              advanced={advanced}
              pose={loaded[i]}
              keyframes={keyframes[i]}
              camera={cam.cam ?? loaded[i]?.camera ?? cam.camera}
              hands={Boolean(cam.hands?.on)}
            />
          ))}
        </ul>
      </VariationTurntable>
      {items.length > 1 && <p className="hint var-swipe">{en.variations.swipeHint}</p>}
    </div>
  );
}

export function Variations({ exercise }: { exercise: Exercise }) {
  const { advanced } = useMode();
  const frames = useFrames(exercise);
  const groups = groupVariations(exercise.variations);
  const anyDeep = exercise.variations.some((v) => [...v.emphasis.primary, ...v.emphasis.secondary].some((id) => getMuscle(id)?.layer === 'deep'));
  return (
    <div className="variations">
      {exercise.variationNote && <p className="note">{exercise.variationNote}</p>}
      {groups.length > 0 && (
        <div className="legend legend-inline" role="group" aria-label={en.legend.title}>
          <span className="legend-key">
            <RoleSwatch kind="primary" />
            {en.legend.emphasized}
          </span>
          <span className="legend-key">
            <RoleSwatch kind="secondary" />
            {en.legend.alsoWorking}
          </span>
          {anyDeep && (
            <span className="legend-key">
              <RoleSwatch kind="off" deep />
              {en.legend.deep}
            </span>
          )}
        </div>
      )}
      {groups.map((g) => (
        <VariationGroup key={g.name || 'all'} name={g.name} items={g.items} frames={frames} advanced={advanced} handsFirst={exercise.media.handsFirst} />
      ))}
    </div>
  );
}
