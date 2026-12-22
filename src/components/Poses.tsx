import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { en } from '../i18n/en';
import type { Exercise, Mistake } from '../schema/exercise';
import type { PoseView } from '../schema/pose';
import { hasPose, poses } from '../data/poses';
import { useInView, usePageVisible, useReducedMotion, useSessionState } from '../lib/hooks';
import {
  clampPitch,
  defaultFocus,
  fitAspect,
  handBounds,
  hasPalms,
  loopPlan,
  planAt,
  poseAtPhase,
  poseAtProgress,
  poseBounds,
  renderPoseSvg,
  sameCamera,
  sampleFrames,
  segmentStarts,
  TEMPO_IDS,
  TEMPOS,
  unionBounds,
  VIEW_CAMERAS,
  viewOf,
  wrapYaw,
  type Bounds,
  type Camera,
  type Keyframes,
  type NormalizedPose,
  type Ring,
  type TempoId,
} from '../lib/pose';
import { TendonSwatch } from './BodyMaps';
import { More, RoleSwatch, Switch } from './ui';
import { roleMap } from '../data/exercises';
import { tendonsOf } from '../data/tendons';
import type { Role } from '../schema/constants';

/** Key to the muscle colors on the 3D figure (the same code as the body maps). */
function FigureLegend({ tendons = false }: { tendons?: boolean }) {
  return (
    <ul className="legend legend-inline fig-legend" aria-label={en.legend.title}>
      {(['primary', 'secondary', 'stabilizer', 'off'] as const).map((k) => (
        <li key={k} className="legend-key">
          <RoleSwatch kind={k} />
          {k === 'off' ? en.pose.otherMuscles : en.roles[k]}
        </li>
      ))}
      {tendons && (
        <li className="legend-key">
          <TendonSwatch />
          {en.tendon.tag}
        </li>
      )}
    </ul>
  );
}
import '../styles/pose.css';

const PAD = 6; // renderPoseSvg's default padding
const aspectOf = (b: Bounds) => (b.maxX - b.minX + 2 * PAD) / (b.maxY - b.minY + 2 * PAD);
const cssAspect = (b: Bounds) => `${b.maxX - b.minX + 2 * PAD} / ${b.maxY - b.minY + 2 * PAD}`;
/** Frames keep the shape of their default view while turning, within these limits (width / height). */
const MIN_ASPECT = 0.62;
const MAX_ASPECT = 1.7;

/**
 * Union of the bounds of all poses in a camera, grown to the given aspect ratio (so the frame never changes shape).
 * `hands`: frame only the hands and wrists (the Hands close-up).
 */
function frameFor(list: NormalizedPose[], cam: Camera, aspect?: number, hands = false): Bounds {
  const b = unionBounds(...list.map((p) => (hands ? handBounds(p, cam) : poseBounds(p, cam))));
  if (!aspect) return b;
  // The renderer pads the box by PAD on every side: grow the box so that the padded frame has this aspect.
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  if ((w + 2 * PAD) / (h + 2 * PAD) < aspect) {
    const extra = (aspect * (h + 2 * PAD) - 2 * PAD - w) / 2;
    return { ...b, minX: b.minX - extra, maxX: b.maxX + extra };
  }
  const extra = ((w + 2 * PAD) / aspect - 2 * PAD - h) / 2;
  return { ...b, minY: b.minY - extra, maxY: b.maxY + extra };
}
/** Frame shape of a figure set: its default view's, clamped so other views still fit reasonably. */
function aspectFor(list: NormalizedPose[], cam: Camera): number {
  return Math.max(MIN_ASPECT, Math.min(MAX_ASPECT, aspectOf(frameFor(list, cam))));
}

// ------------------------------------------------------------------------------------ camera state

/**
 * Camera shared by a set of figures. `null` = each figure set's default camera. Moving to a preset view eases over
 * ~0.35 s (instantly with reduced motion); dragging sets it directly.
 */
