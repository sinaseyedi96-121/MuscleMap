import type { Mark, Pose, Prop } from '../../../src/schema/pose';
import { figure, type Figure, type LegSpec, type V3 } from '../fk3d';

/*
 * Hanging knee / leg raise from a pull-up bar (bar along x at y = 224, overhead), overhand grip about shoulder width.
 * Active hang: arms straight, shoulders drawn slightly down. Start: still hang, legs together just in front of the body.
 * End: knees pulled up toward the chest, pelvis rolled up (lower back rounded a little), torso tipped back slightly so
 * the body's weight stays under the bar. The floor is not drawn.
 */
const sides = ['R', 'L'] as const;
const sg = (s: 'R' | 'L') => (s === 'R' ? -1 : 1);
const BAR_Y = 224;
const GRIP: V3 = [24, BAR_Y - 2, 0];
const BAR: Prop = { type: 'bar', at: [0, BAR_Y, 0], length: 120 };

interface Opt {
  pitch?: number;
  flex?: [number, number, number];
  leg: LegSpec;
  head?: number;
}
function hanging(o: Opt): Figure {
  const make = (y: number) => {
    const f = figure({ pelvis: [0, 100, 0], pitch: o.pitch ?? 0 })
      .spine({ flex: o.flex ?? [0, 0, 0] })
      .head({ flex: o.head ?? -4 })
      .shoulder('both', { elevate: 10 })
      .leg('both', { abd: 1, toeOut: 4, ankle: 25, ...o.leg });
    f.at('neck', [0, y, 0]);
    return f;
  };
  // Neck height so that the straight arms just reach the bar.
  let lo = 140;
  let hi = 175;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const sh = make(m).j('shoulderR');
    const d = Math.hypot(sh[0] + GRIP[0], sh[1] - GRIP[1], sh[2] - GRIP[2]);
    if (d > 58.6) lo = m;
    else hi = m;
  }
  const f = make((lo + hi) / 2);
  for (const s of sides) f.armTo(s, [sg(s) * GRIP[0], GRIP[1], GRIP[2]], { pole: [sg(s) * 0.3, 0, -1], hand: [0, 0.3, 1] });
  // Overhand grip: the hand runs forward over the top of the bar, palm down on it (a forearm-relative 'pronated'
  // would use the straight arm's front, which overhead points the wrong way).
  f.palm('both', 'down');
  return f;
}
const pose = (f: Figure, note: string, marks?: Mark[]): Pose => f.pose('side', { note, props: [BAR], marks, floor: false });

const STILL: LegSpec = { flex: 8, knee: 4 };
const startF = hanging({ leg: STILL });
const endF = hanging({ pitch: -16, flex: [16, 8, 0], leg: { flex: 112, knee: 108 }, head: 4 });
const start = pose(startF, 'Start: still hang, arms straight, shoulders drawn down, legs together just in front of the body.');
const end = pose(endF, 'Top: knees pulled up toward the chest, pelvis rolled up, body still.');

const swingWrong = pose(hanging({ pitch: -24, flex: [-14, -8, -2], leg: { flex: 70, knee: 20 }, head: 10 }), 'Body swinging back, legs thrown forward, lower back arched.');
const swingRight = pose(hanging({ pitch: -8, flex: [6, 4, 0], leg: { flex: 80, knee: 95 } }), 'Still hang, knees lifted under control.');

const LINE: Mark[] = [{ type: 'line', from: { joint: 'neck', dy: 10 }, to: { joint: 'neck', dy: -120 }, dashed: true }];
const archWrong = pose(hanging({ pitch: 6, flex: [-16, -8, 0], leg: { flex: -16, knee: 8 }, head: -10 }), 'Legs dropped behind the line of the body, lower back arched.', LINE);
const archRight = pose(startF, 'Legs lowered under control to just in front of the body, ribs down.', LINE);

// Variations: the loops run from the main start figure to these.
const varStraight = pose(hanging({ pitch: -22, flex: [10, 4, 0], leg: { flex: 96, knee: 0, ankle: 30 }, head: 4 }), 'Straight legs raised to a little above hip height.');
const varStill = pose(hanging({ pitch: -10, flex: [0, 0, 0], leg: { flex: 90, knee: 90 } }), 'Knees raised only to hip height (thighs level), pelvis not rolled up, lower back neutral.');

export default (): Record<string, Pose> => ({
  start,
  end,
  'swinging-wrong': swingWrong,
  'swinging-right': swingRight,
  'arching-back-wrong': archWrong,
  'arching-back-right': archRight,
  'var-straight-legs-end': varStraight,
  'var-pelvis-still-end': varStill,
});
