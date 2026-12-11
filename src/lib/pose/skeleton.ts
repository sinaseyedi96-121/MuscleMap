import type { JointAtRisk, PoseJoint } from '../../schema/constants';
import type { PoseView } from '../../schema/pose';
import type { V3 } from './vec3';

/** Bones of the mannequin (parent → child, rooted at the pelvis; used as an undirected graph for interpolation). */
export const BONES: ReadonlyArray<readonly [PoseJoint, PoseJoint]> = [
  ['pelvis', 'lumbar'],
  ['lumbar', 'thorax'],
  ['thorax', 'neck'],
  ['neck', 'head'],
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

/** The one true length (cm) of every bone of the 178 cm mannequin. The validator allows ±1.5 cm. */
export const BONE_LENGTH: Record<string, number> = {
  'pelvis-lumbar': 15,
  'lumbar-thorax': 17,
  'thorax-neck': 23,
  'neck-head': 18,
  'neck-shoulder': 19.5,
  'shoulder-elbow': 33,
  'elbow-wrist': 26,
  'wrist-hand': 7.5,
  'pelvis-hip': 9,
  'hip-knee': 44,
  'knee-ankle': 43,
  'ankle-toe': 19.5,
};
export const BONE_TOLERANCE = 1.5;

export function boneKey(a: PoseJoint, b: PoseJoint): string {
  const strip = (j: string) => j.replace(/[RL]$/, '');
  return `${strip(a)}-${strip(b)}`;
}
export const boneLength = (a: PoseJoint, b: PoseJoint): number => BONE_LENGTH[boneKey(a, b)];

/** Standing reference pose, arms hanging, facing +z. A handy starting point for authors. */
export const STANDING: Record<PoseJoint, V3> = {
  head: [0, 166, 1],
  neck: [0, 148, 0],
  thorax: [0, 125, 1],
  lumbar: [0, 108, 0],
  pelvis: [0, 93, 0],
  shoulderR: [-18.8, 143, 1],
  elbowR: [-22.6, 110.2, 0],
  wristR: [-24.6, 84.3, 1.5],
  handR: [-25.1, 76.8, 2],
  shoulderL: [18.8, 143, 1],
  elbowL: [22.6, 110.2, 0],
  wristL: [24.6, 84.3, 1.5],
  handL: [25.1, 76.8, 2],
  hipR: [-9, 93, 0],
  kneeR: [-10, 49, 1.5],
  ankleR: [-10, 7, 0],
  toeR: [-13, 3, 19],
  hipL: [9, 93, 0],
  kneeL: [10, 49, 1.5],
  ankleL: [10, 7, 0],
  toeL: [13, 3, 19],
};

/** Default skeleton points circled in a mistake figure, by joint at risk. */
export function defaultFocus(joint: JointAtRisk, view: PoseView): PoseJoint[] {
  const both = view !== 'side';
  switch (joint) {
    case 'back':
      return ['lumbar'];
    case 'shoulder':
      return both ? ['shoulderR', 'shoulderL'] : ['shoulderR'];
    case 'knee':
      return both ? ['kneeR', 'kneeL'] : ['kneeR'];
    case 'elbow':
      return both ? ['elbowR', 'elbowL'] : ['elbowR'];
    case 'wrist':
      return both ? ['wristR', 'wristL'] : ['wristR'];
    case 'neck':
      return ['neck'];
  }
}