export function usePoseCamera(): [Camera | null, (to: Camera | null, from: Camera, fallback: Camera) => void, (c: Camera) => void] {
  const [cam, setCam] = useState<Camera | null>(null);
  const reduced = useReducedMotion();
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const glide = useCallback(
    (to: Camera | null, from: Camera, fallback: Camera) => {
      cancelAnimationFrame(raf.current);
      const target = to ?? fallback;
      if (reduced || sameCamera(from, target)) {
        setCam(to);
        return;
      }
      const t0 = performance.now();
      const dy = wrapYaw(target.yaw - from.yaw);
      const dp = target.pitch - from.pitch;
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / 350);
        const e = t * t * (3 - 2 * t);
        if (t < 1) {
          setCam({ yaw: from.yaw + dy * e, pitch: from.pitch + dp * e });
          raf.current = requestAnimationFrame(step);
        } else setCam(to);
      };
      raf.current = requestAnimationFrame(step);
    },
    [reduced],
  );
  const set = useCallback((c: Camera) => {
    cancelAnimationFrame(raf.current);
    setCam(c);
  }, []);
  return [cam, glide, set];
}

/** Pointer drag / swipe and arrow keys turn the camera. Vertical swipes on touch screens still scroll the page. */
function useOrbit(current: Camera, onChange: (c: Camera) => void, onReset: () => void) {
  const drag = useRef<{ id: number; x: number; y: number; cam: Camera } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cam: current };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.pointerType === 'mouse' || e.pointerType === 'pen' ? e.clientY - d.y : 0;
    onChange({ yaw: wrapYaw(d.cam.yaw - dx * 0.6), pitch: clampPitch(d.cam.pitch + dy * 0.45) });
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const k = e.key;
    let next: Camera | null = null;
    if (k === 'ArrowLeft') next = { yaw: wrapYaw(current.yaw + 15), pitch: current.pitch };
    else if (k === 'ArrowRight') next = { yaw: wrapYaw(current.yaw - 15), pitch: current.pitch };
    else if (k === 'ArrowUp') next = { yaw: current.yaw, pitch: clampPitch(current.pitch + 10) };
    else if (k === 'ArrowDown') next = { yaw: current.yaw, pitch: clampPitch(current.pitch - 10) };
    else if (k === 'Home') {
      e.preventDefault();
      onReset();
      return;
    }
    if (next) {
      e.preventDefault();
      onChange(next);
    }
  };
  return { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end, onKeyDown };
}

const SWITCH_VIEWS: PoseView[] = ['front', 'side', 'top', 'three-quarter'];

/** Front / Side / Top / 3/4 buttons plus Reset. */
/** The Hands close-up toggle of a figure set: `on`, and the switch. Absent when the figures show no palms. */
export interface HandsZoom {
  on: boolean;
  toggle: () => void;
}

/** Hands close-up state for a set of figures: offered only when some figure says which way its palms face. */
export function useHandsZoom(list: (NormalizedPose | null | undefined)[], startOn = false): HandsZoom | undefined {
  const [on, setOn] = useState(startOn);
  const available = list.some((p) => p && hasPalms(p));
  const toggle = useCallback(() => setOn((x) => !x), []);
  return available ? { on, toggle } : undefined;
}

export function ViewSwitcher({
  current,
  defaultCam,
  onPick,
  onReset,
  small,
  hands,
}: {
  current: Camera;
  defaultCam: Camera;
  onPick: (v: PoseView) => void;
  onReset: () => void;
  small?: boolean;
  hands?: HandsZoom;
}) {
  const on = viewOf(current);
  const atDefault = sameCamera(current, defaultCam);
  return (
    <div className={`view-switch${small ? ' is-small' : ''}`} role="group" aria-label={en.pose.views}>
      {SWITCH_VIEWS.map((v) => (
        <button key={v} type="button" className="view-btn" aria-pressed={on === v} aria-label={en.pose.viewLabel[v]} title={en.pose.viewLabel[v]} onClick={() => onPick(v)}>
          {en.pose.view[v]}
        </button>
      ))}
      {hands && (
        <button type="button" className="view-btn view-hands" aria-pressed={hands.on} aria-label={en.pose.handsLabel} title={en.pose.handsLabel} onClick={hands.toggle}>
          {en.pose.hands}
        </button>
      )}
      <button type="button" className="view-btn view-reset" onClick={onReset} disabled={atDefault} aria-label={en.pose.resetLabel} title={en.pose.resetLabel}>
        <span aria-hidden="true">↺</span>
        {!small && <span className="view-reset-text">{en.pose.reset}</span>}
      </button>
    </div>
  );
}

