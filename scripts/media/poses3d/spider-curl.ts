import type { Pose, Prop } from '../../../src/schema/pose';
import { add3, cross3, figure, madd3, norm3, reject3, sub3, type Figure, type V3 } from '../fk3d';

/*
 * Spider curl: lying face down on a bench inclined about 45°, chest on the upper end of the pad, on the balls of the
 * feet behind. The upper arms hang straight down in front of the pad and stay there; only the forearms move.
 * Start: arms straight, palms forward. End: dumbbells curled up toward the shoulders.
 */
const sides = ['R', 'L'] as const;
const PITCH = 47;
const PELVIS: V3 = [0, 88, 0];

interface Opt {
  elbow: number;
  pitch?: number;
  spine?: [number, number, number];
  head?: number;
  /** Upper arm swung forward of vertical (degrees, world). */
  swing?: number;
  grip?: 'supinated' | 'neutral';
}
const DEG = Math.PI / 180;
function lying(o: Opt): Figure {
  const f = figure({ pelvis: PELVIS, pitch: o.pitch ?? PITCH })
    .spine({ flex: o.spine ?? [0, 0, 0] })
    .head({ flex: o.head ?? 8 })
    .shoulder('both', { protract: 4 });
  const a = (o.swing ?? 0) * DEG;
  const e = a + o.elbow * DEG;
  for (const s of sides) {
    const sg = s === 'R' ? -1 : 1;
    f.legTo(s, [sg * 13, 11, -36], { foot: [sg * 0.1, -0.45, 0.9], pole: [sg * 0.1, 0, 1] });
    // Upper arm hanging (or swung forward), forearm curling forward and up in the same plane.
    const sh = f.j(`shoulder${s}`);
    const el = add3(sh, [sg * 1, -UPPER * Math.cos(a), UPPER * Math.sin(a)]);
    const fore: V3 = [0, -Math.cos(e), Math.sin(e)];
    const w = madd3(el, fore, FORE);
    f.armTo(s, w, { pole: o.elbow < 8 ? [0, 0, -1] : sub3(el, madd3(sh, sub3(w, sh), 0.5)), hand: fore });
  }
  return f.palm('both', o.grip ?? 'supinated');
}
const REF = figure({ pelvis: [0, 93, 0] });
const len = (p: V3, q: V3) => Math.hypot(...sub3(p, q));
const UPPER = len(REF.j('shoulderR'), REF.j('elbowR')) - 0.05;
const FORE = len(REF.j('elbowR'), REF.j('wristR')) - 0.05;

// Bench fixed once from the start pose; its top end stops below the shoulders so the arms hang free in front of it.
const base = lying({ elbow: 4 });
const BENCH: Prop[] = (() => {
  const pel = base.j('pelvis');
  const neck = base.j('neck');
  const axis = norm3(sub3(neck, pel));
  const front = norm3(reject3(base.frame('pelvis').z, axis));
  const top = madd3(madd3(neck, axis, -15), front, 16);
  const bottom = madd3(madd3(pel, axis, -12), front, 16);
  const post = madd3(madd3(top, axis, -26), front, 4);
  return [
    { type: 'pad', from: bottom, to: top, thickness: 8, width: 28 },
    { type: 'frame', from: madd3(madd3(bottom, axis, 6), front, 4), to: [0, 2, bottom[2] + 8], width: 4 },
    { type: 'frame', from: post, to: [0, 2, post[2] + 4], width: 4 },
    { type: 'frame', from: [0, 2, bottom[2] - 6], to: [0, 2, post[2] + 18], width: 5 },
  ];
})();

function dumbbells(f: Figure, grip: 'supinated' | 'neutral'): Prop[] {
  return sides.map((s) => {
    const fore = norm3(sub3(f.j(`hand${s}`), f.j(`elbow${s}`)));
    const axis = grip === 'supinated' ? norm3(reject3([1, 0, 0], fore)) : norm3(cross3([1, 0, 0], fore));
    return { type: 'dumbbell', at: { mid: [`wrist${s}`, `hand${s}`] }, axis } as Prop;
  });
}
const pose = (f: Figure, view: Pose['view'], note: string, grip: 'supinated' | 'neutral' = 'supinated'): Pose => f.pose(view, { note, props: [...BENCH, ...dumbbells(f, grip)] });

const startF = lying({ elbow: 5 });
const endF = lying({ elbow: 130 });
const start = pose(startF, 'side', 'Bottom: chest on the incline bench, arms hanging straight down, palms forward.');
const end = pose(endF, 'side', 'Top: dumbbells curled up, upper arms still hanging straight down.');

const swingWrong = pose(lying({ elbow: 105, swing: 48 }), 'side', 'Top: elbows swung forward and up, upper arms no longer hanging down.');
const swingRight = pose(endF, 'side', 'Top: upper arms hang straight down, only the forearms moved.');

const liftWrong = pose(lying({ elbow: 125, pitch: 43, spine: [-10, -13, -8], head: -14 }), 'side', 'Chest thrown up off the pad, lower back arched, head back.');
const liftRight = pose(endF, 'side', 'Chest stays on the pad through the whole rep.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'elbows-swinging-forward-wrong': swingWrong,
  'elbows-swinging-forward-right': swingRight,
  'chest-off-the-pad-wrong': liftWrong,
  'chest-off-the-pad-right': liftRight,
  'var-neutral-start': pose(lying({ elbow: 5, grip: 'neutral' }), 'three-quarter', 'Neutral grip, bottom: arms hanging, palms facing each other.', 'neutral'),
  'var-neutral-end': pose(lying({ elbow: 130, grip: 'neutral' }), 'three-quarter', 'Neutral grip, top: thumbs up, upper arms still hanging.', 'neutral'),
});
