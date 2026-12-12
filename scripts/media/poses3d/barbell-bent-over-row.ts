import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, madd3, mul3, add3, type Figure, type V3 } from '../fk3d';

/*
 * Barbell bent-over row. Feet hip-width (ankles 13 cm from the middle), hip hinge with the torso about 40° above the
 * floor, knees soft, flat back, neck in line. Overhand grip just outside the legs (wrists 25 cm from the middle).
 * Start: arms hanging straight, bar under the shoulders over the middle of the foot. End: bar pulled to the
 * upper stomach / lower ribs, elbows driven back, shoulder blades squeezed, torso angle unchanged.
 */
type Three = [number, number, number];

export interface Hinge {
  /** Whole-body forward tilt (0 = upright, 90 = torso level with the floor, before spine flexion). */
  pitch: number;
  spine?: Three;
  head?: number;
  /** Hip-to-ankle distance (knee bend): 87 = straight, ~85 = soft knees, ~80 = clearly bent. */
  reach: number;
  /** Where the shoulders should be over the foot (z; ankles at 0, mid-foot about 5). */
  shZ: number;
  stance?: number;
  toeOut?: number;
  elevate?: number;
  protract?: number;
}

/** Hinged figure with the feet flat on the floor, the shoulders placed fore-aft at `shZ`. */
export function hinge(s: Hinge): Figure {
  const stance = s.stance ?? 13;
  const make = (p: V3) =>
    figure({ pelvis: p, pitch: s.pitch })
      .spine({ flex: s.spine ?? [0, 0, 0] })
      .head({ flex: s.head ?? 0 })
      .shoulder('both', { elevate: s.elevate ?? 0, protract: s.protract ?? 0 });
  const probe = make([0, 0, 0]);
  const shMid = mul3(add3(probe.j('shoulderR'), probe.j('shoulderL')), 0.5);
  const pz = s.shZ - shMid[2];
  const lat = stance - 9;
  const py = 7 + Math.sqrt(s.reach * s.reach - pz * pz - lat * lat);
  const f = make([0, py, pz]);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.legTo(side, [sgn * stance, 7, 0], { foot: 'flat', toeOut: s.toeOut ?? 8, pole: [sgn * 0.2, 0, 1] });
  }
  return f;
}

/** Arms hanging straight down under the shoulders (a 58.6 cm reach keeps a hint of elbow bend). */
export function hangArms(f: Figure, gripX: number, o: { reach?: number; dz?: number; pole?: V3 } = {}): Figure {
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    const sh = f.j(`shoulder${side}`);
    const dx = sgn * gripX - sh[0];
    const dz = o.dz ?? 0;
    const reach = o.reach ?? 58.6;
    const dy = Math.sqrt(Math.max(1, reach * reach - dx * dx - dz * dz));
    const pole = o.pole ?? [-0.6, 0, -1];
    f.armTo(side, [sgn * gripX, sh[1] - dy, sh[2] + dz], { pole: [-sgn * pole[0], pole[1], pole[2]] });
  }
  return f;
}

/** Bar pulled to the trunk: `down` cm from the neck along the trunk, `out` cm in front of it; elbows up and back. */
export function rowArms(f: Figure, gripX: number, down: number, out: number, pole: V3 = [-0.45, 1, -0.6]): Figure {
  const c = f.frame('chest');
  const p = madd3(madd3(c.o, c.y, -down), c.z, out);
  for (const side of ['R', 'L'] as const) {
    const sgn = side === 'R' ? -1 : 1;
    f.armTo(side, [sgn * gripX, p[1], p[2]], { pole: [-sgn * pole[0], pole[1], pole[2]] });
  }
  return f;
}

const GRIP = 25;
const BAR: Prop = { type: 'barbell', at: { mid: ['wristR', 'handR', 'wristL', 'handL'] }, plates: 'large' };
/** Hands point down at the bar: overhand palms face back toward the legs, underhand palms face forward. */
const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[], palm: 'back' | 'forward' = 'back'): Pose =>
  f.palm('both', palm).pose(view, { note, props: [BAR], marks });

/** Torso angle above the floor (pelvis to neck), as an arc in the side view. */
export function torsoArc(f: Figure): Mark[] {
  const p = f.j('pelvis');
  const n = f.j('neck');
  const deg = (Math.atan2(n[1] - p[1], n[2] - p[2]) * 180) / Math.PI;
  return [{ type: 'angle', at: 'pelvis', a: 'neck', b: { joint: 'pelvis', dz: 30 }, label: `${Math.round(deg / 5) * 5}°` }];
}