/**
 * Wraps one or more figures that share a camera: drag / swipe / arrow keys turn them, the switcher picks a view.
 * `defaultCam` is the authored view of the set.
 */
function Turntable({
  defaultCam,
  cam,
  glide,
  set,
  label,
  small,
  className,
  hands,
  children,
}: {
  hands?: HandsZoom;
  defaultCam: Camera;
  cam: Camera | null;
  glide: (to: Camera | null, from: Camera, fallback: Camera) => void;
  set: (c: Camera) => void;
  label: string;
  small?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const current = cam ?? defaultCam;
  const reset = () => glide(null, current, defaultCam);
  const orbit = useOrbit(current, set, reset);
  return (
    <>
      <div className={['pose-stage', className].filter(Boolean).join(' ')} tabIndex={0} role="group" aria-label={en.pose.stageLabel(label)} {...orbit}>
        {children}
      </div>
      <ViewSwitcher current={current} defaultCam={defaultCam} small={small} hands={hands} onPick={(v) => glide(VIEW_CAMERAS[v], current, defaultCam)} onReset={reset} />
    </>
  );
}

export function PoseFigure({
  pose,
  bounds,
  rings,
  title,
  className,
  camera,
  muscles,
  tendons,
}: {
  tendons?: readonly string[];
  pose: NormalizedPose;
  bounds: Bounds;
  rings?: Ring[];
  title: string;
  className?: string;
  camera?: Camera;
  muscles?: Readonly<Record<string, Role>>;
}) {
  const html = useMemo(() => renderPoseSvg(pose, { bounds, rings, title, camera, muscles, tendons }), [pose, bounds, rings, title, camera, muscles, tendons]);
  return <div className={['pose', className].filter(Boolean).join(' ')} style={{ aspectRatio: cssAspect(bounds) }} dangerouslySetInnerHTML={{ __html: html }} />;
}

// ------------------------------------------------------------------------------------ animation

/** One loop: move to the end, hold, move back, hold. A calm pace. */
const LOOP_MS = 4800;
const FRAME_MS = 1000 / 30;

/** Playback speeds offered for the exercise animation. */
const SPEEDS = [1, 0.5, 0.25] as const;
/** One frame step, in seconds of the repetition. */
const STEP_S = 0.1;

/**
 * The exercise animation, viewable from any side, with playback controls: play/pause, speed, tempo, frame stepping
 * and a repetition timeline that names the concentric, eccentric and isometric parts. Pauses when off screen or when
 * the tab is hidden. With prefers-reduced-motion it shows the start and end side by side, plus a play button.
 */
export function PoseAnimation({ exercise }: { exercise: Exercise }) {
  const anim = exercise.media.animation;
  const [start, end, mid] = poses.use([anim?.start, anim?.end, anim?.mid]);
  const reduced = useReducedMotion();
  const [choice, setChoice] = useState<'play' | 'pause' | null>(null);
  const playing = choice ? choice === 'play' : !reduced;
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [tempoId, setTempoId] = useState<TempoId>('steady');
  const [showMuscles, setShowMuscles] = useSessionState('figure.muscles', true);
  const [tendonsOn, setTendonsOn] = useSessionState('figure.tendons3d', false);
  const trained = useMemo(() => tendonsOf(exercise.id).map((t) => t.tendon.id), [exercise.id]);
  const roles = useMemo(() => roleMap(exercise), [exercise]);
  const muscles = showMuscles ? roles : undefined;
  const tendons = showMuscles && tendonsOn && trained.length ? trained : undefined;
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const phase = useRef(0);
  const inView = useInView(boxRef, '80px');
  const visible = usePageVisible();
  const [cam, glide, setCam] = usePoseCamera();

  const plan = useMemo(() => loopPlan(anim?.phases ?? 'lift-first', TEMPOS[tempoId]), [anim?.phases, tempoId]);
  const [segIndex, setSegIndex] = useState(0);
  const segment = plan.segments[segIndex] ?? plan.segments[0];

  const keyframes = useMemo(() => (start && end ? { start, end, mid: mid ?? undefined } : null), [start, end, mid]);
  const frames = useMemo(() => (keyframes ? sampleFrames(keyframes) : null), [keyframes]);
  const defaultCam = keyframes?.start.camera ?? VIEW_CAMERAS.side;
  const camera = cam ?? defaultCam;
  const aspect = useMemo(() => (frames ? aspectFor(frames, defaultCam) : 1), [frames, defaultCam]);
  const hands = useHandsZoom(frames ?? [], exercise.media.handsFirst);
  const zoom = Boolean(hands?.on);
  const bounds = useMemo(() => (frames ? frameFor(frames, camera, aspect, zoom) : null), [frames, camera, aspect, zoom]);
  const title = en.exercise.animationLabel(exercise.name);
  const showStatic = reduced && !playing;

  // The loop reads the latest camera, bounds and plan from refs, so turning the figure never restarts it.
  const live = useRef({ camera, bounds, plan, muscles, tendons });
  live.current = { camera, bounds, plan, muscles, tendons };

  /** Draw the figure at the current phase, move the timeline and name the part of the repetition. */
  const draw = useCallback(() => {
    const host = svgRef.current;
    const { camera: c, bounds: b, plan: pl, muscles: m, tendons: td } = live.current;
    if (!host || !keyframes || !b) return;
    const at = planAt(pl, phase.current);
    host.innerHTML = renderPoseSvg(poseAtProgress(keyframes, at.progress), { bounds: b, title, camera: c, muscles: m, tendons: td });
    if (sliderRef.current) sliderRef.current.value = String(Math.round(phase.current * 1000));
    setSegIndex((i) => (i === at.index ? i : at.index));
  }, [keyframes, title]);

  useEffect(() => {
    if (!keyframes || showStatic) return;
    draw();
    if (!playing || !inView || !visible) return;
    let raf = 0;
    let last = performance.now();
    let lastDraw = 0;
    const tick = (now: number) => {
      phase.current = (phase.current + ((now - last) / 1000) * (speed / live.current.plan.total)) % 1;
      last = now;
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        draw();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [keyframes, playing, inView, visible, showStatic, speed, draw]);

  // While paused, turning the figure or changing the tempo redraws the still frame.
  useEffect(() => {
    if (!keyframes || !bounds || showStatic || (playing && inView && visible)) return;
    draw();
  }, [camera, bounds, plan, muscles, tendons]); // eslint-disable-line react-hooks/exhaustive-deps

  const pauseAt = (p: number) => {
    phase.current = ((p % 1) + 1) % 1;
    setChoice('pause');
    draw();
  };
  const step = (dir: 1 | -1) => pauseAt(phase.current + (dir * STEP_S) / plan.total);
  const starts = useMemo(() => segmentStarts(plan), [plan]);
  const timeline = useMemo(
    () =>
      `linear-gradient(to right, ${plan.segments
        .map((sg, i) => `var(--phase-${sg.kind}) ${(starts[i] * 100).toFixed(2)}% ${((starts[i + 1] ?? 1) * 100).toFixed(2)}%`)
        .join(', ')})`,
    [plan, starts],
  );

  if (!anim) return null;
  if (start === undefined || end === undefined) return <div className="pose-anim pose-loading" aria-busy="true" />;
  if (!keyframes || !bounds) return <p className="hint">{en.exercise.noMedia}</p>;

  const kinds = [...new Set(plan.segments.map((sg) => sg.kind))];

  return (
    <div className="pose-anim" ref={boxRef}>
      <Turntable defaultCam={defaultCam} cam={cam} glide={glide} set={setCam} label={title} hands={hands}>
        {showStatic ? (
          <div className="pose-static">
            <figure>
              <PoseFigure pose={keyframes.start} bounds={bounds} camera={camera} muscles={muscles} tendons={tendons} title={`${exercise.name}: ${en.exercise.startPosition.toLowerCase()}`} />
              <figcaption>{en.exercise.startPosition}</figcaption>
            </figure>
            <figure>
              <PoseFigure pose={keyframes.end} bounds={bounds} camera={camera} muscles={muscles} tendons={tendons} title={`${exercise.name}: ${en.exercise.endPosition.toLowerCase()}`} />
              <figcaption>{en.exercise.endPosition}</figcaption>
            </figure>
          </div>
        ) : (
          <div className="pose pose-live" ref={svgRef} style={{ aspectRatio: cssAspect(bounds) }} />
        )}
      </Turntable>
      <div className="fig-muscles">
        <Switch checked={showMuscles} onChange={setShowMuscles} label={en.pose.musclesSwitch} />
        {showMuscles && trained.length > 0 && <Switch checked={tendonsOn} onChange={setTendonsOn} label={en.pose.tendonsSwitch} />}
        {showMuscles && <FigureLegend tendons={Boolean(tendons)} />}
      </div>
      {!showStatic && (
        <div className="playback">
          <p className={`phase-now phase-${segment.kind}`} aria-live="polite">
            <strong>
              <span className="phase-dot" aria-hidden="true" /> {en.playback.kind[segment.kind]}
            </strong>
            <span className="phase-breath">{en.playback.breath[segment.kind]}</span>
          </p>
          <input
            ref={sliderRef}
            type="range"
            className="phase-slider"
            min={0}
            max={999}
            defaultValue={0}
            style={{ background: timeline }}
            aria-label={en.playback.timeline}
            aria-valuetext={en.playback.kind[segment.kind]}
            onInput={(e) => pauseAt(Number(e.currentTarget.value) / 1000)}
          />
          <ul className="phase-legend" aria-label={en.playback.legend}>
            {kinds.map((k) => (
              <li key={k}>
                <span className={`phase-dot phase-${k}`} aria-hidden="true" />
                {en.playback.short[k]}
              </li>
            ))}
          </ul>
        </div>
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
        {!showStatic && (
          <>
            <span className="step-btns">
              <button type="button" className="btn btn-small btn-ghost" onClick={() => step(-1)} aria-label={en.playback.stepBack}>
                <span aria-hidden="true">◂</span>
              </button>
              <button type="button" className="btn btn-small btn-ghost" onClick={() => step(1)} aria-label={en.playback.stepForward}>
                <span aria-hidden="true">▸</span>
              </button>
            </span>
          </>
        )}
        {reduced && !playing && <span className="hint">{en.exercise.reducedMotionNote}</span>}
      </div>
      {!showStatic && (
        <More summary={en.playback.options} className="pb-options">
          <div className="pose-controls">
            <label className="pb-select">
              <span>{en.playback.speed}</span>
              <select value={speed} onChange={(e) => setSpeed(Number(e.currentTarget.value) as (typeof SPEEDS)[number])}>
                {SPEEDS.map((v) => (
                  <option key={v} value={v}>
                    {en.playback.speedLabel(v)}
                  </option>
                ))}
              </select>
            </label>
            {plan.tempoApplies && (
              <label className="pb-select">
                <span>{en.playback.tempo}</span>
                <select value={tempoId} onChange={(e) => setTempoId(e.currentTarget.value as TempoId)}>
                  {TEMPO_IDS.map((id) => (
                    <option key={id} value={id}>
                      {en.playback.tempos[id](TEMPOS[id])}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="hint">
              {en.pose.rotateHint}
              {hands && ` ${en.pose.palmHint}`}
            </span>
          </div>
        </More>
      )}
      <More summary={en.playback.explainTitle} className="phase-explain">
        <dl>
          {(['concentric', 'eccentric', 'hold'] as const).map((k) => (
            <div key={k}>
              <dt>{en.playback.short[k]}</dt>
              <dd>{en.playback.explain[k]}</dd>
            </div>
          ))}
        </dl>
        <p className="hint">{en.playback.disclaimer}</p>
      </More>
    </div>
  );
}

// ------------------------------------------------------------------------------------ mistakes

function MistakeItem({ mistake, index, handsFirst }: { mistake: Mistake; index: number; handsFirst?: boolean }) {
  const [wrong, right] = poses.use([mistake.figureWrong, mistake.figureRight]);
  const [cam, glide, setCam] = usePoseCamera();
  const both = useMemo(() => [wrong, right].filter((p): p is NormalizedPose => !!p), [wrong, right]);
  // Both figures of a pair always share one camera: the wrong figure's view unless the user turns them.
  const defaultCam = both[0]?.camera ?? VIEW_CAMERAS.side;
  const camera = cam ?? defaultCam;
  const aspect = useMemo(() => (both.length ? aspectFor(both, defaultCam) : 1), [both, defaultCam]);
  const hands = useHandsZoom(both, handsFirst);
  const zoom = Boolean(hands?.on);
  const bounds = useMemo(() => (both.length ? frameFor(both, camera, aspect, zoom) : null), [both, camera, aspect, zoom]);
  const rings = (p: NormalizedPose | null | undefined, kind: Ring['kind']): Ring[] =>
    p ? (mistake.focus ?? defaultFocus(mistake.joint, p.view)).map((at) => ({ at, kind })) : [];
  const ringsWrong = useMemo(() => rings(wrong, 'wrong'), [wrong]); // eslint-disable-line react-hooks/exhaustive-deps
  const ringsRight = useMemo(() => rings(right, 'right'), [right]); // eslint-disable-line react-hooks/exhaustive-deps
  const titleId = `mistake-${index}`;

  const pair = (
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
            <PoseFigure pose={pose} bounds={bounds} rings={rs} title={title} camera={camera} />
          ) : (
            <div className="pose pose-missing">{pose === null ? en.common.figureMissing : ''}</div>
          )}
        </figure>
      ))}
    </div>
  );

  return (
    <li className="mistake" aria-labelledby={titleId}>
      <div className="mistake-head">
        <h3 id={titleId}>{mistake.title}</h3>
        <span className="joint-badge">
          <span className="joint-badge-label">{en.mistakes.jointAtRisk}:</span> {en.joints[mistake.joint]}
        </span>
      </div>
      {both.length ? (
        <Turntable defaultCam={defaultCam} cam={cam} glide={glide} set={setCam} label={mistake.title} small className="pair-stage" hands={hands}>
          {pair}
        </Turntable>
      ) : (
        pair
      )}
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
        <MistakeItem key={m.id} mistake={m} index={i} handsFirst={exercise.media.handsFirst} />
      ))}
    </ol>
  );
}

// ------------------------------------------------------------------------------------ variation figures

/**
 * Camera and Hands close-up shared by one group of variations (e.g. "Grip"), so the figures compare from any side.
 * `posesInGroup` are the figures that set the default camera (each card's still pose or end keyframe).
 */
export function useVariationCamera(
  posesInGroup: (NormalizedPose | null | undefined)[],
  allPoses: (NormalizedPose | null | undefined)[] = posesInGroup,
  handsFirst = false,
) {
  const list = posesInGroup.filter((p): p is NormalizedPose => !!p);
  const [cam, glide, setCam] = usePoseCamera();
  const hands = useHandsZoom(allPoses, handsFirst);
  const defaultCam = list[0]?.camera ?? VIEW_CAMERAS.side;
  const camera = cam ?? defaultCam;
  return { list, cam, glide, setCam, defaultCam, camera, hands };
}

/** One variation's still pose figure, framed on its own in the shared camera. */
export function VariationPose({ pose, camera, title, hands = false, muscles }: { pose: NormalizedPose; camera: Camera; title: string; hands?: boolean; muscles?: Readonly<Record<string, Role>> }) {
  const aspect = useMemo(() => aspectFor([pose], pose.camera), [pose]);
  const bounds = useMemo(() => frameFor([pose], camera, aspect, hands), [pose, camera, aspect, hands]);
  return <PoseFigure className="var-pose" pose={pose} bounds={bounds} camera={camera} title={title} muscles={muscles} />;
}

/**
 * One variation's looping movement in the shared camera. Every variation animation on the page runs on the same
 * clock, so the cards of a row move in step and compare frame by frame. Pauses off screen and in a hidden tab;
 * with reduced motion it shows the still figure instead.
 */
export function VariationAnimation({
  keyframes,
  camera,
  title,
  hands = false,
  muscles,
}: {
  keyframes: Keyframes;
  camera: Camera;
  title: string;
  hands?: boolean;
  muscles?: Readonly<Record<string, Role>>;
}) {
  const reduced = useReducedMotion();
  const boxRef = useRef<HTMLDivElement>(null);
  const inView = useInView(boxRef, '40px');
  const visible = usePageVisible();
  const frames = useMemo(() => sampleFrames(keyframes), [keyframes]);
  const aspect = useMemo(() => aspectFor(frames, keyframes.end.camera), [frames, keyframes]);
  const bounds = useMemo(() => frameFor(frames, camera, aspect, hands), [frames, camera, aspect, hands]);
  const live = useRef({ camera, bounds });
  live.current = { camera, bounds };

  useEffect(() => {
    const host = boxRef.current;
    if (!host || reduced) return;
    const draw = (now: number) => {
      const { camera: c, bounds: b } = live.current;
      host.innerHTML = renderPoseSvg(poseAtPhase(keyframes, (now % LOOP_MS) / LOOP_MS), { bounds: b, title, camera: c, muscles });
    };
    draw(performance.now());
    if (!inView || !visible) return;
    let raf = 0;
    let lastDraw = 0;
    const tick = (now: number) => {
      if (now - lastDraw >= FRAME_MS) {
        lastDraw = now;
        draw(now);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [keyframes, reduced, inView, visible, title, camera, bounds, muscles]);

  if (reduced) return <PoseFigure className="var-pose" pose={keyframes.end} bounds={bounds} camera={camera} title={title} muscles={muscles} />;
  return <div className="pose var-pose pose-live" ref={boxRef} style={{ aspectRatio: cssAspect(bounds) }} />;
}

/** Small switcher under a row of variation figures sharing a camera. */
export function VariationTurntable({
  state,
  label,
  children,
}: {
  state: ReturnType<typeof useVariationCamera>;
  label: string;
  children: ReactNode;
}) {
  // No drag here: the row itself scrolls sideways on phones. The buttons turn every figure of the row.
  // The wrapper is always there, so the cards are not rebuilt when the figures finish loading.
  const current = state.camera;
  return (
    <div className="var-stage" role="group" aria-label={label}>
      {children}
      {state.list.length > 0 && (
      <ViewSwitcher
        current={current}
        defaultCam={state.defaultCam}
        small
        hands={state.hands}
        onPick={(v) => state.glide(VIEW_CAMERAS[v], current, state.defaultCam)}
        onReset={() => state.glide(null, current, state.defaultCam)}
      />
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------ cover

/** The pose and camera of an exercise's cover image: `media.cover`, else the end keyframe in the 3/4 view. */
export function coverOf(exercise: Exercise): { ref: string; camera: Camera } | null {
  const ref = exercise.media.cover?.pose ?? exercise.media.animation?.end ?? exercise.media.animation?.start;
  if (!ref || !hasPose(ref)) return null;
  return { ref, camera: VIEW_CAMERAS[exercise.media.cover?.view ?? 'three-quarter'] };
}

/**
 * Static cover figure for cards and the page header. Loads its pose only when it scrolls near the viewport, so a
 * long list does not fetch every pose file up front.
 */
export function PoseCover({ exercise, className }: { exercise: Exercise; className?: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const near = useInView(boxRef, '300px');
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (near) setSeen(true);
  }, [near]);
  const cover = coverOf(exercise);
  const [pose] = poses.use([seen ? cover?.ref : null]);
  const html = useMemo(() => {
    if (!pose || !cover) return '';
    const b = poseBounds(pose, cover.camera, false);
    return renderPoseSvg(pose, { camera: cover.camera, bounds: fitAspect(b, 1), marks: false, padding: 8 });
  }, [pose, cover?.camera]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span
      ref={boxRef}
      className={['pose-cover', className].filter(Boolean).join(' ')}
      role="img"
      aria-label={en.pose.coverLabel(exercise.name)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
