import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, figure, madd3, mul3, norm3, type Figure, type V3 } from '../fk3d';

/*
 * 45° back extension (hyperextension bench). Legs straight along a 45° line, feet on the footplate with the heels
 * under the ankle roller, the front of the thighs on the hip pad just below the hip crease. Face down, head
 * forward (+z). Arms crossed on the chest. The legs and the pad never move: the body turns about the hips.
 * Start: bottom, hinged over the pad about 90° at the hips, back neutral. End: one straight line from head to heels.
 */
const ANKLE_R: V3 = [-10, 32, -55];
const LEG_PITCH = 45; // the legs' line, tipped 45° forward from vertical

interface Body {
  /** Trunk tilt (45 = in line with the legs, 135 = hinged about 90° at the hips). */
  trunk: number;
  spine?: [number, number, number];
  head?: number;
}
function body(b: Body): Figure {
  const hipFlex = b.trunk - LEG_PITCH;
  const f = figure({ pelvis: [0, 90, 0], pitch: b.trunk })
    .spine({ flex: b.spine ?? [0, 0, 0] })
    .head({ flex: b.head ?? 4 })
    .shoulder('both', { protract: 4 })
    .leg('both', { flex: hipFlex, abd: 1.5, knee: 0, ankle: -6, toeOut: 4 });
  f.at('ankleR', ANKLE_R);
  // Arms crossed on the chest: each wrist on the opposite side of the chest, elbows down along the trunk.
  const c = f.frame('chest');
  for (const s of ['R', 'L'] as const) {
    const sgn = s === 'R' ? -1 : 1;
    const w = madd3(madd3(madd3(c.o, c.y, -9), c.z, 13), c.x, -sgn * 9);
    f.armTo(s, w, { pole: add3(add3(mul3(c.y, -1), mul3(c.z, 0.6)), mul3(c.x, sgn * 0.6)), hand: add3(c.x, mul3(c.y, 0.3)).map((v) => -sgn * v) as V3 });
  }
  // Hands flat on the chest: palms facing it.
  return f.palm('both', mul3(c.z, -1));
}

// Bench from the top pose (legs are the same in every pose).
const ref = body({ trunk: LEG_PITCH });
const HIP = mul3(add3(ref.j('hipR'), ref.j('hipL')), 0.5);
const ANK = mul3(add3(ref.j('ankleR'), ref.j('ankleL')), 0.5);
const LEG = norm3(add3(HIP, mul3(ANK, -1))); // ankle → hip
const FRONT = ref.frame('pelvis').z; // front of the legs (down and forward)
const along = (s: number, out: number): V3 => madd3(madd3(HIP, LEG, -s), FRONT, out);
const atAnkle = (up: number, out: number): V3 => madd3(madd3(ANK, LEG, up), FRONT, out);
const floor = (p: V3): V3 => [p[0], 0, p[2]];
const BENCH: Prop[] = [
  // Hip pad below the hip crease, on its post.
  { type: 'pad', from: along(5, 12.5), to: along(30, 12.5), thickness: 9, width: 34 },
  { type: 'frame', from: along(18, 17), to: floor(along(18, 17)), width: 5 },
  // Ankle roller behind the heels, footplate under the soles.
  { type: 'roller', at: atAnkle(9, -9.5), length: 34 },
  { type: 'pad', from: atAnkle(-10, -3), to: atAnkle(-10, 22), thickness: 4, width: 32 },
  { type: 'frame', from: atAnkle(-12, 12), to: floor(atAnkle(-12, 12)), width: 5 },
  { type: 'frame', from: floor(atAnkle(-12, 12)), to: floor(along(18, 17)), width: 5 },
];
const pose = (f: Figure, view: Pose['view'], note: string): Pose => f.pose(view, { note, props: BENCH });

const startF = body({ trunk: 133, spine: [0, 0, 0], head: 6 });
const endF = body({ trunk: LEG_PITCH, head: 4 });
// Mid keyframes (here and in the spine curl): the animation turns each bone along its own shortest arc, so over the
// ~90° hip swing the crossed forearms would drift about 7 cm off the chest and back; a halfway keyframe keeps that
// under 2 cm, so the arms ride along with the torso.
const midF = body({ trunk: 89, head: 5 });

const start = pose(startF, 'side', 'Bottom: hinged over the pad at the hips, back neutral, arms crossed on the chest.');
const end = pose(endF, 'side', 'Top: one straight line from head to heels.');
const mid = pose(midF, 'side', 'Halfway up: torso about level, back neutral, arms crossed on the chest.');

const overWrong = pose(body({ trunk: 38, spine: [-12, -10, -4], head: -8 }), 'side', 'Top: torso raised above the line of the legs, lower back arched.');
const overRight = pose(endF, 'side', 'Top: body in one straight line from head to heels.');

const neckWrong = pose(body({ trunk: LEG_PITCH, head: -42 }), 'side', 'Top: head tipped back to look forward.');
const neckRight = pose(body({ trunk: LEG_PITCH, head: 10 }), 'side', 'Top: head in line with the spine, eyes toward the floor.');

// Spine curl: from the top, the back rounds slowly down to the bottom and uncurls on the way up. The start is the top
// so that the end keyframe (the card's still) shows the curl.
const varCurlStart = pose(body({ trunk: LEG_PITCH, head: 4 }), 'side', 'Spine curl, top: one straight line from head to heels.');
const varCurlMid = pose(body({ trunk: 79, spine: [7, 9, 6], head: 11 }), 'side', 'Spine curl, halfway: the back starting to round from the top down, chin coming toward the chest.');
const varCurlEnd = pose(body({ trunk: 112, spine: [14, 18, 12], head: 18 }), 'side', 'Spine curl, bottom: the whole back rounded forward, chin toward the chest, hips bent as in the usual bottom.');

export default (): Record<string, Pose> => ({
  start,
  mid,
  end,
  'overextending-wrong': overWrong,
  'overextending-right': overRight,
  'neck-cranked-wrong': neckWrong,
  'neck-cranked-right': neckRight,
  'var-spine-curl-start': varCurlStart,
  'var-spine-curl-mid': varCurlMid,
  'var-spine-curl-end': varCurlEnd,
});
