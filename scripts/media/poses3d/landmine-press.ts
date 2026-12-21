import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, dist3, figure, madd3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Landmine press. One end of the barbell sits in a floor pivot in front of the lifter, the other end is pressed up and
 * forward along an arc around it. One arm (right): standing in a split stance, left foot forward, bar end starting in
 * front of the right shoulder. The hand is wrapped around the end of the bar, palm facing in, plates just below it.
 */
const BAR_LEN = 200;
type P2 = 'R' | 'both';

interface Body {
  pelvis: V3;
  pitch?: number;
  flex?: [number, number, number];
  head?: number;
  protract?: number;
  kneel?: boolean;
  even?: boolean;
}
function body(b: Body): Figure {
  const f = figure({ pelvis: b.pelvis, pitch: b.pitch ?? 5 })
    .spine({ flex: b.flex ?? [2, 2, 0] })
    .head({ flex: b.head ?? -4 })
    .shoulder('R', { protract: b.protract ?? 0 });
  if (b.even) f.shoulder('L', { protract: b.protract ?? 0 });
  if (b.kneel) {
    const hip = f.j('hipR');
    const kneeY = 6;
    const kz = hip[2] - Math.sqrt(Math.max(0, dist3(f.j('hipR'), f.j('kneeR')) ** 2 - (hip[1] - kneeY) ** 2));
    // Right knee on the floor under the hip, shin back along the floor, top of the foot down; left foot flat in front.
    const ankle: V3 = [hip[0], 9, kz - 41.8];
    f.legTo('R', ankle, { pole: [0, -1, 0.6], foot: [0, -0.32, -1] });
    f.legTo('L', [11, 7, 38], { foot: 'flat', toeOut: 6, pole: [0.1, 0.5, 1] });
  } else if (b.even) {
    f.legTo('R', [-14, 7, 0], { foot: 'flat' }).legTo('L', [14, 7, 0], { foot: 'flat' });
  } else {
    f.legTo('L', [11, 7, 22], { foot: 'flat', toeOut: 6 });
    f.legTo('R', [-12, 7, -24], { foot: 'flat', toeOut: 14 });
  }
  return f;
}

/** Point on the bar end's arc (radius BAR_LEN about the pivot, in the plane x = `x`) at `up`° above the floor. */
const onArc = (pivot: V3, x: number, up: number): V3 => {
  const a = (up * Math.PI) / 180;
  const dx = x - pivot[0];
  const r = Math.sqrt(BAR_LEN ** 2 - dx * dx);
  return [x, pivot[1] + r * Math.sin(a), pivot[2] - r * Math.cos(a)];
};

function press(f: Figure, hands: P2, pivot: V3, grip: V3, pole: V3): Prop[] {
  const d = norm3(sub3(grip, pivot)); // pivot → bar end
  const up = norm3(reject3([0, 1, 0], d)); // fingers: up and forward, square to the bar
  for (const s of hands === 'both' ? (['R', 'L'] as const) : (['R'] as const)) {
    const o = s === 'R' ? -1 : 1;
    const side = hands === 'both' ? o * 4 : 0;
    // The bar runs through the middle of the hand (4.5 cm past the wrist).
    f.armTo(s, add3(madd3(grip, up, -4.5), [side, 0, 0]), { pole: [o * pole[0], pole[1], pole[2]], hand: up });
    f.palm(s, 'in');
  }
  if (hands === 'R') {
    // Free arm: relaxed at the side.
    f.arm('L', { elev: 14, plane: 15, elbow: 12 }).palm('L', 'in');
  }
  return [
    { type: 'frame', from: [pivot[0], 0, pivot[2] - 9], to: [pivot[0], 0, pivot[2] + 9], width: 6 },
    { type: 'frame', from: [pivot[0], 1, pivot[2]], to: pivot, width: 5 },
    { type: 'frame', from: pivot, to: madd3(grip, d, 5), width: 3.4 },
    { type: 'plates', at: madd3(grip, d, -17), axis: d, plates: 'small' },
  ];
}
interface Rep {
  hands?: P2;
  pivotX?: number;
  pivotZ: number;
  gripX: number;
  /** Bar angle above the floor; 'straight' = as high as the arm reaches (arm all but straight). */
  up: number | 'straight';
  pole: V3;
}
/** Right wrist when the bar is `up`° above the floor (see press). */
function wristAt(pivot: V3, r: Rep, up: number): V3 {
  const grip = onArc(pivot, r.gripX, up);
  const d = norm3(sub3(grip, pivot));
  return add3(madd3(grip, norm3(reject3([0, 1, 0], d)), -4.5), [r.hands === 'both' ? -4 : 0, 0, 0]);
}
function rep(b: Body, r: Rep, view: Pose['view'], note: string, camera?: { yaw: number; pitch: number }): Pose {
  const f = body(b);
  const pivot: V3 = [r.pivotX ?? r.gripX, 4, r.pivotZ];
  let up = r.up === 'straight' ? 75 : r.up;
  if (r.up === 'straight') while (up > 20 && dist3(f.j('shoulderR'), wristAt(pivot, r, up)) > 58.4) up -= 0.25;
  const props = press(f, r.hands ?? 'R', pivot, onArc(pivot, r.gripX, up), r.pole);
  return f.pose(view, { note, props, camera });
}
const STAND: Body = { pelvis: [0, 88.5, -2] };
const REACH: Body = { pelvis: [0, 88.5, 2], pitch: 9, protract: 14, head: -8 };
const ONE = { pivotZ: 183, pivotX: -12 };
const DOWN: Rep = { ...ONE, gripX: -20, up: 39, pole: [0.35, -1, -0.1] };
const UP: Rep = { ...ONE, gripX: -16, up: 'straight', pole: [0.8, -1, 0] };

