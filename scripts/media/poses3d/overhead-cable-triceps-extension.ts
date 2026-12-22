import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type V3 } from '../fk3d';

/*
 * Overhead cable triceps extension with a rope, pulley at about knee height behind the lifter. Facing away from the
 * column in a staggered stance (left foot forward), torso leaning forward ~20° from the hips, abs braced, ribs down.
 * Elbows point forward/up close to the head, about shoulder-width apart. Start (stretch): elbows bent ~125°, rope
 * behind the head. End: arms straight overhead in line with the torso.
 */
const sides = ['R', 'L'] as const;

function tower(pulley: V3, dir: 1 | -1): Prop[] {
  const back = pulley[2] + dir * 12;
  return [
    { type: 'stack', at: [pulley[0], 0, back], h: 60 },
    { type: 'frame', from: [pulley[0] - 18, 0, back], to: [pulley[0] - 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] + 18, 0, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0] - 18, 215, back], to: [pulley[0] + 18, 215, back], width: 5 },
    { type: 'frame', from: [pulley[0], pulley[1], back], to: pulley, width: 3 },
  ];
}
const PULLEY: V3 = [0, 50, -66];
const MACHINE = tower(PULLEY, -1);
const ROPE: Prop[] = sides.map((s) => ({ type: 'cable', from: { mid: [`wrist${s}`, `hand${s}`] }, to: PULLEY, handle: 'rope' }) as Prop);

interface Opt {
  elev?: number;
  plane?: number;
  elbow: number;
  pitch?: number;
  flex?: [number, number, number];
  pelvis?: V3;
  head?: number;
  rot?: number;
}
export function lifter(o: Opt): Figure {
  return figure({ pelvis: o.pelvis ?? [0, 87, 0], pitch: o.pitch ?? 17 })
    .spine({ flex: o.flex ?? [0, 2, 1] })
    .head({ flex: o.head ?? -14 })
    .shoulder('both', { elevate: 8 })
    .arm('both', { elev: o.elev ?? 158, plane: o.plane ?? 84, elbow: o.elbow, rot: o.rot ?? 0 })
    .legTo('R', [-11, 7, -24], { foot: 'flat' })
    .legTo('L', [11, 7, 26], { foot: 'flat' })
    // Rope grip: palms facing each other.
    .palm('both', 'neutral');
}
export const pose = (f: Figure, view: Pose['view'], note: string, marks?: Mark[]): Pose => f.pose(view, { note, props: [...MACHINE, ...ROPE], marks });

const startF = lifter({ elbow: 125 });
const endF = lifter({ elev: 166, elbow: 4 });
const start = pose(startF, 'side', 'Stretch: facing away from a low pulley, staggered stance, elbows bent and pointing forward-up by the head, rope behind the head.');
const end = pose(endF, 'side', 'Top: arms straight overhead in line with the torso, elbows still close to the head.');

// Arching: ribs flared, lower back arched, hips pushed forward, torso upright.
const archF = lifter({ pitch: 0, flex: [-12, -12, -6], pelvis: [0, 86, 5], elev: 160, elbow: 60, head: -4 });
const archWrong = pose(archF, 'side', 'Ribs flared, lower back arched, hips pushed forward.');
const archRight = pose(lifter({ elbow: 60 }), 'side', 'Staggered stance, ribs down, abs braced, torso leaning slightly forward from the hips.');

// Elbows flaring out to the sides (front view), stretch position.
const flareWrong = pose(lifter({ plane: 28, elev: 150, elbow: 118, rot: -20 }), 'front', 'Elbows pointing out to the sides, wide apart.');
const flareRight = pose(startF, 'front', 'Elbows pointing forward, about shoulder-width apart.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'elbows-flaring-wrong': flareWrong,
  'elbows-flaring-right': flareRight,
  // The exercise shows cable-triceps-pushdown/end for this variation; the pose plan still lists it, so it is kept here.
});
