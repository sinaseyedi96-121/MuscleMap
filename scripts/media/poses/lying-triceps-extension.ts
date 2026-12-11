import type { Pose, Prop } from '../../../src/schema/pose';
import { add, armAngles, benchSide, front, ik, mirror, side, trunk, trunkFromNeck, type Trunk, type V } from '../fk';

/*
 * Lying triceps extension ("skull crusher") with an EZ bar, lying on a flat bench (pad top y = 44), head
 * toward -x, feet flat. Upper arms point up and slightly back toward the head and stay still; the forearms
 * lower the bar to just above the forehead. Angles use the dn() convention (180 = straight up, 270 = toward the head).
 */
const SH: V = [0, -5];
const FLAT = trunk([0, 57], [-84, -92, -97], -86, SH);
const ANKLE: V = [36, 7];
const TOE: V = [55, 3];
const BENCH = benchSide(-95, 12, 44, [-82, 0]);
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR'] }, plates: 'small' };
const UPPER = 192; // upper arm tilted about 12° back toward the head

function pose(t: Trunk, fore: number, note: string): Pose {
  const a = armAngles(t.shoulder, UPPER, fore);
  return side(
    {
      head: t.head,
      neck: t.neck,
      thorax: t.thorax,
      lumbar: t.lumbar,
      pelvis: t.pelvis,
      shoulderR: t.shoulder,
      elbowR: a.elbow,
      wristR: a.wrist,
      handR: a.hand,
      hipR: t.pelvis,
      kneeR: ik(t.pelvis, ANKLE, 44, 43, 1),
      ankleR: ANKLE,
      toeR: TOE,
    },
    { note, props: [...BENCH, BAR] },
  );
}

const start = pose(FLAT, UPPER, 'Top: arms straight, bar above the eyes, upper arms tilted slightly back.');
const end = pose(FLAT, 305, 'Bottom: elbows bent, bar lowered to just above the forehead, upper arms still.');

// Back arching: hips lifted into a bridge, lower back arched; base of the neck stays on the bench.
const BRIDGE = trunkFromNeck([-55, 54.5], [-78, -120, -112], -86, SH);
const archWrong = pose(BRIDGE, 255, 'Hips lifted, lower back arched off the bench.');
const archRight = pose(FLAT, 255, 'Hips and back on the bench, feet flat.');

// ---- seen from above (front view, no floor), bottom position: the forearms point toward the head.
const BODY = {
  head: [0, 166] as V,
  neck: [0, 148] as V,
  thorax: [0, 125] as V,
  lumbar: [0, 108] as V,
  pelvis: [0, 93] as V,
  hipR: [-9, 93] as V,
  kneeR: [-16, 50] as V,
  ankleR: [-25, 51] as V,
  toeR: [-27, 41] as V,
};
const SHOULDER_TOP: V = [-18, 145];
function fromAbove(elbow: V, wrist: V, note: string): Pose {
  const hand = add(wrist, [0, 3]);
  return front(
    {
      ...BODY,
      shoulderR: SHOULDER_TOP,
      elbowR: elbow,
      wristR: wrist,
      handR: hand,
      shoulderL: mirror(SHOULDER_TOP),
      elbowL: mirror(elbow),
      wristL: mirror(wrist),
      handL: mirror(hand),
      hipL: mirror(BODY.hipR),
      kneeL: mirror(BODY.kneeR),
      ankleL: mirror(BODY.ankleR),
      toeL: mirror(BODY.toeR),
    },
    {
      floor: false,
      note,
      props: [
        { type: 'pad', from: [0, 181], to: [0, 74], thickness: 30 },
        { type: 'barbell', at: { mid: ['wristR', 'wristL'] }, plates: 'small', length: 125 },
      ],
      marks: [{ type: 'label', at: [0, 196], text: 'Seen from above', anchor: 'middle' }],
    },
  );
}
const flareWrong = fromAbove([-34, 151], [-17, 169.5], 'Seen from above, bottom: elbows flared out wide, forearms angled in to the bar.');
const flareRight = fromAbove([-17.5, 152], [-16.5, 173.5], 'Seen from above, bottom: elbows about shoulder-width apart, pointing up.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-flaring-wrong': flareWrong,
  'elbows-flaring-right': flareRight,
  'back-arching-wrong': archWrong,
  'back-arching-right': archRight,
});