const KNEEL_DOWN: Body = { pelvis: [0, 49, -2], kneel: true, pitch: 3 };
const KNEEL_UP: Body = { pelvis: [0, 49, -1], kneel: true, pitch: 8, protract: 14, head: -8 };

const CAM = { yaw: 62, pitch: 8 };

export default (): Record<string, Pose> => ({
  start: rep(STAND, DOWN, 'side', 'Start: split stance, bar end in front of the right shoulder, elbow under the hand.', CAM),
  end: rep(REACH, UP, 'side', 'Top: arm straight, bar pressed up and forward, body leaning slightly into it.', CAM),
  'leaning-back-wrong': rep({ pelvis: [0, 85.5, 11], pitch: -6, flex: [-18, -10, -2], head: 6 }, { ...ONE, gripX: -18, up: 45, pole: [0.6, -1, 0] }, 'side', 'Pressing with the hips pushed forward, the lower back arched and the torso leaning back.'),
  'leaning-back-right': rep({ ...REACH, protract: 6 }, { ...ONE, gripX: -18, up: 45, pole: [0.6, -1, 0] }, 'side', 'Pressing with the ribs down and the body in one line, leaning slightly forward.'),
  'elbow-flared-wrong': rep(STAND, { ...DOWN, pole: [1, 0.1, 0] }, 'front', 'Start: elbow lifted out to the side, forearm no longer behind the bar.'),
  'elbow-flared-right': rep(STAND, DOWN, 'front', 'Start: elbow tucked under the hand, close to the ribs.'),
  'var-two-hands-start': rep({ ...STAND, even: true, pelvis: [0, 91, -2] }, { hands: 'both', pivotZ: 190, gripX: 0, up: 38, pole: [0.8, -1, 0] }, 'three-quarter', 'Two hands, start: both hands around the end of the bar at the upper chest.'),
  'var-two-hands-end': rep({ ...REACH, even: true, pelvis: [0, 91, -1], pitch: 7 }, { hands: 'both', pivotZ: 190, gripX: 0, up: 'straight', pole: [0.8, -1, 0] }, 'three-quarter', 'Two hands, top: arms straight, bar pressed up and forward.'),
  'var-half-kneeling-start': rep(KNEEL_DOWN, { ...ONE, gripX: -20, up: 26, pole: [0.35, -1, -0.1], pivotZ: 200 }, 'side', 'Half kneeling, start: right knee down, bar end in front of the right shoulder.', CAM),
  'var-half-kneeling-end': rep(KNEEL_UP, { ...ONE, gripX: -16, up: 'straight', pole: [0.8, -1, 0], pivotZ: 200 }, 'side', 'Half kneeling, top: arm straight, bar pressed up and forward.', CAM),
});
