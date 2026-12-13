/**
 * Shared enumerations. These are part of the data contract described in CONTRIBUTING.md.
 * Human-readable labels for every value live in src/i18n/en.ts, never here.
 */

/** Detailed regional illustrations (Image 2). File: data/anatomy/detail-<region>.svg */
export const DETAIL_REGIONS = [
  'shoulder',
  'chest',
  'upper-arm',
  'forearm',
  'upper-back',
  'lower-back',
  'core',
  'hip',
  'thigh-front',
  'thigh-back',
  'lower-leg',
] as const;
export type DetailRegion = (typeof DETAIL_REGIONS)[number];

/** Body area a muscle belongs to (data/muscles.json `region`). */
export const MUSCLE_REGIONS = [
  'shoulder',
  'chest',
  'upper-arm',
  'forearm',
  'back',
  'core',
  'hip',
  'thigh',
  'lower-leg',
] as const;
export type MuscleRegion = (typeof MUSCLE_REGIONS)[number];

/** Exercise grouping used for the "body region" filter. */
export const EXERCISE_REGIONS = ['chest', 'back', 'shoulders', 'arms', 'legs', 'core'] as const;
export type ExerciseRegion = (typeof EXERCISE_REGIONS)[number];

export const EQUIPMENT = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'bodyweight', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const LAYERS = ['superficial', 'deep'] as const;
export type Layer = (typeof LAYERS)[number];

export const VIEWS = ['front', 'back', 'both'] as const;
export type MuscleView = (typeof VIEWS)[number];

export const ROLES = ['primary', 'secondary', 'stabilizer'] as const;
export type Role = (typeof ROLES)[number];

export const EVIDENCE_LEVELS = ['strong', 'moderate', 'limited', 'anecdotal'] as const;
export type EvidenceLevel = (typeof EVIDENCE_LEVELS)[number];

export const JOINTS_AT_RISK = ['back', 'shoulder', 'knee', 'elbow', 'wrist', 'neck'] as const;
export type JointAtRisk = (typeof JOINTS_AT_RISK)[number];

/**
 * Licenses accepted for third-party photos. Anything else is rejected by the validator.
 * Public-Domain covers works with no copyright (e.g. US federal government works, expired copyright),
 * documented with the reason in CREDITS.md.
 */
export const PHOTO_LICENSES = [
  'CC0-1.0',
  'Public-Domain',
  'CC-BY-2.0',
  'CC-BY-2.5',
  'CC-BY-3.0',
  'CC-BY-4.0',
  'CC-BY-SA-2.0',
  'CC-BY-SA-2.5',
  'CC-BY-SA-3.0',
  'CC-BY-SA-4.0',
  // Free stock-photo licenses (not open licenses: free to use and share, no selling unaltered copies). Allowed by the
  // project owner on 2026-12-12. Credit the photographer anyway, and never use these photos to show a mistake.
  'Unsplash',
  'Pexels',
] as const;
export type PhotoLicense = (typeof PHOTO_LICENSES)[number];

/**
 * Named points of the pose-figure skeleton (see src/lib/pose/skeleton.ts). R = figure's right side.
 * handR / handL (knuckles) are optional: when omitted the hand continues the forearm line.
 */
export const POSE_JOINTS = [
  'head',
  'neck',
  'thorax',
  'lumbar',
  'pelvis',
  'shoulderR',
  'elbowR',
  'wristR',
  'handR',
  'shoulderL',
  'elbowL',
  'wristL',
  'handL',
  'hipR',
  'kneeR',
  'ankleR',
  'toeR',
  'hipL',
  'kneeL',
  'ankleL',
  'toeL',
] as const;
export type PoseJoint = (typeof POSE_JOINTS)[number];

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Reference to a pose file: "<folder>/<name>" → data/poses/<folder>/<name>.json */
export const POSE_REF_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Photo path relative to data/photos: "<exercise-id>/<file>.webp" */
export const PHOTO_SRC_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:[-_.][a-z0-9]+)*\.webp$/;

/**
 * Which half of an exercise's start → end loop does what. lift-first: start → end is the concentric (lifting) phase;
 * lower-first: start → end is the eccentric (lowering) phase; hold: getting into an isometric hold (plank);
 * trunk-hold: the limbs move while the trunk holds still (bird dog, Pallof press).
 */
export const MOVEMENT_PHASES = ['lift-first', 'lower-first', 'hold', 'trunk-hold'] as const;
export type MovementPhases = (typeof MOVEMENT_PHASES)[number];
