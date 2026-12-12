import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, sub3, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Barbell hip thrust. Lifter lying face up (head toward −z), upper back across a flat bench that stands sideways
 * (long axis along x, pad top y = 42, front edge at z = −38). The back pivots on the bench edge just below the
 * shoulder blades; every pose is placed so that point (13 cm behind the spine, 30% of the way from mid back to the
 * base of the neck) lies on the edge. Feet flat, hip-width; at the top the shins are vertical, the hips in line with
 * the torso and knees, chin tucked. The barbell sits in the hip crease, hands just outside the hips.
 */
const EDGE_Y = 42;
const EDGE_Z = -38;
const PAD_Z = EDGE_Z - 15;
const BENCH: Prop[] = [
  { type: 'pad', from: [-62, 38, PAD_Z], to: [62, 38, PAD_Z], thickness: 8, width: 30 },
  { type: 'frame', from: [-48, 34, PAD_Z], to: [-48, 0, PAD_Z], width: 4 },
  { type: 'frame', from: [48, 34, PAD_Z], to: [48, 0, PAD_Z], width: 4 },
  { type: 'frame', from: [-48, 12, PAD_Z], to: [48, 12, PAD_Z], width: 3 },
];
const ANKLE_X = 12;
const ANKLE_Z = 43; // shins vertical at the top
const GRIP = 25;

interface Setup {
  /** Target pelvis (hip-joint centre) height; the torso angle is solved for it. */
  pelvisY: number;
  spine?: [number, number, number];
  head?: number;
  ankleZ?: number;
  /** Left leg lifted (single-leg variation): hip and knee angles in the pelvis frame. */
  liftL?: LegSpec;
  /** No barbell: arms resting along the bench top. */
  noBar?: boolean;
}

/** Foot flat on the floor, toes forward (+z) and turned out `out` degrees (sgn −1 = right foot). */
const flat = (sgn: number, out = 10): V3 => {
  const h = Math.sqrt(19.5 * 19.5 - 16);
  const a = (out * Math.PI) / 180;
  return [sgn * Math.sin(a) * h, -4, Math.cos(a) * h];
};
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function place(s: Setup, pitch: number): Figure {
  const f = figure({ pelvis: [0, 40, 0], pitch })
    .spine({ flex: s.spine ?? [0, 0, 0] })
    .head({ flex: s.head ?? 30 });
  const c = f.frame('chest');
  const p = madd3(lerp(f.j('thorax'), f.j('neck'), 0.3), c.z, -13);
  const pel = f.j('pelvis');
  f.at('pelvis', [pel[0], pel[1] + EDGE_Y - p[1], pel[2] + EDGE_Z - p[2]]);
  return f;
}

/** Torso angle (whole-body pitch) that puts the hips at the wanted height. */
function solve(s: Setup): Figure {
  let lo = -115;
  let hi = -35;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (place(s, m).j('pelvis')[1] < s.pelvisY) hi = m;
    else lo = m;
  }
  const f = place(s, (lo + hi) / 2);
  const az = s.ankleZ ?? ANKLE_Z;
  f.legTo('R', [-ANKLE_X, 7, az], { foot: flat(-1), pole: [-0.15, 1, 0.3] });
  if (s.liftL) f.leg('L', s.liftL);
  else f.legTo('L', [ANKLE_X, 7, az], { foot: flat(1), pole: [0.15, 1, 0.3] });
  if (s.noBar) {
    // Arms out along the bench top, elbows softly bent.
    for (const side of ['R', 'L'] as const) {
      const sgn = side === 'R' ? -1 : 1;
      f.armTo(side, [sgn * 56, EDGE_Y + 5, PAD_Z + 4], { pole: [0, -0.3, -1], hand: [sgn, 0, -0.2] });
    }
    f.palm('both', 'down');
  } else {
    const b = barOf(f);
    const pf = f.frame('pelvis');
    for (const side of ['R', 'L'] as const) {
      const sgn = side === 'R' ? -1 : 1;
      // Wrist just over the bar on the head side, palm wrapped over it toward the feet.
      let w = add3(madd3(madd3(b, pf.y, 5), pf.z, 2.5), [sgn * GRIP - b[0], 0, 0]);
      const sh = f.j(`shoulder${side}`);
      const d = Math.hypot(w[0] - sh[0], w[1] - sh[1], w[2] - sh[2]);
      if (d > 57.5) {
        // Out of reach: slide the wrist toward the shoulder (the hand grips the bar on its head side).
        if (process.env.POSE_DEBUG) console.warn(`hip thrust ${s.pelvisY}: ${side} wrist ${d.toFixed(1)} cm from the shoulder`);
        w = madd3(sh, [(w[0] - sh[0]) / d, (w[1] - sh[1]) / d, (w[2] - sh[2]) / d], 57.5);
      }
      f.armTo(side, w, { pole: [sgn, -0.4, 0], hand: add3(pf.y, pf.z) .map((v) => -v) as V3 });
      // Overhand, the hand wrapped over the bar: the palm faces the bar.
      f.palm(side, sub3([sgn * GRIP, b[1], b[2]], w));
    }
  }
  return f;
}

