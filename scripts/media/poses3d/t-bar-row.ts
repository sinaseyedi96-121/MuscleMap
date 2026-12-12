import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, madd3, mul3, norm3, sub3, type Figure, type V3 } from '../fk3d';
import { hangArms, hinge, rowArms, torsoArc, type Hinge } from './barbell-bent-over-row';

/*
 * T-bar row with a landmine: one end of the barbell sits in a pivot on the floor behind the lifter (z = −115), the
 * bar runs forward between the legs, plates on the front end. The lifter stands astride it, feet about shoulder
 * width (ankles 17 cm from the middle), and holds a close V-handle hooked under the bar just behind the plates.
 * Start: hinged, torso about 45° to the floor, back flat, arms hanging straight. End: handle at the lower chest /
 * upper stomach, elbows driven back past the torso close to the body, same torso angle.
 */
const PIVOT: V3 = [0, 4, -115];

type Grip = 'v' | 'wide';
const GRIP_X: Record<Grip, number> = { v: 5.5, wide: 31 };

function props(grip: Grip): Prop[] {
  const hands = { mid: ['wristR', 'handR', 'wristL', 'handL'] } as const;
  return [
    { type: 'frame', from: [0, 0, PIVOT[2] - 8], to: [0, 0, PIVOT[2] + 8], width: 6 },
    { type: 'frame', from: [0, 2, PIVOT[2]], to: PIVOT, width: 5 },
    ...(grip === 'v'
      ? ([
          { type: 'bar', at: { mid: ['wristR', 'handR'] }, axis: [0, 0, 1], length: 12 },
          { type: 'bar', at: { mid: ['wristL', 'handL'] }, axis: [0, 0, 1], length: 12 },
        ] as Prop[])
      : ([{ type: 'bar', at: hands, length: 76 }] as Prop[])),
  ];
}

/** Pose with the bar drawn from the pivot to just above the hands and the plates on its end. */
function pose(f: Figure, view: Pose['view'], note: string, grip: Grip = 'v', marks?: Mark[]): Pose {
  // V-handle: palms facing each other; wide handles: overhand, palms back toward the legs (hands point down).
  f.palm('both', grip === 'v' ? 'in' : 'back');
  const j = f.joints();
  const hands = mul3(add3(add3(j.wristR, j.handR), add3(j.wristL, j.handL)), 0.25);
  const onBar = add3(hands, [0, 5, 0]);
  const d = norm3(sub3(onBar, PIVOT));
  const end = madd3(onBar, d, 24);
  const plate = madd3(onBar, d, 13);
  return f.pose(view, {
    note,
    props: [
      ...props(grip),
      // Bar from the pivot through a point 5 cm above the hands, 24 cm past it, plates on the end.
      { type: 'frame', from: PIVOT, to: end, width: 3 },
      { type: 'plates', at: plate, axis: d, plates: 'medium' },
      // Handle yoke: from the grip(s) up to the bar.
      { type: 'frame', from: hands, to: onBar, width: 3 },
    ],
    marks,
  });
}

const SET: Hinge = { pitch: 46, spine: [-2, 0, 0], head: -8, reach: 84.5, shZ: 6, stance: 17, toeOut: 12, protract: 6 };
const PULL: Hinge = { ...SET, protract: -14 };
const V_POLE: V3 = [-0.25, 1, -0.8];
const startF = hangArms(hinge(SET), GRIP_X.v, { pole: [-0.3, 0, -1] });
const endF = rowArms(hinge(PULL), GRIP_X.v, 30, 15, V_POLE);

const start = pose(startF, 'side', 'Start: astride the bar, hinged with the torso about 45° to the floor, back flat, arms hanging straight on a close V-handle.');
const end = pose(endF, 'side', 'End: handle pulled to the lower chest, elbows driven back past the torso close to the body, same torso angle.');

const roundWrong = pose(hangArms(hinge({ pitch: 34, spine: [26, 18, 12], head: 16, reach: 84.5, shZ: 14, stance: 17, toeOut: 12, protract: 12 }), GRIP_X.v, { pole: [-0.3, 0, -1] }), 'side', 'Start: lower back clearly rounded, hips tucked under, head down.');
const roundRight = pose(startF, 'side', 'Start: flat back, chest up, hips pushed back.');

const heaveWrong = pose(
  rowArms(hinge({ pitch: 18, spine: [-6, -4, 0], head: -2, reach: 86.2, shZ: -2, stance: 17, toeOut: 12, protract: -14 }), GRIP_X.v, 32, 14, [-0.2, 0.3, -1]),
  'side',
  'End: torso jerked up to about 70° as the handle reaches the chest.',
);
const heaveRight = pose(endF, 'side', 'End: torso still at about 45°, handle at the lower chest.');

// ---- variations: full reps on the same landmine.
const varWideStart = pose(hangArms(hinge(SET), GRIP_X.wide, { pole: [-0.8, 0, -0.6] }), 'three-quarter', 'Wide handles, palms down, start: hands about 1.5 times shoulder width, arms hanging.', 'wide');
const varWideEnd = pose(rowArms(hinge(PULL), GRIP_X.wide, 26, 15, [-1, 0.8, -0.3]), 'three-quarter', 'Wide handles, palms down, end: elbows out about 65° from the torso, handle to the lower chest.', 'wide');
const LOW: Hinge = { pitch: 68, spine: [-2, 0, 0], head: -12, reach: 81, shZ: 6, stance: 17, toeOut: 12, protract: 6 };
const lowStartF = hangArms(hinge(LOW), GRIP_X.v, { pole: [-0.3, 0, -1] });
const lowEndF = rowArms(hinge({ ...LOW, protract: -14 }), GRIP_X.v, 30, 15, V_POLE);
const varLowStart = pose(lowStartF, 'side', 'Torso lower, start: torso about 25° above the floor, knees bent a little more, arms hanging.', 'v', torsoArc(lowStartF));
const varLowEnd = pose(lowEndF, 'side', 'Torso lower, end: handle pulled to the chest, torso still about 25° above the floor.', 'v', torsoArc(lowEndF));

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'standing-up-wrong': heaveWrong,
  'standing-up-right': heaveRight,
  'var-wide-overhand-start': varWideStart,
  'var-wide-overhand-end': varWideEnd,
  'var-torso-low-start': varLowStart,
  'var-torso-low-end': varLowEnd,
});
