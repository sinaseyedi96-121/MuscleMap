import type { Pose, Prop } from '../../../src/schema/pose';
import { type Figure, type V3 } from '../fk3d';
import { hinge, type Hinge } from './barbell-bent-over-row';

/*
 * Straight-arm cable pulldown. A high pulley on a column well in front (pulley at y = 205, z = 140), straight bar,
 * hands about shoulder-width, palms down. Feet hip-width, knees soft, torso leaning forward about 18° from the hips
 * with a flat back. Elbows keep the same slight bend all the way.
 * Start: arms reaching up and forward along the cable (about 130° from the torso). End: bar swept down in an arc to
 * the front of the thighs.
 */
const PULLEY: V3 = [0, 205, 140];
const ELBOW = 12;

const LEAN: Hinge = { pitch: 18, spine: [0, 0, 0], head: -4, reach: 85.8, shZ: 12, stance: 11 };

function arms(f: Figure, elev: number, plane = 84, elbow = ELBOW): Figure {
  return f.arm('both', { elev, plane, elbow, rot: 0, hand: undefined });
}

const COLUMN: Prop[] = [
  { type: 'frame', from: [0, 0, 150], to: [0, 225, 150], width: 7 },
  { type: 'frame', from: [0, PULLEY[1] + 6, 150], to: [0, PULLEY[1] + 6, PULLEY[2] - 4], width: 5 },
  { type: 'frame', from: [0, 2, 125], to: [0, 2, 175], width: 6 },
  { type: 'stack', at: [0, 0, 168], h: 100 },
];
const HANDS = { mid: ['wristR', 'handR', 'wristL', 'handL'] } as const;
const BAR: Prop[] = [
  { type: 'cable', from: HANDS, to: PULLEY, handle: 'none' },
  { type: 'bar', at: HANDS, length: 62 },
];
/** Straight bar: overhand (palms down, i.e. toward the pulley at the top and toward the thighs at the bottom). */
const pose = (f: Figure, view: Pose['view'], note: string, handle: Prop[] = BAR): Pose =>
  f.palm('both', handle === BAR ? 'pronated' : 'in').pose(view, { note, props: [...COLUMN, ...handle] });

const startF = arms(hinge(LEAN), 130);
const endF = arms(hinge(LEAN), 10, 80);

const start = pose(startF, 'side', 'Start: leaning forward slightly from the hips, flat back, arms reaching up and forward along the cable, elbows slightly bent.');
const end = pose(endF, 'side', 'End: bar swept down in an arc to the front of the thighs, same slight elbow bend, same torso angle.');

// Back arching at the start: ribs flared, lower back arched, chest pushed forward.
const archWrong = pose(arms(hinge({ ...LEAN, pitch: 22, spine: [-16, -12, -2], head: -10 }), 128), 'side', 'Start: ribs flared, lower back clearly arched, chest pushed forward, arms up.');
const archRight = pose(startF, 'side', 'Start: ribs down, flat back with a slight hinge, arms up.');

// Shoulders pulled up toward the ears by the cable at the start.
const shrugWrong = pose(arms(hinge({ ...LEAN, elevate: 26, head: 4 }), 132), 'back', 'Start, seen from behind: shoulders pulled up toward the ears by the cable, neck shortened.');
const shrugRight = pose(startF, 'back', 'Start, seen from behind: shoulders down, neck long, arms up.');

// Rope: the hands start close together under the knot, spread and finish beside and slightly behind the hips, palms
// facing in.
const rope = (knot: { dy: number; dz: number }): Prop[] => {
  const k = { mid: ['handR', 'handL'], ...knot } as const;
  return [
    { type: 'frame', from: 'handR', to: k, width: 2.2 },
    { type: 'frame', from: 'handL', to: k, width: 2.2 },
    { type: 'cable', from: k, to: PULLEY, handle: 'none' },
  ];
};
const ropeStartF = arms(hinge(LEAN), 130, 94);
const ropeF = hinge(LEAN).arm('both', { elev: 14, plane: -40, elbow: ELBOW, rot: -10 });
const varRopeStart = pose(ropeStartF, 'three-quarter', 'Rope, start: arms up and forward along the cable, hands close together under the knot.', rope({ dy: 9, dz: 9 }));
const varRopeEnd = pose(ropeF, 'three-quarter', 'Rope, end: hands spread and finish beside the hips, slightly behind them.', rope({ dy: 22, dz: 26 }));

// Hinged to about 45°: arms start overhead in line with the torso and sweep down to the thighs.
const HINGED: Hinge = { pitch: 45, spine: [0, 0, 0], head: -6, reach: 84.5, shZ: 14, stance: 11 };
const varHingedStart = pose(arms(hinge(HINGED), 165), 'side', 'Hinged, start: torso about 45° to the floor, arms overhead in line with the torso.');
const varHingedEnd = pose(arms(hinge(HINGED), 22, 80), 'side', 'Hinged, end: bar swept down to the front of the thighs, torso still about 45° to the floor.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'back-arching-wrong': archWrong,
  'back-arching-right': archRight,
  'shoulders-shrugging-wrong': shrugWrong,
  'shoulders-shrugging-right': shrugRight,
  'var-rope-start': varRopeStart,
  'var-rope-end': varRopeEnd,
  'var-hinged-start': varHingedStart,
  'var-hinged-end': varHingedEnd,
});
