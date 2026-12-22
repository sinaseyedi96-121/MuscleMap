import type { Mark, Pose } from '../../../src/schema/pose';
import { figure, norm3, sub3, dot3, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Glute bridge. Lying face up on the floor (head toward −z), knees bent, feet flat and hip-width apart, arms on the
 * floor by the sides. The upper back and head stay on the floor (see place()). At the top the shoulders, hips and knees
 * form a straight line (solved), the knees are bent about 90° and the shins near vertical.
 */
const NECK_Z = -56;
const ANKLE_X = 12;
const ANKLE_Z = 50;

interface Setup {
  /** 'flat' = pelvis on the floor; 'line' = hips in line with shoulders and knees; or a pelvis height. */
  hips: 'flat' | 'line' | number | { neck: number };
  /** Extra hip height above the straight line (cm), for the over-arched fault. */
  above?: number;
  spine?: [number, number, number];
  head?: number;
  ankleZ?: number;
  knees?: 'in';
  /** On the heels, toes up. */
  heels?: boolean;
  liftL?: LegSpec;
}

const flat = (sgn: number, out = 10): V3 => {
  const h = Math.sqrt(19.5 * 19.5 - 16);
  const a = (out * Math.PI) / 180;
  return [sgn * Math.sin(a) * h, -4, Math.cos(a) * h];
};

const DEG = 180 / Math.PI;
/** Elevation (degrees) of b above a, looking along −z (toward the head). */
const elevation = (a: V3, b: V3): number => Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) * DEG;

/**
 * Whole-body pitch → figure with the upper back on the floor: the thorax→neck segment is turned (upper-spine flexion)
 * so the neck is 4 cm lower than the mid back, the head rests on the floor, and the neck sits 10 cm up at z = NECK_Z.
 */
