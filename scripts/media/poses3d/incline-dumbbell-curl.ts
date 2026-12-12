import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Incline dumbbell curl. Adjustable bench, backrest at about 55° (torso leaning back 35° from vertical), seat top at
 * y = 46, feet flat. Back and shoulders on the pad; upper arms hang straight down beside the backrest (behind the
 * torso line) and stay there, only the forearms move. Palms forward: handles side to side.
 */
const SEAT_Y = 46;
const sides = ['R', 'L'] as const;

/** Bench for a given backrest lean (degrees back from vertical). Seat and frame fixed; backrest pivots at the seat's back. */
function bench(lean: number): Prop[] {
  const a = (lean * Math.PI) / 180;
  const pivot: V3 = [0, SEAT_Y - 1, -16];
  const dir: V3 = [0, Math.cos(a), -Math.sin(a)];
  const back = madd3(pivot, dir, 4);
  const top = madd3(pivot, dir, 80);
  const mid = madd3(pivot, dir, 40);
  return [
    { type: 'pad', from: [0, SEAT_Y - 4, -14], to: [0, SEAT_Y - 4, 24], thickness: 8, width: 30 },
    { type: 'pad', from: back, to: top, thickness: 8, width: 26 },
    { type: 'frame', from: [0, SEAT_Y - 8, 14], to: [0, 0, 14], width: 3 },
    { type: 'frame', from: [0, SEAT_Y - 8, -12], to: [0, 0, -12], width: 3 },
    { type: 'frame', from: madd3(mid, [0, -Math.sin(a), -Math.cos(a)], 4), to: [0, 0, mid[2] - 4], width: 3 },
    { type: 'frame', from: [0, 0, -60], to: [0, 0, 30], width: 4 },
  ];
}

interface Opt {
  lean?: number;
  flex?: [number, number, number];
  protract?: number;
  /** Upper arm: degrees behind the torso (extension) or, negative, in front of it. */
  ext?: number;
  elbow: number;
  head?: number;
}
/** Lifter on the backrest: pelvis on the seat, torso along the pad (its back 6 cm from the pad's centre line + half its thickness). */
function lifter(o: Opt): Figure {
  const lean = o.lean ?? 35;
  const a = (lean * Math.PI) / 180;
  // Pelvis just in front of the backrest's pivot.
  const pelvis: V3 = [0, SEAT_Y + 8, -16 + 11 * Math.cos(a) + 8 * Math.sin(a) * 0];
  const f = figure({ pelvis, pitch: -lean })
    .spine({ flex: o.flex ?? [0, -3.4, 5.9] })
    .head({ flex: o.head ?? 14 })
    .shoulder('both', { protract: o.protract ?? -4 });
  const ext = o.ext ?? lean;
  f.arm('both', ext >= 0 ? { elev: ext, plane: -90, elbow: o.elbow } : { elev: -ext, plane: 90, elbow: o.elbow });
  for (const s of sides) {
    const sg = s === 'R' ? -1 : 1;
    f.legTo(s, [sg * 16, 7, pelvis[2] + 44], { foot: 'flat', toeOut: 10 });
  }
  f.palm('both', 'supinated');
  return f;
}

function dumbbells(f: Figure): Prop[] {
  return sides.map((s) => {
    const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
    return { type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis: norm3(reject3([1, 0, 0], fore)) } as Prop;
  });
}
const pose = (f: Figure, lean: number, note: string): Pose => f.pose('side', { note, props: [...bench(lean), ...dumbbells(f)] });

const startF = lifter({ elbow: 4 });
const endF = lifter({ elbow: 132 });
const start = pose(startF, 35, 'Bottom: back on a 55° bench, arms hanging straight down beside the backrest, palms forward.');
const end = pose(endF, 35, 'Top: dumbbells curled up, upper arms still hanging straight down.');

// Shoulders off the bench: upper back peeled off the pad, shoulders rolled forward, elbows swung forward.
const offWrong = pose(lifter({ flex: [6, 16, 18], protract: 14, ext: -25, elbow: 128, head: 4 }), 35, 'Shoulders lifted off the pad and rolled forward, elbows swung forward in front of the torso.');
const offRight = pose(endF, 35, 'Back and shoulders on the pad, upper arms hanging straight down, only the forearms moved.');

// Bench too low: about 25° incline; arms hang far behind the torso line (front of the shoulder deeply stretched).
const lowWrong = pose(lifter({ lean: 65, ext: 58, elbow: 20, head: 30 }), 65, 'Bench nearly flat (about 25°): arms hanging far behind the body, front of the shoulders deeply stretched.');
const lowRight = pose(startF, 35, 'Bench at about 55°: arms hanging comfortably below the shoulders.');
void add3;

export default (): Record<string, Pose> => ({
  start,
  end,
  'shoulders-off-bench-wrong': offWrong,
  'shoulders-off-bench-right': offRight,
  'bench-too-low-wrong': lowWrong,
  'bench-too-low-right': lowRight,
  // The exercise shows dumbbell-curl/start for this variation; the pose plan still lists it, so the same figure is kept here.
});