/** Bar centre: in the hip crease, 15 cm in front of the hip joints. */
function barOf(f: Figure): V3 {
  const pf = f.frame('pelvis');
  return madd3(madd3(pf.o, pf.z, 15), pf.y, -3);
}

const pose = (f: Figure, note: string, o: { bar?: boolean; marks?: Mark[] } = {}): Pose =>
  f.pose('side', {
    note,
    props: [...BENCH, ...(o.bar === false ? [] : [{ type: 'barbell', at: barOf(f), plates: 'large' } as Prop])],
    marks: o.marks,
  });

const TOP: Setup = { pelvisY: 55, spine: [0, 0, 0], head: 32 };
const startF = solve({ pelvisY: 31, spine: [4, 2, 0], head: 22 });
const endF = solve(TOP);
const start = pose(startF, 'Bottom: upper back on the bench edge, hips just above the floor, chin tucked.');
const end = pose(endF, 'Top: hips in line with the torso and knees, shins vertical, ribs down, chin tucked.');

// Over-arching: hips pushed past straight by arching the lower back, ribs flared, head drifting back.
const archF = solve({ pelvisY: 63, spine: [-22, -16, -4], head: 10 });
const archWrong = pose(archF, 'Top: ribs flared, lower back arched, hips pushed above the line from shoulders to knees.');
const archRight = pose(endF, 'Top: ribs down, chin tucked, hips straight in line with the torso.');

// Neck cranked: head thrown back over the bench, looking behind.
const neckWrong = pose(solve({ ...TOP, head: -45 }), 'Top: head tipped back over the bench, looking behind.');
const neckRight = pose(endF, 'Top: chin tucked, eyes forward toward the knees.');

// ---- variations (each a looping rep: bottom -> top)
const BOTTOM: Setup = { pelvisY: 31, spine: [4, 2, 0], head: 22 };
const varCloseStart = pose(solve({ ...BOTTOM, ankleZ: 33 }), 'Feet closer to the bench, bottom: heels near the hips, knees deeply bent.');
const varClose = pose(solve({ ...TOP, ankleZ: 33 }), 'Feet closer, top: knees bent more than 90°, shins tilted back toward the bench.');
const varFarStart = pose(solve({ ...BOTTOM, ankleZ: 56 }), 'Feet farther from the bench, bottom: knees only partly bent.');
const varFar = pose(solve({ ...TOP, ankleZ: 56 }), 'Feet farther from the bench, top: knees bent only about 115°, shins angled forward.');
const varSingleStart = pose(
  solve({ ...BOTTOM, liftL: { flex: 110, knee: 95, abd: 2 }, noBar: true }),
  'Single leg, bottom: hips lowered toward the floor on the right foot, left knee pulled up, no bar.',
  { bar: false },
);
const varSingle = pose(
  solve({ ...TOP, liftL: { flex: 85, knee: 90, abd: 2 }, noBar: true }),
  'Single leg, top: upper back on the bench, right foot on the floor, left knee pulled up, hips level, no bar.',
  { bar: false },
);

export default (): Record<string, Pose> => ({
  start,
  end,
  'overarching-wrong': archWrong,
  'overarching-right': archRight,
  'neck-cranked-wrong': neckWrong,
  'neck-cranked-right': neckRight,
  'var-feet-closer-start': varCloseStart,
  'var-feet-closer-end': varClose,
  'var-feet-farther-start': varFarStart,
  'var-feet-farther-end': varFar,
  'var-single-leg-start': varSingleStart,
  'var-single-leg-end': varSingle,
});