const SET: Hinge = { pitch: 52, spine: [-2, 0, 0], head: -8, reach: 84.5, shZ: 6, protract: 4 };
const PULL: Hinge = { ...SET, protract: -14 };
const startF = hangArms(hinge(SET), GRIP);
const endF = rowArms(hinge(PULL), GRIP, 30, 16);

const start = pose(startF, 'side', 'Start: hinged with a flat back, torso about 40° above the floor, knees soft, bar hanging under the shoulders.');
const end = pose(endF, 'side', 'End: bar pulled to the upper stomach, elbows driven back, shoulder blades squeezed, torso angle unchanged.');

// Rounded lower back, head down, bar drifting forward of the feet.
const roundWrong = pose(hangArms(hinge({ pitch: 40, spine: [24, 18, 12], head: 18, reach: 85.5, shZ: 17, protract: 10 }), GRIP), 'side', 'Bent over with the lower back rounded, head down, bar hanging forward of the feet.');
const roundRight = pose(startF, 'side', 'Flat back, hinged at the hips (torso about 40° above the floor), bar under the shoulders.');

// Standing up to heave the bar: bar at the stomach with the torso swung up near vertical.
const heaveF = rowArms(hinge({ pitch: 14, spine: [-6, -4, 0], head: -2, reach: 86.4, shZ: -2, protract: -14 }), GRIP, 34, 15, [-0.4, 0.2, -1]);
const heaveWrong = pose(heaveF, 'side', 'Bar at the stomach, torso swung up almost to vertical.');
const heaveRight = pose(endF, 'side', 'Bar at the stomach, torso still at the same angle as at the start.');

// ---- variations: full reps with the same bar and stance.
const UNDER = 20;
const varUnderStart = pose(hangArms(hinge(SET), UNDER), 'three-quarter', 'Underhand grip, start: palms facing forward, hands about shoulder-width, arms hanging.', undefined, 'forward');
const varUnderEnd = pose(
  rowArms(hinge(PULL), UNDER, 32, 15, [-0.2, 1, -0.8]),
  'three-quarter',
  'Underhand grip, end: palms facing forward, elbows close to the body, bar at the lower stomach.',
  undefined,
  'forward',
);
const FLAT: Hinge = { pitch: 77, spine: [-2, 0, 0], head: -12, reach: 81, shZ: 7, protract: 4 };
const flatStartF = hangArms(hinge(FLAT), GRIP);
const flatEndF = rowArms(hinge({ ...FLAT, protract: -14 }), GRIP, 30, 16);
const varFlatStart = pose(flatStartF, 'side', 'Torso near parallel, start: torso about 10-15° above the floor, knees bent a little more, bar under the shoulders.', torsoArc(flatStartF));
const varFlatEnd = pose(flatEndF, 'side', 'Torso near parallel, end: bar pulled to the lower chest, torso still about 10-15° above the floor.', torsoArc(flatEndF));
const T45: Hinge = { pitch: 46, spine: [-2, 0, 0], head: -6, reach: 85.5, shZ: 5, protract: 4 };
const t45StartF = hangArms(hinge(T45), GRIP);
const t45EndF = rowArms(hinge({ ...T45, protract: -14 }), GRIP, 31, 16);
const var45Start = pose(t45StartF, 'side', 'Torso at about 45°, start: more upright, knees soft, bar hanging under the shoulders.', torsoArc(t45StartF));
const var45End = pose(t45EndF, 'side', 'Torso at about 45°, end: bar pulled to the upper stomach, torso angle unchanged.', torsoArc(t45EndF));

export default (): Record<string, Pose> => ({
  start,
  end,
  'rounded-back-wrong': roundWrong,
  'rounded-back-right': roundRight,
  'standing-up-wrong': heaveWrong,
  'standing-up-right': heaveRight,
  'var-underhand-start': varUnderStart,
  'var-underhand-end': varUnderEnd,
  'var-torso-flat-start': varFlatStart,
  'var-torso-flat-end': varFlatEnd,
  'var-torso-45-start': var45Start,
  'var-torso-45-end': var45End,
});
