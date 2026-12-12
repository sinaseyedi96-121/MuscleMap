import type { Pose } from '../../../src/schema/pose';
import { figure, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Dead bug, lying face up on the floor, head toward −z. Start: arms pointing straight up over the shoulders, hips and
 * knees bent 90° (knees over the hips, shins level), lower back flat. End: right arm lowered back beside the head
 * (just above the floor), left leg straightened and lowered to hover just above the floor; the other two limbs stay.
 */
/** Spine segment angles (lower / mid / upper) as fk3d flexion (the kit adds a standing curve). */
const seg = (a: number, b: number, c: number): [number, number, number] => [a, b - 3.4, c + 5.9];
const TABLE: LegSpec = { flex: 90, knee: 90, ankle: 10, abd: 4, toeOut: 0 };
const UP = { elev: 90, plane: 88, elbow: 3 };

interface Opt {
  armR?: { elev: number; plane?: number; elbow?: number };
  legL?: LegSpec;
  /** Left ankle on a fixed point (knee bent toward the ceiling) instead of `legL`. */
  legLTo?: V3;
  spine?: [number, number, number];
  pelvisTilt?: number;
  head?: number;
  /** Right leg (default: the 90/90 table). */
  legR?: LegSpec;
  /** Keep the pelvis (sacrum) on the floor instead of keeping the upper back down by moving the whole body. */
  sacrumDown?: boolean;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: [0, 11, 0], pitch: -90 + (o.pelvisTilt ?? 0) })
    .spine({ flex: o.spine ?? seg(0, 0, 0) })
    .head({ flex: o.head ?? -6 })
    .shoulder('both', { protract: 4 })
    .arm('R', { plane: 88, elbow: 3, ...(o.armR ?? UP) })
    .arm('L', UP)
    .leg('R', o.legR ?? TABLE)
    .leg('L', o.legL ?? TABLE)
    // Arms reaching, palms facing each other.
    .palm('both', 'in');
  // Keep the upper back on the floor whatever the pelvis and lower back do.
  const n = f.j('neck');
  if (!o.sacrumDown && n[1] !== 11) f.at('pelvis', [0, 11 - (n[1] - 11), 0]);
  if (o.legLTo) f.legTo('L', o.legLTo, { pole: [0.1, 1, 0.3], foot: [0, 0.55, 0.85] });
  return f;
}
const pose = (f: Figure, note: string): Pose => f.pose('side', { note });

const REACH = { elev: 172, plane: 88, elbow: 3 };
const LOW_LEG: LegSpec = { flex: 14, knee: 0, ankle: 15, abd: 2, toeOut: 0 };
const startF = lifter({});
const endF = lifter({ armR: REACH, legL: LOW_LEG });
const start = pose(startF, 'Start: lying on the back, arms straight up over the shoulders, hips and knees bent 90°, lower back flat.');
const end = pose(endF, 'Right arm lowered back beside the head, left leg straightened to hover just above the floor, lower back flat.');

// Lower back arched off the floor: the pelvis tips forward (sacrum and upper back stay down), the lumbar point rises
// and the mid back bends back down to the floor. The right leg stays in its 90/90 position (hip flexion corrected
// for the pelvic tilt); the straight left leg is a little lower than in the right figure.
const TILT = 28;
const archWrong = pose(
  lifter({
    armR: REACH,
    pelvisTilt: TILT,
    sacrumDown: true,
    spine: [0, -TILT - 26, 28],
    legR: { ...TABLE, flex: 90 + TILT },
    legL: { flex: 20 + TILT, knee: 0, ankle: 15, abd: 2, toeOut: 0 },
  }),
  'Left leg low and straight, lower back clearly arched off the floor, pelvis tipped forward.',
);
const archRight = pose(lifter({ armR: REACH, legL: { flex: 30, knee: 0, ankle: 15, abd: 2, toeOut: 0 } }), 'Leg lowered only as far as the lower back stays flat on the floor.');

const headWrong = pose(lifter({ spine: seg(0, 6, 14), head: 34 }), 'Head and neck lifted off the floor, chin toward the chest.');
const headRight = pose(startF, 'Head resting on the floor, eyes on the ceiling.');

// Heel tap: the loop runs from the main start figure to this one.
const varKnee = pose(lifter({ armR: REACH, legLTo: [12, 8, 52] }), 'Heel tap: the lowering leg keeps its knee bent and taps the heel to the floor.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'back-arching-wrong': archWrong,
  'back-arching-right': archRight,
  'head-lifting-wrong': headWrong,
  'head-lifting-right': headRight,
  'var-knee-bent-end': varKnee,
});
