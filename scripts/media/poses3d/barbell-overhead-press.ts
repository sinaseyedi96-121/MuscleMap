import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { cross3, figure, madd3, norm3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Standing barbell overhead press. Feet hip-width (ankles x ±12), glutes and abs tight, torso upright.
 * Grip just outside shoulder width (wrists x ±25). Start: bar resting on the front delts / upper chest, forearms about
 * vertical, elbows slightly in front of the bar. Mid: bar passing the forehead, head moved back a little.
 * Top: arms straight, bar over the shoulders and the middle of the foot, head forward "through the window".
 * Also exports the upright-backrest bench used by the seated variation (and the seated dumbbell press).
 */
const DEG = Math.PI / 180;
const GRIP = 25;
const MIDFOOT = 4;

interface Stand {
  pitch?: number;
  flex?: [number, number, number];
  head?: number;
  elevate?: number;
  pelvis?: V3;
  knee?: boolean;
}
function stander(s: Stand = {}): Figure {
  const f = figure({ pelvis: s.pelvis ?? [0, 92.8, -1], pitch: s.pitch ?? 0 })
    .spine({ flex: s.flex ?? [0, 0, 0] })
    .head({ flex: s.head ?? 0 })
    .shoulder('both', { elevate: s.elevate ?? 0 });
  f.legTo('R', [-12, 7, 0], { foot: 'flat' }).legTo('L', [12, 7, 0], { foot: 'flat' });
  return f;
}

/** Both wrists at (∓x, y, z), elbows toward `pole` (pole x + = outward), hands along `hand` (x + = outward). */
export function bothTo(f: Figure, w: V3, pole: V3, hand: V3 = [0, 1, 0]): Figure {
  const x = Math.abs(w[0]);
  f.armTo('R', [-x, w[1], w[2]], { pole: [-pole[0], pole[1], pole[2]], hand: [-hand[0], hand[1], hand[2]] });
  f.armTo('L', [x, w[1], w[2]], { pole, hand });
  return f;
}

const BAR = (plates: 'medium' | 'small' = 'medium'): Prop => ({ type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates });
/** Overhand grip on a bar along x: palm = bar axis × hand (forward, turning up as the wrist bends back). */
function palms(f: Figure): Figure {
  for (const s of ['R', 'L'] as const) f.palm(s, norm3(cross3([1, 0, 0], norm3(sub3(f.j(`hand${s}`), f.j(`wrist${s}`))))));
  return f;
}
const make = (f: Figure, view: Pose['view'], note: string, extra: Prop[] = [], camera?: { yaw: number; pitch: number }): Pose =>
  palms(f).pose(view, { note, props: [BAR(), ...extra], camera });

// Rack position: wrists under the bar in front of the throat; elbows a little in front of the bar.
const RACK = (f: Figure, x = GRIP, hand: V3 = [0, 1, -0.12]) => {
  const n = f.j('neck');
  return bothTo(f, [x, n[1] - 9, n[2] + 13], [0.25, -1, 0.7], hand);
};
const startF = RACK(stander({ head: -4 }));
const midF = (() => {
  const f = stander({ head: -16, flex: [0, -2, -2] });
  const h = f.j('head');
  return bothTo(f, [GRIP, h[1] + 2, MIDFOOT + 10], [0.4, -1, 0.3]);
})();
const topF = (() => {
  const f = stander({ head: 8, elevate: 8, flex: [0, 1, 2] });
  return bothTo(f, [GRIP, 198, MIDFOOT - 2], [1, -0.2, 0], [0, 1, 0]);
})();

const start = make(startF, 'side', 'Start: bar on the front of the shoulders and upper chest, forearms vertical, elbows slightly in front of the bar.');
const mid = make(midF, 'side', 'Passing the face: head moved back a little so the bar travels straight up past the chin and forehead.');
const end = make(topF, 'side', 'Top: arms straight, bar over the shoulders and the middle of the foot, head forward through the arms.');

// Leaning back at the top: hips pushed forward, torso leaning back, lower back arched hard.
const leanF = (() => {
  const f = stander({ pelvis: [0, 91.5, 5], pitch: -5, flex: [-17, -9, -3], head: 2, elevate: 6 });
  const sh = f.j('shoulderR');
  return bothTo(f, [GRIP, sh[1] + 54, sh[2] + 6], [1, -0.2, 0]);
})();
const leanWrong = make(leanF, 'side', 'Pressing with the hips pushed forward and the torso leaning back, a big arch in the lower back.');
const leanRight = make(topF, 'side', 'Glutes and abs tight, ribs down, torso nearly upright, bar over the middle of the foot.');

// Bar out in front at the top.
const frontF = (() => {
  const f = stander({ head: -6, elevate: 4 });
  const sh = f.j('shoulderR');
  return bothTo(f, [GRIP, sh[1] + 49, sh[2] + 27], [1, -0.4, 0]);
})();
const frontWrong = make(frontF, 'side', 'Top: bar well in front of the head, arms angled forward.');
const frontRight = make(topF, 'side', 'Top: bar over the middle of the foot, head slightly forward through the arms.');

// Wrists bent back at the start: bar in the fingers behind the forearm line. Both figures use a camera from the
// front-left, so the right forearm and hand show in profile beside the chest, clear of the plates (in the exact side
// view a plate covers them and from the right the hand sits in front of the chest), and a dashed line
// continues the forearm past the wrist.
const WRIST_CAM = { yaw: -60, pitch: 5 };
const FOREARM_LINE: Mark[] = [{ type: 'line', from: { along: ['elbowR', 'wristR'], t: 0.55 }, to: { along: ['elbowR', 'wristR'], t: 1.75 }, dashed: true }];
const wristPose = (f: Figure, note: string): Pose => palms(f).pose('side', { note, props: [BAR()], marks: FOREARM_LINE, camera: WRIST_CAM });
// The bent hand would tip back into the chest from the normal rack spot, so the wrists sit a few cm further forward.
const bentF = (() => {
  const f = stander({ head: -4 });
  const n = f.j('neck');
  return bothTo(f, [GRIP, n[1] - 9, n[2] + 19], [0.25, -1, 0.5], [0, Math.cos(70 * DEG), -Math.sin(70 * DEG)]);
})();
const bentWrong = wristPose(bentF, 'Start: wrists bent far back, bar sitting in the fingers behind the forearm line.');
const bentRight = wristPose(startF, 'Start: bar low in the palms, wrists stacked over the forearms.');

// ---- variations
const WIDE = 38;
const varWide = make(RACK(stander({ head: -4 }), WIDE, [0, 1, -0.12]), 'front', 'Wide grip, start: hands about 1.5 times shoulder width, forearms angled outward.');
const varWideMid = make(
  (() => {
    const f = stander({ head: -16, flex: [0, -2, -2] });
    return bothTo(f, [WIDE, f.j('head')[1] + 2, MIDFOOT + 10], [0.6, -1, 0.2]);
  })(),
  'front',
  'Wide grip, passing the face: head back a little, elbows pointing more to the sides.',
);
const varWideEnd = make(
  (() => {
    const f = stander({ head: 8, elevate: 8, flex: [0, 1, 2] });
    const sh = f.j('shoulderL');
    const dx = WIDE - sh[0];
    return bothTo(f, [WIDE, sh[1] + Math.sqrt(58.4 ** 2 - dx * dx - 9), MIDFOOT - 2], [1, -0.2, 0]);
  })(),
  'front',
  'Wide grip, top: arms straight and angled out, bar over the shoulders, a shorter press.',
);

/** Bench with an upright back pad: seat top 46 cm, back pad tilted ~6° back. */
export const SEAT_TOP = 46;
export function uprightBench(): Prop[] {
  const p = seatedBody().frame('pelvis');
  const back = (t: number, off = 16): V3 => madd3(madd3(p.o, p.z, -off), p.y, t);
  return [
    { type: 'pad', from: [0, SEAT_TOP - 4, -18], to: [0, SEAT_TOP - 4, 22], thickness: 8, width: 32 },
    { type: 'pad', from: back(-4), to: back(70), thickness: 8, width: 30 },
    { type: 'frame', from: [0, SEAT_TOP - 8, 6], to: [0, 2, 6], width: 4 },
    { type: 'frame', from: back(30, 21), to: [0, 2, back(30, 21)[2]], width: 4 },
    { type: 'frame', from: [0, 2, back(30, 21)[2] - 8], to: [0, 2, 28], width: 4 },
  ];
}
/** Seated upright against the back pad, feet flat. */
export function seatedBody(o: { flex?: [number, number, number]; head?: number; slide?: number; pitch?: number; elevate?: number } = {}): Figure {
  const f = figure({ pelvis: [0, SEAT_TOP + 13, -5 + (o.slide ?? 0)], pitch: o.pitch ?? -6 })
    .spine({ flex: o.flex ?? [2, 0, 0] })
    .head({ flex: o.head ?? 4 })
    .shoulder('both', { elevate: o.elevate ?? 0 });
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    f.legTo(s, [sgn * 22, 7, 44], { foot: 'flat', toeOut: 12, pole: [sgn * 0.3, 0.4, 1] });
  }
  return f;
}
const seatedF = (() => {
  const f = seatedBody({ head: 8, elevate: 8 });
  const sh = f.j('shoulderR');
  return bothTo(f, [GRIP, sh[1] + 55, sh[2] + 2], [1, -0.2, 0]);
})();
const varSeated = make(seatedF, 'side', 'Seated against an upright back pad, top: feet flat, bar pressed overhead over the shoulders.', uprightBench());
// Seated start and mid: the standing rack and face-passing positions, placed relative to the seated neck.
const standNeckZ = stander().j('neck')[2];
const varSeatedStart = make(RACK(seatedBody({ head: 0 })), 'side', 'Seated, start: back on the pad, bar on the front of the shoulders, forearms vertical.', uprightBench());
const varSeatedMid = make(
  (() => {
    const f = seatedBody({ head: -12 });
    return bothTo(f, [GRIP, f.j('head')[1] + 2, f.j('neck')[2] + MIDFOOT + 10 - standNeckZ], [0.4, -1, 0.3]);
  })(),
  'side',
  'Seated, passing the face: head back a little, the bar travelling straight up.',
  uprightBench(),
);

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'leaning-back-wrong': leanWrong,
  'leaning-back-right': leanRight,
  'bar-out-front-wrong': frontWrong,
  'bar-out-front-right': frontRight,
  'wrists-bent-back-wrong': bentWrong,
  'wrists-bent-back-right': bentRight,
  'var-wide-grip-start': varWide,
  'var-wide-grip-mid': varWideMid,
  'var-wide-grip-end': varWideEnd,
  'var-seated-start': varSeatedStart,
  'var-seated-mid': varSeatedMid,
  'var-seated-end': varSeated,
});
