import type { JointAtRisk, PoseJoint } from '../../schema/constants';

export type Vec = [number, number];

/** Bones of the mannequin (parent → child, rooted at the neck/pelvis but used as an undirected graph). */
export const BONES: ReadonlyArray<readonly [PoseJoint, PoseJoint]> = [
  ['neck', 'head'],
  ['neck', 'thorax'],
  ['thorax', 'lumbar'],
  ['lumbar', 'pelvis'],
  ['neck', 'shoulderR'],
  ['shoulderR', 'elbowR'],
  ['elbowR', 'wristR'],
  ['wristR', 'handR'],
  ['neck', 'shoulderL'],
  ['shoulderL', 'elbowL'],
  ['elbowL', 'wristL'],
  ['wristL', 'handL'],
  ['pelvis', 'hipR'],
  ['hipR', 'kneeR'],
  ['kneeR', 'ankleR'],
  ['ankleR', 'toeR'],
  ['pelvis', 'hipL'],
  ['hipL', 'kneeL'],
  ['kneeL', 'ankleL'],
  ['ankleL', 'toeL'],
];

/**
 * Canonical bone lengths (cm) of the 178 cm mannequin, as seen in each view.
 * A drawn bone may be SHORTER (it points toward or away from you) but never noticeably longer.
 */
export const BONE_LENGTH: Record<string, { side: number; front: number }> = {
  'neck-head': { side: 18, front: 18 },
  'neck-thorax': { side: 23, front: 23 },
  'thorax-lumbar': { side: 17, front: 17 },
  'lumbar-pelvis': { side: 15, front: 15 },
  'neck-shoulder': { side: 6, front: 19 },
  'shoulder-elbow': { side: 33, front: 33 },
  'elbow-wrist': { side: 26, front: 26 },
  'wrist-hand': { side: 8, front: 8 },
  'pelvis-hip': { side: 3, front: 9 },
  'hip-knee': { side: 44, front: 44 },
  'knee-ankle': { side: 43, front: 43 },
  'ankle-toe': { side: 20, front: 10 },
};

export function boneKey(a: PoseJoint, b: PoseJoint): string {
  const strip = (j: string) => j.replace(/[RL]$/, '');
  return `${strip(a)}-${strip(b)}`;
}

/** Standing reference pose (side view, facing right). Handy starting point for authors. */
export const STANDING_SIDE: Record<PoseJoint, Vec> = {
  head: [1, 166],
  neck: [0, 148],
  thorax: [1, 125],
  lumbar: [0, 108],
  pelvis: [0, 93],
  shoulderR: [1, 143],
  elbowR: [0, 110],
  wristR: [2, 84],
  handR: [2.5, 76],
  shoulderL: [1, 143],
  elbowL: [0, 110],
  wristL: [2, 84],
  handL: [2.5, 76],
  hipR: [0, 93],
  kneeR: [2, 50],
  ankleR: [0, 7],
  toeR: [19, 3],
  hipL: [0, 93],
  kneeL: [2, 50],
  ankleL: [0, 7],
  toeL: [19, 3],
};

/** Standing reference pose (front view; figure faces you, its right side on your left). */
export const STANDING_FRONT: Record<PoseJoint, Vec> = {
  head: [0, 166],
  neck: [0, 148],
  thorax: [0, 125],
  lumbar: [0, 108],
  pelvis: [0, 93],
  shoulderR: [-19, 144],
  elbowR: [-23, 112],
  wristR: [-25, 86],
  handR: [-26, 78],
  shoulderL: [19, 144],
  elbowL: [23, 112],
  wristL: [25, 86],
  handL: [26, 78],
  hipR: [-9, 93],
  kneeR: [-10, 50],
  ankleR: [-10, 7],
  toeR: [-13, 2],
  hipL: [9, 93],
  kneeL: [10, 50],
  ankleL: [10, 7],
  toeL: [13, 2],
};

/** Default skeleton points circled in a mistake figure, by joint at risk. */
export function defaultFocus(joint: JointAtRisk, view: 'side' | 'front'): PoseJoint[] {
  switch (joint) {
    case 'back':
      return ['lumbar'];
    case 'shoulder':
      return view === 'front' ? ['shoulderR', 'shoulderL'] : ['shoulderR'];
    case 'knee':
      return view === 'front' ? ['kneeR', 'kneeL'] : ['kneeR'];
    case 'elbow':
      return view === 'front' ? ['elbowR', 'elbowL'] : ['elbowR'];
    case 'wrist':
      return view === 'front' ? ['wristR', 'wristL'] : ['wristR'];
    case 'neck':
      return ['neck'];
  }
}
