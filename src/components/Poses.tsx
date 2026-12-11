import { useEffect, useMemo, useRef, useState } from 'react';
import { en } from '../i18n/en';
import type { Exercise, Mistake } from '../schema/exercise';
import { poses } from '../data/poses';
import { useInView, usePageVisible, useReducedMotion } from '../lib/hooks';
import {
  animationBounds,
  defaultFocus,
  poseAtPhase,
  poseBounds,
  renderPoseSvg,
  unionBounds,
  type Bounds,
  type NormalizedPose,
  type Ring,
} from '../lib/pose';

const PAD = 6; // renderPoseSvg's default padding
/**
 * Front views: keep the frame on the body, so a 2.2 m barbell or a far-away pulley does not shrink
 * the figure. Props simply run off the edges of the frame.
 */
const FRONT_MARGIN = 30;
function bodyFrame(b: Bounds, figures: (NormalizedPose | null | undefined)[]): Bounds {
  const front = figures.filter((p): p is NormalizedPose => !!p && p.view === 'front');
  if (!front.length) return b;
  const xs = front.flatMap((p) => Object.values(p.joints).map(([x]) => x));
  return { ...b, minX: Math.max(b.minX, Math.min(...xs) - FRONT_MARGIN), maxX: Math.min(b.maxX, Math.max(...xs) + FRONT_MARGIN) };
}

const aspect = (b: Bounds) => `${b.maxX - b.minX + 2 * PAD} / ${b.maxY - b.minY + 2 * PAD}`;

