import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { en } from '../i18n/en';
import type { Exercise, Mistake } from '../schema/exercise';
import type { PoseView } from '../schema/pose';
import { hasPose, poses } from '../data/poses';
import { useInView, usePageVisible, useReducedMotion, useSessionState } from '../lib/hooks';
import {
  clampPitch,
  defaultFocus,
  easeTurn,
  fitAspect,
  flingGoal,
  follow,
  handBounds,
  hasPalms,
  loopPlan,
  nextView,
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
  turnDuration,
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

/** Angles (degrees to each side) and weights over which the frame is averaged. */
const FRAME_SPREAD: readonly [number, number][] = [
  [0, 4],
  [8, 3],
  [16, 2],
  [24, 1],
];

/**
 * Bounds of all poses in a camera, averaged over the angles around it. The exact box changes size in sudden steps as
 * hands, feet and equipment take turns at its edge; averaged, the figure keeps a steady size and place while it turns.
 */
function steadyBounds(list: NormalizedPose[], cam: Camera, hands: boolean): Bounds {
  const sum: Bounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  let total = 0;
  for (const [off, weight] of FRAME_SPREAD) {
    for (const yaw of off ? [cam.yaw - off, cam.yaw + off] : [cam.yaw]) {
      const c = { yaw, pitch: cam.pitch };
      // Marks count at every angle (they are only drawn at one), so the frame does not jump when they disappear.
      const b = unionBounds(...list.map((p) => (hands ? handBounds(p, c) : poseBounds(p, c, true))));
      sum.minX += b.minX * weight;
      sum.minY += b.minY * weight;
      sum.maxX += b.maxX * weight;
      sum.maxY += b.maxY * weight;
      total += weight;
    }
  }
  return { minX: sum.minX / total, minY: sum.minY / total, maxX: sum.maxX / total, maxY: sum.maxY / total };
}

/**
 * Frame around all poses in a camera, grown to the given aspect ratio (so the frame never changes shape).
 * `hands`: frame only the hands and wrists (the Hands close-up).
 */
function frameFor(list: NormalizedPose[], cam: Camera, aspect?: number, hands = false): Bounds {
  const b = steadyBounds(list, cam, hands);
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

/** How closely the figure follows a finger, and how long it takes to come to rest after a swipe (ms). */
const FOLLOW_MS = 45;
const FLING_MS = 260;

export interface PoseCamera {
  /** `null` = each figure set's default camera. */
  cam: Camera | null;
  /** Ease to a view (`null` = back to the default camera). */
  glide: (to: Camera | null, from: Camera, fallback: Camera) => void;
  /** Follow a camera that keeps moving (a drag), or run out to one (after a swipe). Yaw may run past 180°. */
  chase: (goal: Camera, from: Camera, tauMs?: number) => void;
  /** Stop where the figure is now. */
  stop: () => void;
  /** Where the figure is heading, or `null` when it is at rest. */
  heading: () => Camera | null;
}

/** Camera shared by a set of figures. With reduced motion every change is instant. */
export function usePoseCamera(): PoseCamera {
  const [cam, setCam] = useState<Camera | null>(null);
  const reduced = useReducedMotion();
  const raf = useRef(0);
  const goal = useRef<Camera | null>(null);
  /** The camera of the running chase, unwrapped. */
  const at = useRef<Camera | null>(null);
  const tau = useRef(FOLLOW_MS);
  const show = useCallback((c: Camera) => setCam({ yaw: wrapYaw(c.yaw), pitch: c.pitch }), []);
  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    goal.current = null;
    at.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const glide = useCallback(
    (to: Camera | null, from: Camera, fallback: Camera) => {
      stop();
      const target = to ?? fallback;
      if (reduced || sameCamera(from, target)) {
        setCam(to);
        return;
      }
      goal.current = target;
      const t0 = performance.now();
      const ms = turnDuration(from, target);
      const dy = wrapYaw(target.yaw - from.yaw);
      const dp = target.pitch - from.pitch;
      const step = (now: number) => {
        const t = Math.max(0, Math.min(1, (now - t0) / ms));
        if (t >= 1) {
          goal.current = null;
          setCam(to);
          return;
        }
        const e = easeTurn(t);
        show({ yaw: from.yaw + dy * e, pitch: from.pitch + dp * e });
        raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [reduced, show, stop],
  );

  const chase = useCallback(
    (to: Camera, from: Camera, tauMs = FOLLOW_MS) => {
      if (reduced) {
        stop();
        show(to);
        return;
      }
      goal.current = to;
      tau.current = tauMs;
      if (at.current) return; // already running: it picks up the new goal
      cancelAnimationFrame(raf.current);
      // Start from the turn of `from` nearest the goal, since yaw is wrapped on screen but not here.
      at.current = { yaw: to.yaw + wrapYaw(from.yaw - to.yaw), pitch: from.pitch };
      let last = performance.now();
      const step = (now: number) => {
        const g = goal.current;
        if (!g || !at.current) return;
        const next = follow(at.current, g, now - last, tau.current);
        last = Math.max(last, now);
        if (Math.abs(g.yaw - next.yaw) < 0.1 && Math.abs(g.pitch - next.pitch) < 0.1) {
          stop();
          show(g);
          return;
        }
        at.current = next;
        show(next);
        raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [reduced, show, stop],
  );
  const heading = useCallback(() => goal.current, []);
  return useMemo(() => ({ cam, glide, chase, stop, heading }), [cam, glide, chase, stop, heading]);
}

/** Two quick taps in the same place. Drags, swipes and scrolls do not count. */
function useDoubleTap(onDouble: () => void) {
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const tap = useRef<{ x: number; y: number; t: number } | null>(null);
  return {
    down: (e: PointerEvent<HTMLElement>) => {
      down.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
      if (!e.isPrimary) tap.current = null;
    },
    up: (e: PointerEvent<HTMLElement>) => {
      const d = down.current;
      down.current = null;
      if (!d || e.timeStamp - d.t > 350 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) {
        tap.current = null;
        return;
      }
      const before = tap.current;
      if (before && d.t - before.t < 350 && Math.hypot(d.x - before.x, d.y - before.y) < 40) {
        tap.current = null;
        onDouble();
      } else tap.current = { x: d.x, y: d.y, t: e.timeStamp };
    },
    cancel: () => {
      down.current = null;
      tap.current = null;
    },
  };
}

/**
 * Pointer drag / swipe and arrow keys turn the camera; a double tap goes to the next view. Vertical swipes on touch
 * screens still scroll the page.
 */
function useOrbit(current: Camera, control: PoseCamera, onReset: () => void, onNext: () => void) {
  const drag = useRef<{ id: number; x: number; y: number; from: Camera; moved: boolean; trail: { t: number; cam: Camera }[] } | null>(null);
  const taps = useDoubleTap(onNext);
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    taps.down(e);
    if (e.button !== 0 || !e.isPrimary) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: current, moved: false, trail: [] };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const free = e.pointerType === 'mouse' || e.pointerType === 'pen';
    if (!d.moved) {
      // A few pixels of slack, so a tap does not nudge the figure. The turn then starts from here, without a jump.
      if (Math.hypot(e.clientX - d.x, free ? e.clientY - d.y : 0) < 4) return;
      control.stop();
      d.moved = true;
      d.x = e.clientX;
      d.y = e.clientY;
      d.from = current;
    }
    const cam = { yaw: d.from.yaw - (e.clientX - d.x) * 0.6, pitch: clampPitch(d.from.pitch + (free ? (e.clientY - d.y) * 0.45 : 0)) };
    d.trail.push({ t: e.timeStamp, cam });
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > 90) d.trail.shift();
    control.chase(cam, current);
  };
  const release = (e: PointerEvent<HTMLElement>, fling: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const first = d.trail[0];
    const last = d.trail[d.trail.length - 1];
    if (!d.moved || !fling || !first || last.t - first.t < 8 || e.timeStamp - last.t > 60) return;
    const dt = last.t - first.t;
    const goal = flingGoal(last.cam, (last.cam.yaw - first.cam.yaw) / dt, (last.cam.pitch - first.cam.pitch) / dt);
    if (Math.abs(goal.yaw - last.cam.yaw) + Math.abs(goal.pitch - last.cam.pitch) > 4) control.chase(goal, current, FLING_MS);
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    release(e, true);
    taps.up(e);
  };
  const onPointerCancel = (e: PointerEvent<HTMLElement>) => {
    release(e, false);
    taps.cancel();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const k = e.key;
    const g = control.heading() ?? current;
    let next: Camera | null = null;
    if (k === 'ArrowLeft') next = { yaw: g.yaw + 15, pitch: g.pitch };
    else if (k === 'ArrowRight') next = { yaw: g.yaw - 15, pitch: g.pitch };
    else if (k === 'ArrowUp') next = { yaw: g.yaw, pitch: clampPitch(g.pitch + 10) };
    else if (k === 'ArrowDown') next = { yaw: g.yaw, pitch: clampPitch(g.pitch - 10) };
    else if (k === 'Home') {
      e.preventDefault();
      onReset();
      return;
    }
    if (next) {
      e.preventDefault();
      control.chase(next, current, 80);
    }
  };
  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown };
}

const SWITCH_VIEWS: PoseView[] = ['front', 'side', 'back', 'top', 'three-quarter'];

/** Front / Side / Back / Top / 3/4 buttons plus Reset. */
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
  control,
  label,
  small,
  className,
  hands,
  children,
}: {
  hands?: HandsZoom;
  defaultCam: Camera;
  control: PoseCamera;
  label: string;
  small?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const { cam, glide, heading } = control;
  const current = cam ?? defaultCam;
  const reset = () => glide(null, current, defaultCam);
  const orbit = useOrbit(current, control, reset, () => glide(VIEW_CAMERAS[nextView(heading() ?? current)], current, defaultCam));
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
/**
 * Least time between two drawings, a little under 1/60 s and 1/30 s: screens tick unevenly, and waiting for the full
 * interval would skip a tick now and then, which shows as a stutter. The small variation cards run several at a time.
 */
const FRAME_MS = 1000 / 60 - 4;
const CARD_FRAME_MS = 1000 / 30 - 4;
/** Runs a drawing and returns the least wait until the next: slow devices draw less often, so taps and scrolling stay quick. */
function paced(draw: () => void, frameMs: number): number {
  const t0 = performance.now();
  draw();
  return Math.min(100, Math.max(frameMs, (performance.now() - t0) * 3));
}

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
  const control = usePoseCamera();
  const { cam } = control;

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
    let wait = FRAME_MS;
    const tick = (now: number) => {
      phase.current = (phase.current + ((now - last) / 1000) * (speed / live.current.plan.total)) % 1;
      last = now;
      if (now - lastDraw >= wait) {
        lastDraw = now;
        wait = paced(draw, FRAME_MS);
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
      <Turntable defaultCam={defaultCam} control={control} label={title} hands={hands}>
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
      <p className="hint turn-hint">{en.pose.rotateHint}</p>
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
            {hands && <span className="hint">{en.pose.palmHint}</span>}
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
  const control = usePoseCamera();
  const { cam } = control;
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
        <Turntable defaultCam={defaultCam} control={control} label={mistake.title} small className="pair-stage" hands={hands}>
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
  const control = usePoseCamera();
  const { cam } = control;
  const hands = useHandsZoom(allPoses, handsFirst);
  const defaultCam = list[0]?.camera ?? VIEW_CAMERAS.side;
  const camera = cam ?? defaultCam;
  return { list, control, defaultCam, camera, hands };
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
    let wait = CARD_FRAME_MS;
    const tick = (now: number) => {
      if (now - lastDraw >= wait) {
        lastDraw = now;
        wait = paced(() => draw(now), CARD_FRAME_MS);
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
  // No drag here: the row itself scrolls sideways on phones. The buttons and a double tap turn every figure of the row.
  // The wrapper is always there, so the cards are not rebuilt when the figures finish loading.
  const current = state.camera;
  const { glide, heading } = state.control;
  const taps = useDoubleTap(() => glide(VIEW_CAMERAS[nextView(heading() ?? current)], current, state.defaultCam));
  const onFigure = (e: PointerEvent<HTMLElement>) => Boolean((e.target as Element).closest('.var-pose'));
  return (
    <div
      className="var-stage"
      role="group"
      aria-label={label}
      onPointerDown={(e) => (onFigure(e) ? taps.down(e) : taps.cancel())}
      onPointerUp={taps.up}
      onPointerCancel={taps.cancel}
    >
      {children}
      {state.list.length > 0 && (
      <ViewSwitcher
        current={current}
        defaultCam={state.defaultCam}
        small
        hands={state.hands}
        onPick={(v) => state.control.glide(VIEW_CAMERAS[v], current, state.defaultCam)}
        onReset={() => state.control.glide(null, current, state.defaultCam)}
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
