import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Pallof press. Standing side-on to a cable column on the figure's left (+x), handle at chest height, feet about
 * shoulder-width, knees soft, glutes tight, ribs down. Both hands on one handle. Start: handle against the middle of
 * the chest. End: arms pressed straight out in front of the chest; the cable pulls the hands toward the column and the
 * torso stays square.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const PULLEY: V3 = [105, 124, 4];

/** Cable column standing to the side: pulley `pulley`, frame behind it along +x. */
function towerX(pulley: V3): Prop[] {
  const back = pulley[0] + 12;
  return [
    { type: 'stack', at: [back, 0, pulley[2]], h: 60 },
    { type: 'frame', from: [back, 0, pulley[2] - 18], to: [back, 215, pulley[2] - 18], width: 5 },
    { type: 'frame', from: [back, 0, pulley[2] + 18], to: [back, 215, pulley[2] + 18], width: 5 },
    { type: 'frame', from: [back, 215, pulley[2] - 18], to: [back, 215, pulley[2] + 18], width: 5 },
    { type: 'frame', from: [back, pulley[1], pulley[2]], to: pulley, width: 3 },
  ];
}
const HANDS = { mid: ['wristR', 'handR', 'wristL', 'handL'] } as const;
const PROPS: Prop[] = [...towerX(PULLEY), { type: 'cable', from: { mid: [...HANDS.mid] }, to: PULLEY, handle: 'single' }];

interface Opt {
  pressed: boolean;
  pitch?: number;
  roll?: number;
  flex?: [number, number, number];
  side?: [number, number, number];
  pelvis?: V3;
  head?: number;
}
function lifter(o: Opt): Figure {
  const f = figure({ pelvis: o.pelvis ?? [0, 91, 0], pitch: o.pitch ?? 1, roll: o.roll ?? 0 })
    .spine({ flex: o.flex ?? [0, 0, 1], side: o.side ?? [0, 0, 0] })
    .head({ flex: o.head ?? -4, side: o.roll ? -o.roll * 0.5 : 0 })
    .shoulder('both', { protract: o.pressed ? 4 : -4 })
    .legTo('R', [-17, 7, 0], { foot: 'flat', toeOut: 8 })
    .legTo('L', [17, 7, 0], { foot: 'flat', toeOut: 8 });
  const c = f.frame('chest');
  const sh = f.j('shoulderR');
  const mid: V3 = [c.o[0], sh[1] - (o.pressed ? 10 : 14), 0];
  // Pressed: as far forward as the farther (right) arm reaches with the elbow just short of locked.
  const wx = (s: 'R' | 'L') => mid[0] + sg(s) * 2.5 + 3;
  const zReach = (s: 'R' | 'L') => {
    const p = f.j(`shoulder${s}`);
    return p[2] + Math.sqrt(58.4 ** 2 - (wx(s) - p[0]) ** 2 - (mid[1] - p[1]) ** 2);
  };
  const z = o.pressed ? Math.min(zReach('R'), zReach('L')) : f.j('shoulderR')[2] + 16;
  for (const s of sides) {
    const w: V3 = [wx(s), mid[1], z];
    f.armTo(s, w, { pole: [sg(s) * 0.6, -1, -0.2], hand: [-sg(s) * 0.15, 0.25, 1] });
  }
  // Both hands wrapped around the one handle, palms facing each other.
  f.palm('both', 'in');
  return f;
}
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: PROPS, marks });

const startF = lifter({ pressed: false });
const endF = lifter({ pressed: true });
const start = pose(startF, 'side', 'Start: side-on to a chest-high cable (column on the left), handle held against the middle of the chest.');
const end = pose(endF, 'side', 'Pressed out: arms straight in front of the chest, torso square and still; hold here.');

const PLUMB: Mark[] = [{ type: 'line', from: { joint: 'pelvis', dy: -12 }, to: { joint: 'pelvis', dy: 85 }, dashed: true }];
const leanWrong = pose(lifter({ pressed: true, roll: 10, side: [-2, -3, -2], pelvis: [4, 90.5, 0] }), 'front', 'Arms pressed out, torso tilted sideways away from the cable column.', PLUMB);
const leanRight = pose(endF, 'front', 'Torso upright, hips and shoulders level.', PLUMB);

const ribsWrong = pose(lifter({ pressed: true, pitch: -7, flex: [-12, -8, -2], pelvis: [0, 90.5, 5], head: 6 }), 'side', 'Ribs flared, lower back arched, hips pushed forward.', PLUMB);
const ribsRight = pose(endF, 'side', 'Ribs down, glutes tight, neutral spine.', PLUMB);

export default (): Record<string, Pose> => ({
  start,
  end,
  'leaning-away-wrong': leanWrong,
  'leaning-away-right': leanRight,
  'ribs-flaring-wrong': ribsWrong,
  'ribs-flaring-right': ribsRight,
});