function place(s: Setup, pitch: number): Figure {
  const sp = s.spine ?? [0, 0, 0];
  const make = (upper: number, head: number) =>
    figure({ pelvis: [0, 30, 0], pitch })
      .spine({ flex: [sp[0], sp[1], upper] })
      .head({ flex: head });
  let f = make(sp[2], 0);
  // Upper segment: neck 4 cm below the thorax point (flexion turns it toward the front = up).
  const want = -Math.asin(4 / 23) * DEG;
  const upper = sp[2] + (want - elevation(f.j('thorax'), f.j('neck')));
  f = make(upper, 0);
  // Head: centre 1.5 cm above the neck, resting on the floor.
  const wantH = Math.asin(1.5 / 18) * DEG;
  const head = wantH - elevation(f.j('neck'), f.j('head'));
  f = make(upper, head + (s.head ?? 0));
  const n = f.j('neck');
  const pel = f.j('pelvis');
  f.at('pelvis', [pel[0], pel[1] + 10 - n[1], pel[2] + NECK_Z - n[2]]);
  const az = s.ankleZ ?? ANKLE_Z;
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    if (side === 'L' && s.liftL) {
      f.leg('L', s.liftL);
      continue;
    }
    const pole: V3 = s.knees === 'in' ? [-sgn * 0.12, 1, 0.25] : [sgn * 0.12, 1, 0.3];
    f.legTo(side, [sgn * ANKLE_X, s.heels ? 9 : 7, az], { foot: s.heels ? [sgn * 0.12, 0.75, 0.65] : flat(sgn), pole });
  }
  // Arms on the floor by the sides, palms down, reaching toward the feet.
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${side}`);
    const dy = sh[1] - 4.5;
    const dx = 7;
    const w: V3 = [sh[0] + sgn * dx, 4.5, sh[2] + Math.sqrt(57.5 ** 2 - dy * dy - dx * dx)];
    f.armTo(side, w, { pole: [sgn, -0.6, 0], hand: [0, -0.15, 1] });
  }
  f.palm('both', 'down');
  return f;
}

/** Hip extension (degrees, + = hips pushed above the shoulder–knee line). */
function hipLine(f: Figure): number {
  const t = norm3(sub3(f.j('hipR'), f.j('shoulderR')));
  const k = norm3(sub3(f.j('kneeR'), f.j('hipR')));
  const up = f.frame('pelvis').z;
  const a = (Math.acos(Math.max(-1, Math.min(1, dot3(t, k)))) * 180) / Math.PI;
  // Knee below the torso line (seen in the body's front direction) means hips not yet straight.
  return dot3(sub3(k, t), up) < 0 ? a : -a;
}

export function solve(s: Setup): Figure {
  let lo = -120;
  let hi = -10;
  const target = s.hips === 'flat' ? 13 : typeof s.hips === 'number' ? s.hips : NaN;
  const neckY = typeof s.hips === 'object' ? s.hips.neck : NaN;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const f = place(s, m);
    const tooLow = !Number.isNaN(neckY)
      ? f.j('neck')[1] > neckY
      : Number.isNaN(target)
        ? hipLine(f) < (s.above ?? 0)
        : f.j('pelvis')[1] < target;
    if (tooLow) hi = m;
    else lo = m;
  }
  return place(s, (lo + hi) / 2);
}

const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, marks });

/** Dashed shoulder–knee line: the hips should sit on it. */
const LINE: Mark[] = [{ type: 'line', from: 'shoulderR', to: { joint: 'kneeR', dy: 4 }, dashed: true }];

const startF = solve({ hips: 'flat', spine: [-2, 0, 0], head: 0 });
const endF = solve({ hips: 'line' });
const start = pose(startF, 'side', 'Lying on the back, knees bent, feet flat hip-width apart, arms on the floor by the sides.');
const end = pose(endF, 'side', 'Top: shoulders, hips and knees in a straight line; shoulders and feet on the floor, knees about 90°.');

// Over-arching: hips pushed above the line by arching the lower back, ribs flared.
const archWrong = pose(solve({ hips: endF.j('pelvis')[1] + 9, spine: [-18, -14, 0] }), 'side', 'Top: hips pushed above the shoulder–knee line, lower back arched, ribs flared.', LINE);
const archRight = pose(endF, 'side', 'Top: straight line from shoulders to knees, ribs down.', LINE);

// Knees caving, seen from the feet.
const caveWrong = pose(solve({ hips: endF.j('pelvis')[1], knees: 'in' }), 'front', 'Top, seen from the feet: knees fallen inward toward each other.', [
  { type: 'arrow', from: { joint: 'kneeR', dx: -20 }, to: { joint: 'kneeR', dx: -6 } },
  { type: 'arrow', from: { joint: 'kneeL', dx: 20 }, to: { joint: 'kneeL', dx: 6 } },
]);
const caveRight = pose(endF, 'front', 'Top, seen from the feet: knees in line with the feet, hip-width apart.');

// ---- variations (each a looping rep: hips on the floor -> top)
const varCloseStart = pose(solve({ hips: 'flat', spine: [-2, 0, 0], ankleZ: 38 }), 'side', 'Feet closer to the glutes, bottom: heels near the hips, knees deeply bent.');
const varClose = pose(solve({ hips: 'line', ankleZ: 38 }), 'side', 'Feet closer to the glutes, top: knees bent more than 90°, shins tilted back.');
const varFarStart = pose(solve({ hips: 'flat', spine: [-2, 0, 0], ankleZ: 74 }), 'side', 'Feet farther from the glutes, bottom: knees only partly bent.');
const varFar = pose(solve({ hips: 'line', ankleZ: 74 }), 'side', 'Feet farther from the glutes, top: knees bent less (about 125°), shins angled forward.');
const varSingleStart = pose(solve({ hips: 'flat', spine: [-2, 0, 0], liftL: { flex: 45, knee: 0, abd: 2 } }), 'side', 'Single leg, bottom: hips on the floor, left leg held straight and raised, right foot flat.');
const varSingle = pose(solve({ hips: 'line', liftL: { flex: 0, knee: 0, abd: 2 } }), 'side', 'Single leg, top: left leg straight in line with the right thigh, right foot alone on the floor, hips level.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'overarching-wrong': archWrong,
  'overarching-right': archRight,
  'knees-caving-wrong': caveWrong,
  'knees-caving-right': caveRight,
  'var-feet-closer-start': varCloseStart,
  'var-feet-closer-end': varClose,
  'var-feet-farther-start': varFarStart,
  'var-feet-farther-end': varFar,
  'var-single-leg-start': varSingleStart,
  'var-single-leg-end': varSingle,
});