export function PoseFigure({ pose, bounds, rings, title, className }: { pose: NormalizedPose; bounds: Bounds; rings?: Ring[]; title: string; className?: string }) {
  const html = useMemo(() => renderPoseSvg(pose, { bounds, rings, title }), [pose, bounds, rings, title]);
  return <div className={['pose', className].filter(Boolean).join(' ')} style={{ aspectRatio: aspect(bounds) }} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** One loop: move to the end, hold, move back, hold. A calm pace. */
const LOOP_MS = 4800;
const FRAME_MS = 1000 / 30;

/**
 * The looping start ↔ end animation. Pauses when off screen or when the tab is hidden.
 * With prefers-reduced-motion it shows the start and end side by side, plus a play button.
 */
export function PoseAnimation({ exercise }: { exercise: Exercise }) {
  const anim = exercise.media.animation;
  const [start, end, mid] = poses.use([anim?.start, anim?.end, anim?.mid]);
  const reduced = useReducedMotion();
  const [choice, setChoice] = useState<'play' | 'pause' | null>(null);
  const playing = choice ? choice === 'play' : !reduced;
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const phase = useRef(0);
  const inView = useInView(boxRef, '80px');
  const visible = usePageVisible();

  const keyframes = useMemo(() => (start && end ? { start, end, mid: mid ?? undefined } : null), [start, end, mid]);
  const bounds = useMemo(
    () => (keyframes ? bodyFrame(animationBounds(keyframes), [keyframes.start, keyframes.mid, keyframes.end]) : null),
    [keyframes],
  );
  const title = en.exercise.animationLabel(exercise.name);
  const showStatic = reduced && !playing;

  useEffect(() => {
    const host = svgRef.current;
    if (!host || !keyframes || !bounds || showStatic) return;
    const draw = () => {
      host.innerHTML = renderPoseSvg(poseAtPhase(keyframes, phase.current), { bounds, title });
    };
    draw();
    if (!playing || !inView || !visible) return;
    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    const tick = (now: number) => {
      phase.current = (phase.current + (now - last) / LOOP_MS) % 1;
      last = now;
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        draw();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [keyframes, bounds, playing, inView, visible, showStatic, title]);

  if (!anim) return null;
  if (start === undefined || end === undefined) return <div className="pose-anim pose-loading" aria-busy="true" />;
  if (!keyframes || !bounds) return <p className="hint">{en.exercise.noMedia}</p>;

  return (
    <div className="pose-anim" ref={boxRef}>
      {showStatic ? (
        <div className="pose-static">
          <figure>
            <PoseFigure pose={keyframes.start} bounds={bounds} title={`${exercise.name}: ${en.exercise.startPosition.toLowerCase()}`} />
            <figcaption>{en.exercise.startPosition}</figcaption>
          </figure>
          <figure>
            <PoseFigure pose={keyframes.end} bounds={bounds} title={`${exercise.name}: ${en.exercise.endPosition.toLowerCase()}`} />
            <figcaption>{en.exercise.endPosition}</figcaption>
          </figure>
        </div>
      ) : (
        <div className="pose pose-live" ref={svgRef} style={{ aspectRatio: aspect(bounds) }} />
      )}
      <div className="pose-controls">
        <button
          type="button"
          className="btn btn-small btn-ghost"
          onClick={() => setChoice(playing ? 'pause' : 'play')}
          aria-label={playing ? en.exercise.pauseAnimation : en.exercise.playAnimation}
        >
          <span aria-hidden="true" className="icon">
            {playing ? '❚❚' : '▶'}
          </span>
          {playing ? en.common.pause : en.common.play}
        </button>
        {reduced && !playing && <span className="hint">{en.exercise.reducedMotionNote}</span>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------ mistakes

function MistakeItem({ mistake, index }: { mistake: Mistake; index: number }) {
  const [wrong, right] = poses.use([mistake.figureWrong, mistake.figureRight]);
  const bounds = useMemo(() => {
    const list = [wrong, right].filter((p): p is NormalizedPose => !!p).map(poseBounds);
    return list.length ? bodyFrame(unionBounds(...list), [wrong, right]) : null;
  }, [wrong, right]);
  const rings = (p: NormalizedPose | null | undefined, kind: Ring['kind']): Ring[] =>
    p ? (mistake.focus ?? defaultFocus(mistake.joint, p.view)).map((at) => ({ at, kind })) : [];
  const ringsWrong = useMemo(() => rings(wrong, 'wrong'), [wrong]); // eslint-disable-line react-hooks/exhaustive-deps
  const ringsRight = useMemo(() => rings(right, 'right'), [right]); // eslint-disable-line react-hooks/exhaustive-deps
  const titleId = `mistake-${index}`;

  return (
    <li className="mistake" aria-labelledby={titleId}>
      <div className="mistake-head">
        <h3 id={titleId}>{mistake.title}</h3>
        <span className="joint-badge">
          <span className="joint-badge-label">{en.mistakes.jointAtRisk}:</span> {en.joints[mistake.joint]}
        </span>
      </div>
      <div className="pair">
        {(
          [
            ['wrong', wrong, ringsWrong, en.mistakes.figureWrong(mistake.title)],
            ['right', right, ringsRight, en.mistakes.figureRight(mistake.title)],
          ] as const
        ).map(([kind, pose, rs, title]) => (
          <figure key={kind} className={`pair-fig is-${kind}`}>
            <figcaption className={`verdict verdict-${kind}`}>
              <span aria-hidden="true" className="verdict-icon">
                {kind === 'wrong' ? '✕' : '✓'}
              </span>
              {kind === 'wrong' ? en.mistakes.wrong : en.mistakes.right}
            </figcaption>
            {pose && bounds ? (
              <PoseFigure pose={pose} bounds={bounds} rings={rs} title={title} />
            ) : (
              <div className="pose pose-missing">{pose === null ? en.common.figureMissing : ''}</div>
            )}
          </figure>
        ))}
      </div>
      <dl className="mistake-text">
        <dt>{en.mistakes.whyRisky}</dt>
        <dd>{mistake.whyRisky}</dd>
        <dt>{en.mistakes.fix}</dt>
        <dd>{mistake.fix}</dd>
      </dl>
    </li>
  );
}

export function MistakeList({ exercise }: { exercise: Exercise }) {
  return (
    <ol className="mistakes">
      {exercise.mistakes.map((m, i) => (
        <MistakeItem key={m.id} mistake={m} index={i} />
      ))}
    </ol>
  );
}
